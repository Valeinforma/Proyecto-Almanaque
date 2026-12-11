using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

[ApiController]
[Route("api/ordenes")]
[Authorize(Roles = "Admin,Tecnico,Recepcion")]
public class OrdenesController(AppDbContext db) : ControllerBase
{
    private static readonly Dictionary<EstadoOrden, EstadoOrden[]> Transiciones = new()
    {
        [EstadoOrden.Recibido] = [EstadoOrden.EnDiagnostico, EstadoOrden.Cancelado],
        [EstadoOrden.EnDiagnostico] = [EstadoOrden.Presupuestado, EstadoOrden.Cancelado],
        [EstadoOrden.Presupuestado] = [EstadoOrden.EnReparacion, EstadoOrden.Cancelado],
        [EstadoOrden.EnReparacion] = [EstadoOrden.Listo, EstadoOrden.Cancelado],
        [EstadoOrden.Listo] = [EstadoOrden.Entregado],
        [EstadoOrden.Entregado] = [],
        [EstadoOrden.Cancelado] = []
    };

    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] EstadoOrden? estado, [FromQuery] string? search)
    {
        var query = db.OrdenesServicio
            .AsNoTracking()
            .Include(o => o.Equipo).ThenInclude(e => e.Cliente)
            .Include(o => o.Usuario)
            .Include(o => o.DetallesServicios).ThenInclude(d => d.Servicio)
            .Include(o => o.DetallesRepuestos).ThenInclude(d => d.Repuesto)
            .AsQueryable();

        if (estado.HasValue)
            query = query.Where(o => o.Estado == estado);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(o =>
                o.NumeroOrden.ToLower().Contains(termino) ||
                (o.Equipo.Cliente.Nombre + " " + o.Equipo.Cliente.Apellido).ToLower().Contains(termino) ||
                (o.Equipo.Imei != null && o.Equipo.Imei.ToLower().Contains(termino)));
        }

        var ordenes = await query
            .OrderByDescending(o => o.Id)
            .ToListAsync();

        var facturas = await FacturasVigentes(ordenes.Select(o => o.Id).ToList());
        return Ok(ordenes.Select(o => Mapear(o, facturas)));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var orden = await CargarOrden(id);

        if (orden is null)
            return NotFound(new { mensaje = "Orden no encontrada" });

        var facturas = await FacturasVigentes([orden.Id]);
        return Ok(Mapear(orden, facturas));
    }

    // Mismo detalle que por id, buscando por el número visible (ORD-000044).
    [HttpGet("numero/{numero}")]
    public async Task<IActionResult> ObtenerPorNumero(string numero)
    {
        var buscado = numero.Trim().ToUpper();
        var id = await db.OrdenesServicio
            .Where(o => o.NumeroOrden == buscado)
            .Select(o => (int?)o.Id)
            .FirstOrDefaultAsync();

        return id is null
            ? NotFound(new { mensaje = "Orden no encontrada" })
            : await Obtener(id.Value);
    }

    // Técnicos asignables como responsables de una orden (activos y
    // con rol Tecnico). Lo usan todos los roles al crear una orden:
    // GET /api/usuarios es solo Admin.
    [HttpGet("tecnicos")]
    public async Task<IActionResult> Tecnicos()
    {
        var tecnicos = await db.Usuarios
            .AsNoTracking()
            .Where(u => u.Activo && u.Rol == Roles.Tecnico)
            .OrderBy(u => u.Nombre)
            .Select(u => new TecnicoDto(u.Id, u.Nombre, u.Email))
            .ToListAsync();

        return Ok(tecnicos);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] OrdenCreateDto request)
    {
        if (request.EquipoId <= 0)
            return BadRequest(new { mensaje = "Seleccioná el equipo" });

        if (!await db.Equipos.AnyAsync(e => e.Id == request.EquipoId))
            return BadRequest(new { mensaje = "El equipo indicado no existe" });

        if (Validaciones.Limpiar(request.ProblemaReportado) is null)
            return BadRequest(new { mensaje = MensajeSinProblema });

        if (EsFechaPasada(request.FechaEstimada))
            return BadRequest(new { mensaje = MensajeFechaPasada });

        if (request.UsuarioId <= 0)
            return BadRequest(new { mensaje = "Seleccioná el responsable" });

        var tecnicoValido = await db.Usuarios
            .AnyAsync(u => u.Id == request.UsuarioId && u.Activo && u.Rol == Roles.Tecnico);

        if (!tecnicoValido)
            return BadRequest(new { mensaje = "El responsable debe ser un técnico activo" });

        if (User.IsInRole(Roles.Recepcion) && request.DetallesRepuestos is { Count: > 0 })
            return StatusCode(StatusCodes.Status403Forbidden, new { mensaje = MensajeSinRepuestos });

        // Todo o nada: si una línea falla no se guarda ni la orden ni
        // ningún descuento de stock.
        await using var transaccion = await db.Database.BeginTransactionAsync();
        await Numeracion.BloquearAsync(db, Numeracion.Ordenes);

        var orden = new OrdenServicio
        {
            NumeroOrden = await GenerarNumeroOrden(),
            EquipoId = request.EquipoId,
            UsuarioId = request.UsuarioId,
            FechaIngreso = DateTime.UtcNow,
            FechaEstimada = NormalizarFecha(request.FechaEstimada),
            ProblemaReportado = Validaciones.Limpiar(request.ProblemaReportado),
            Observaciones = Validaciones.Limpiar(request.Observaciones),
            Estado = EstadoOrden.Recibido
        };

        var error = await AplicarDetallesAsync(
            orden,
            request.DetallesServicios ?? [],
            request.DetallesRepuestos ?? []);

        if (error is not null)
            return BadRequest(new { mensaje = error });

        db.OrdenesServicio.Add(orden);
        await db.SaveChangesAsync();
        await transaccion.CommitAsync();

        var creada = await CargarOrden(orden.Id);
        return CreatedAtAction(nameof(Obtener), new { id = orden.Id }, Mapear(creada!, []));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Editar(int id, [FromBody] OrdenUpdateDto request)
    {
        var orden = await CargarOrden(id);

        if (orden is null)
            return NotFound(new { mensaje = "Orden no encontrada" });

        if (orden.Estado is EstadoOrden.Entregado or EstadoOrden.Cancelado)
            return BadRequest(new { mensaje = "La orden está cerrada (entregada o cancelada) y no se puede editar" });

        var detallesEnviados = request.DetallesServicios is not null || request.DetallesRepuestos is not null;

        // Recepción puede tocar los servicios, pero no los repuestos (stock):
        // si reenvía las líneas, la lista de repuestos tiene que ser igual.
        if (detallesEnviados && User.IsInRole(Roles.Recepcion)
            && CambiaRepuestos(orden, request.DetallesRepuestos ?? []))
            return StatusCode(StatusCodes.Status403Forbidden, new { mensaje = MensajeSinRepuestos });

        // Facturada: el presupuesto queda congelado (la factura copió sus líneas).
        if ((detallesEnviados || request.Costo.HasValue) && await TieneFacturaVigente(orden.Id))
            return BadRequest(new { mensaje = "La orden ya está facturada: anulá la factura para modificar el presupuesto" });

        // Las órdenes viejas sin problema o ya vencidas se tienen que poder
        // seguir editando: solo se rechaza borrarlo o CAMBIAR la fecha a una pasada.
        var problema = Validaciones.Limpiar(request.ProblemaReportado);

        if (problema is null && orden.ProblemaReportado is not null)
            return BadRequest(new { mensaje = MensajeSinProblema });

        if (request.FechaEstimada?.Date != orden.FechaEstimada?.Date && EsFechaPasada(request.FechaEstimada))
            return BadRequest(new { mensaje = MensajeFechaPasada });

        orden.ProblemaReportado = problema;
        orden.FechaEstimada = NormalizarFecha(request.FechaEstimada);
        orden.Observaciones = Validaciones.Limpiar(request.Observaciones);

        if (detallesEnviados)
        {
            // Ítems que la orden ya tenía: pueden conservarse aunque hoy
            // estén inactivos (no se puede sumar más cantidad).
            var serviciosPrevios = orden.DetallesServicios
                .GroupBy(d => d.ServicioId)
                .ToDictionary(g => g.Key, g => g.Sum(d => d.Cantidad));
            var repuestosPrevios = orden.DetallesRepuestos
                .GroupBy(d => d.RepuestoId)
                .ToDictionary(g => g.Key, g => g.Sum(d => d.Cantidad));

            RestaurarStock(orden);
            db.OrdenDetalles.RemoveRange(orden.DetallesServicios);
            db.OrdenRepuestoDetalles.RemoveRange(orden.DetallesRepuestos);
            orden.DetallesServicios.Clear();
            orden.DetallesRepuestos.Clear();

            var error = await AplicarDetallesAsync(
                orden,
                request.DetallesServicios ?? [],
                request.DetallesRepuestos ?? [],
                serviciosPrevios,
                repuestosPrevios);

            if (error is not null)
                return BadRequest(new { mensaje = error });
        }
        else if (request.Costo.HasValue)
        {
            orden.Costo = request.Costo.Value;
        }

        await db.SaveChangesAsync();

        return Ok(new { mensaje = "Orden actualizada" });
    }

    [HttpPut("{id:int}/estado")]
    public async Task<IActionResult> CambiarEstado(int id, [FromBody] OrdenEstadoDto request)
    {
        var orden = await CargarOrden(id);

        if (orden is null)
            return NotFound(new { mensaje = "Orden no encontrada" });

        var destino = request.Estado!.Value;

        if (!Transiciones.TryGetValue(orden.Estado, out var permitidos) || !permitidos.Contains(destino))
        {
            var lista = Transiciones.TryGetValue(orden.Estado, out var p)
                ? string.Join(", ", p.Select(e => e.ToString()))
                : "ninguna";

            return BadRequest(new
            {
                mensaje = $"Transición no válida desde '{orden.Estado}'. Estados permitidos: {lista}"
            });
        }

        if (destino == EstadoOrden.Cancelado && await TieneFacturaVigente(orden.Id))
            return BadRequest(new { mensaje = "La orden tiene una factura emitida: anulala antes de cancelar la orden" });

        // Las líneas quedan como historial, pero los repuestos vuelven al stock.
        if (destino == EstadoOrden.Cancelado)
            RestaurarStock(orden);

        orden.Estado = destino;
        // Campo ausente: se conserva. Campo en blanco: se borra.
        if (request.Diagnostico is not null)
            orden.Diagnostico = Validaciones.Limpiar(request.Diagnostico);
        if (request.Solucion is not null)
            orden.Solucion = Validaciones.Limpiar(request.Solucion);
        if (request.Observaciones is not null)
            orden.Observaciones = Validaciones.Limpiar(request.Observaciones);

        if (destino == EstadoOrden.Entregado && orden.FechaEntrega is null)
            orden.FechaEntrega = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return Ok(new { mensaje = $"Orden en estado '{destino}'" });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var orden = await CargarOrden(id);

        if (orden is null)
            return NotFound(new { mensaje = "Orden no encontrada" });

        if (await db.Facturas.AnyAsync(f => f.OrdenId == id))
            return BadRequest(new { mensaje = "La orden tiene facturas asociadas y no se puede eliminar (podés cancelarla)" });

        if (await db.Remitos.AnyAsync(r => r.OrdenId == id))
            return BadRequest(new { mensaje = "La orden tiene remitos asociados y no se puede eliminar (podés cancelarla)" });

        // Una orden cancelada ya devolvió sus repuestos al cancelarse.
        if (orden.Estado != EstadoOrden.Cancelado)
            RestaurarStock(orden);

        db.OrdenesServicio.Remove(orden);
        await db.SaveChangesAsync();

        return Ok(new { mensaje = "Orden eliminada" });
    }

    private const string MensajeSinProblema = "Describí el problema reportado por el cliente";

    private const string MensajeFechaPasada = "La fecha estimada de entrega no puede ser anterior a hoy";

    // "Hoy" en Argentina (UTC-3): el servidor corre en UTC.
    private static bool EsFechaPasada(DateTime? fecha)
        => fecha is not null && fecha.Value.Date < DateTime.UtcNow.AddHours(-3).Date;

    private const string MensajeSinRepuestos =
        "Recepción no puede agregar, quitar ni cambiar repuestos de una orden.";

    private static bool CambiaRepuestos(OrdenServicio orden, IEnumerable<DetalleRepuestoInput> enviados)
    {
        var actuales = orden.DetallesRepuestos
            .GroupBy(d => d.RepuestoId)
            .ToDictionary(g => g.Key, g => g.Sum(d => d.Cantidad));
        var nuevos = enviados
            .GroupBy(d => d.RepuestoId)
            .ToDictionary(g => g.Key, g => g.Sum(d => d.Cantidad));

        return actuales.Count != nuevos.Count
            || actuales.Any(a => !nuevos.TryGetValue(a.Key, out var cantidad) || cantidad != a.Value);
    }

    private async Task<OrdenServicio?> CargarOrden(int id)
        => await db.OrdenesServicio
            .Include(o => o.Equipo).ThenInclude(e => e.Cliente)
            .Include(o => o.Usuario)
            .Include(o => o.DetallesServicios).ThenInclude(d => d.Servicio)
            .Include(o => o.DetallesRepuestos).ThenInclude(d => d.Repuesto)
            .FirstOrDefaultAsync(o => o.Id == id);

    // La fecha estimada es un DÍA: el <input type="date"> manda
    // "2026-12-05" sin zona (Kind=Unspecified) y Npgsql solo acepta UTC
    // en columnas timestamptz. Se guarda a las 12:00 UTC para que en
    // cualquier huso de América se muestre el mismo día elegido.
    private static DateTime? NormalizarFecha(DateTime? fecha)
        => fecha is null
            ? null
            : DateTime.SpecifyKind(fecha.Value.Date.AddHours(12), DateTimeKind.Utc);

    private Task<bool> TieneFacturaVigente(int ordenId)
        => db.Facturas.AnyAsync(f => f.OrdenId == ordenId && f.Estado == EstadoFactura.Emitida);

    private async Task<Dictionary<int, (int Id, string Numero)>> FacturasVigentes(List<int> ordenIds)
    {
        var vigentes = await db.Facturas
            .AsNoTracking()
            .Where(f => f.Estado == EstadoFactura.Emitida && ordenIds.Contains(f.OrdenId))
            .Select(f => new { f.OrdenId, f.Id, f.Numero })
            .ToListAsync();

        return vigentes.ToDictionary(f => f.OrdenId, f => (f.Id, f.Numero));
    }

    private async Task<string> GenerarNumeroOrden()
    {
        var numeros = await db.OrdenesServicio
            .AsNoTracking()
            .Select(o => o.NumeroOrden)
            .ToListAsync();

        var maximo = numeros
            .Select(n =>
            {
                var digitos = new string(n.Where(char.IsDigit).ToArray());
                return int.TryParse(digitos, out var valor) ? valor : 0;
            })
            .DefaultIfEmpty(0)
            .Max();

        return $"ORD-{(maximo + 1):D6}";
    }

    private async Task<string?> AplicarDetallesAsync(
        OrdenServicio orden,
        List<DetalleServicioInput> detallesServicios,
        List<DetalleRepuestoInput> detallesRepuestos,
        Dictionary<int, int>? serviciosPrevios = null,
        Dictionary<int, int>? repuestosPrevios = null)
    {
        decimal costo = 0;

        if (detallesServicios.Count > 0)
        {
            var ids = detallesServicios.Select(d => d.ServicioId).Distinct().ToList();
            var servicios = await db.Servicios
                .Where(s => ids.Contains(s.Id))
                .ToDictionaryAsync(s => s.Id);

            foreach (var grupo in detallesServicios.GroupBy(d => d.ServicioId))
            {
                var cantidad = grupo.Sum(g => g.Cantidad);
                var previa = serviciosPrevios?.GetValueOrDefault(grupo.Key) ?? 0;

                if (!servicios.TryGetValue(grupo.Key, out var servicio)
                    || (!servicio.Activo && cantidad > previa))
                    return $"El servicio {grupo.Key} no existe o está inactivo";

                if (cantidad <= 0)
                    return $"La cantidad del servicio '{servicio.Nombre}' debe ser mayor a 0";

                var subtotal = servicio.Precio * cantidad;
                costo += subtotal;

                orden.DetallesServicios.Add(new OrdenDetalle
                {
                    ServicioId = servicio.Id,
                    Cantidad = cantidad,
                    Precio = servicio.Precio,
                    Subtotal = subtotal
                });
            }
        }

        if (detallesRepuestos.Count > 0)
        {
            var ids = detallesRepuestos.Select(d => d.RepuestoId).Distinct().ToList();
            var repuestos = await db.Repuestos
                .Where(r => ids.Contains(r.Id))
                .ToDictionaryAsync(r => r.Id);

            foreach (var grupo in detallesRepuestos.GroupBy(d => d.RepuestoId))
            {
                var cantidad = grupo.Sum(g => g.Cantidad);
                var previa = repuestosPrevios?.GetValueOrDefault(grupo.Key) ?? 0;

                if (!repuestos.TryGetValue(grupo.Key, out var repuesto)
                    || (!repuesto.Activo && cantidad > previa))
                    return $"El repuesto {grupo.Key} no existe o está inactivo";

                if (cantidad <= 0)
                    return $"La cantidad del repuesto '{repuesto.Nombre}' debe ser mayor a 0";

                if (repuesto.Stock < cantidad)
                    return $"Stock insuficiente de '{repuesto.Nombre}': quedan {repuesto.Stock} unidades";

                repuesto.Stock -= cantidad;

                var subtotal = repuesto.Precio * cantidad;
                costo += subtotal;

                orden.DetallesRepuestos.Add(new OrdenRepuestoDetalle
                {
                    RepuestoId = repuesto.Id,
                    Cantidad = cantidad,
                    Precio = repuesto.Precio,
                    Subtotal = subtotal
                });
            }
        }

        if (costo > Limites.ImporteMaximo)
            return "El total de la orden supera el importe máximo permitido";

        orden.Costo = costo;
        return null;
    }

    private void RestaurarStock(OrdenServicio orden)
    {
        foreach (var detalle in orden.DetallesRepuestos)
        {
            if (detalle.Repuesto is not null)
                detalle.Repuesto.Stock += detalle.Cantidad;
        }
    }

    private static OrdenResponseDto Mapear(
        OrdenServicio o,
        Dictionary<int, (int Id, string Numero)> facturas)
    {
        var tieneFactura = facturas.TryGetValue(o.Id, out var factura);
        return new(
        o.Id,
        o.NumeroOrden,
        o.EquipoId,
        o.Equipo?.Tipo,
        o.Equipo?.Marca,
        o.Equipo?.Modelo,
        o.Equipo?.Imei,
        o.Equipo?.ClienteId ?? 0,
        o.Equipo?.Cliente is null ? "" : $"{o.Equipo.Cliente.Nombre} {o.Equipo.Cliente.Apellido}",
        o.UsuarioId,
        o.Usuario?.Nombre ?? "",
        o.FechaIngreso,
        o.FechaEstimada,
        o.ProblemaReportado,
        o.Diagnostico,
        o.Solucion,
        o.Estado.ToString(),
        o.Costo,
        o.Observaciones,
        o.FechaEntrega,
        o.DetallesServicios
            .Select(d => new OrdenDetalleResponseDto(
                d.Id, d.ServicioId, d.Servicio?.Nombre ?? "", d.Cantidad, d.Precio, d.Subtotal))
            .ToList(),
        o.DetallesRepuestos
            .Select(d => new OrdenRepuestoDetalleResponseDto(
                d.Id, d.RepuestoId, d.Repuesto?.Nombre ?? "", d.Cantidad, d.Precio, d.Subtotal))
            .ToList(),
        tieneFactura ? factura.Id : null,
        tieneFactura ? factura.Numero : null);
    }
}
