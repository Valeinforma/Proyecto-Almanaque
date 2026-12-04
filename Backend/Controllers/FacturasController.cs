using System.Security.Claims;
using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

// Facturación de presupuestos: una orden con presupuesto (estado
// Presupuestado en adelante, sin cancelar) se factura copiando sus
// líneas como ítems. Los pagos se registran como ingresos en la caja
// abierta; anular la factura registra los egresos inversos.
[ApiController]
[Route("api/facturas")]
[Authorize(Roles = "Admin,Recepcion")]
public class FacturasController(AppDbContext db) : ControllerBase
{
    // Estados de orden que ya tienen un presupuesto armado.
    public static readonly EstadoOrden[] EstadosFacturables =
    [
        EstadoOrden.Presupuestado,
        EstadoOrden.EnReparacion,
        EstadoOrden.Listo,
        EstadoOrden.Entregado
    ];

    private const decimal Tolerancia = 0.01m;

    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] EstadoFactura? estado,
        [FromQuery] string? search,
        [FromQuery] DateTime? desde,
        [FromQuery] DateTime? hasta)
    {
        var query = ConsultaCompleta().AsNoTracking();

        if (estado.HasValue)
            query = query.Where(f => f.Estado == estado);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(f =>
                f.Numero.ToLower().Contains(termino) ||
                f.ClienteNombre.ToLower().Contains(termino) ||
                f.Orden.NumeroOrden.ToLower().Contains(termino));
        }

        if (desde.HasValue)
        {
            var d = DateTime.SpecifyKind(desde.Value.Date, DateTimeKind.Utc);
            query = query.Where(f => f.Fecha >= d);
        }

        if (hasta.HasValue)
        {
            var h = DateTime.SpecifyKind(hasta.Value.Date.AddDays(1), DateTimeKind.Utc);
            query = query.Where(f => f.Fecha < h);
        }

        var facturas = await query.OrderByDescending(f => f.Id).ToListAsync();
        return Ok(facturas.Select(Mapear));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var factura = await ConsultaCompleta().AsNoTracking().FirstOrDefaultAsync(f => f.Id == id);

        return factura is null
            ? NotFound(new { mensaje = "Factura no encontrada" })
            : Ok(Mapear(factura));
    }

    // Órdenes con presupuesto que todavía no tienen factura vigente.
    [HttpGet("pendientes")]
    public async Task<IActionResult> Pendientes()
    {
        var facturadas = db.Facturas
            .Where(f => f.Estado == EstadoFactura.Emitida)
            .Select(f => f.OrdenId);

        var ordenes = await db.OrdenesServicio
            .AsNoTracking()
            .Where(o => EstadosFacturables.Contains(o.Estado) && o.Costo > 0 && !facturadas.Contains(o.Id))
            .OrderByDescending(o => o.Id)
            .Select(o => new OrdenFacturableDto(
                o.Id,
                o.NumeroOrden,
                o.Equipo.Cliente.Nombre + " " + o.Equipo.Cliente.Apellido,
                ((o.Equipo.Tipo ?? "") + " " + (o.Equipo.Marca ?? "") + " " + (o.Equipo.Modelo ?? "")).Trim(),
                o.Estado.ToString(),
                o.FechaIngreso,
                o.Costo,
                o.DetallesServicios.Count + o.DetallesRepuestos.Count))
            .ToListAsync();

        return Ok(ordenes);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] FacturaCreateDto request)
    {
        var orden = await db.OrdenesServicio
            .Include(o => o.Equipo).ThenInclude(e => e.Cliente)
            .Include(o => o.DetallesServicios).ThenInclude(d => d.Servicio)
            .Include(o => o.DetallesRepuestos).ThenInclude(d => d.Repuesto)
            .FirstOrDefaultAsync(o => o.Id == request.OrdenId);

        if (orden is null)
            return BadRequest(new { mensaje = "La orden indicada no existe" });

        if (!EstadosFacturables.Contains(orden.Estado))
            return BadRequest(new
            {
                mensaje = $"La orden está en estado '{orden.Estado}': solo se facturan órdenes presupuestadas (Presupuestado, EnReparacion, Listo o Entregado)"
            });

        if (orden.Costo <= 0)
            return BadRequest(new { mensaje = "La orden no tiene un presupuesto con importe para facturar" });

        if (await db.Facturas.AnyAsync(f => f.OrdenId == orden.Id && f.Estado == EstadoFactura.Emitida))
            return BadRequest(new { mensaje = $"La orden {orden.NumeroOrden} ya tiene una factura emitida" });

        var caja = await CajaCalculos.ObtenerAbiertaAsync(db);
        if (caja is null)
            return BadRequest(new { mensaje = "Abrí la caja antes de facturar: los cobros se registran en ella" });

        // Ítems: copia de las líneas del presupuesto (o una línea única
        // si el costo se cargó a mano sin detalles).
        var items = new List<FacturaItem>();
        items.AddRange(orden.DetallesServicios.Select(d => new FacturaItem
        {
            Tipo = TipoItemFactura.Servicio,
            Descripcion = d.Servicio?.Nombre ?? $"Servicio #{d.ServicioId}",
            Cantidad = d.Cantidad,
            PrecioUnitario = d.Precio,
            Subtotal = d.Subtotal
        }));
        items.AddRange(orden.DetallesRepuestos.Select(d => new FacturaItem
        {
            Tipo = TipoItemFactura.Repuesto,
            Descripcion = d.Repuesto?.Nombre ?? $"Repuesto #{d.RepuestoId}",
            Cantidad = d.Cantidad,
            PrecioUnitario = d.Precio,
            Subtotal = d.Subtotal
        }));

        if (items.Count == 0)
        {
            items.Add(new FacturaItem
            {
                Tipo = TipoItemFactura.Otro,
                Descripcion = $"Servicio técnico — orden {orden.NumeroOrden}",
                Cantidad = 1,
                PrecioUnitario = orden.Costo,
                Subtotal = orden.Costo
            });
        }

        var subtotal = items.Sum(i => i.Subtotal);

        if (request.Descuento > subtotal)
            return BadRequest(new { mensaje = "El descuento no puede superar el subtotal" });

        var total = subtotal - request.Descuento;

        // Pagos: montos positivos, un renglón por medio y suma = total.
        if (request.Pagos.Any(p => p.Monto <= 0))
            return BadRequest(new { mensaje = "Cada pago debe tener un monto mayor a 0" });

        var pagos = request.Pagos
            .GroupBy(p => p.MetodoPago)
            .Select(g => new FacturaPago { MetodoPago = g.Key, Monto = g.Sum(p => p.Monto) })
            .ToList();

        var sumaPagos = pagos.Sum(p => p.Monto);
        if (Math.Abs(sumaPagos - total) > Tolerancia)
            return BadRequest(new
            {
                mensaje = $"La suma de los pagos ({sumaPagos:N2}) no coincide con el total de la factura ({total:N2})"
            });

        var cliente = orden.Equipo.Cliente;
        var usuarioId = UsuarioActualId();

        await using var transaccion = await db.Database.BeginTransactionAsync();
        await Numeracion.BloquearAsync(db, Numeracion.Facturas);

        // Releído ya con el lock: cubre el doble click / dos cajeros.
        if (await db.Facturas.AnyAsync(f => f.OrdenId == orden.Id && f.Estado == EstadoFactura.Emitida))
            return BadRequest(new { mensaje = $"La orden {orden.NumeroOrden} ya tiene una factura emitida" });

        var factura = new Factura
        {
            Numero = await GenerarNumero(),
            Tipo = request.Tipo,
            Estado = EstadoFactura.Emitida,
            OrdenId = orden.Id,
            ClienteId = cliente.Id,
            ClienteNombre = $"{cliente.Nombre} {cliente.Apellido}".Trim(),
            ClienteDocumento = string.IsNullOrWhiteSpace(request.ClienteDocumento) ? null : request.ClienteDocumento.Trim(),
            ClienteDireccion = cliente.Direccion,
            UsuarioId = usuarioId,
            CajaId = caja.Id,
            Fecha = DateTime.UtcNow,
            Subtotal = subtotal,
            Descuento = request.Descuento,
            Total = total,
            Observaciones = string.IsNullOrWhiteSpace(request.Observaciones) ? null : request.Observaciones.Trim(),
            Items = items,
            Pagos = pagos
        };

        db.Facturas.Add(factura);

        await db.SaveChangesAsync();

        foreach (var pago in pagos)
        {
            db.MovimientosCaja.Add(new MovimientoCaja
            {
                CajaId = caja.Id,
                Tipo = TipoMovimientoCaja.Ingreso,
                MetodoPago = pago.MetodoPago,
                Monto = pago.Monto,
                Descripcion = $"Cobro factura {factura.Numero} · {orden.NumeroOrden}",
                Fecha = factura.Fecha,
                UsuarioId = usuarioId,
                FacturaId = factura.Id
            });
        }

        await db.SaveChangesAsync();
        await transaccion.CommitAsync();

        var creada = await ConsultaCompleta().AsNoTracking().FirstAsync(f => f.Id == factura.Id);
        return CreatedAtAction(nameof(Obtener), new { id = factura.Id }, Mapear(creada));
    }

    // Anular: solo Admin. Devuelve el dinero desde la caja abierta
    // (egresos con los mismos medios de pago) y libera la orden para
    // volver a facturarla.
    [HttpPost("{id:int}/anular")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Anular(int id, [FromBody] FacturaAnularDto request)
    {
        var factura = await db.Facturas
            .Include(f => f.Pagos)
            .Include(f => f.Orden)
            .FirstOrDefaultAsync(f => f.Id == id);

        if (factura is null)
            return NotFound(new { mensaje = "Factura no encontrada" });

        if (factura.Estado == EstadoFactura.Anulada)
            return BadRequest(new { mensaje = "La factura ya está anulada" });

        var motivo = request.Motivo.Trim();
        if (motivo.Length == 0)
            return BadRequest(new { mensaje = "Indicá el motivo de la anulación" });

        var caja = await db.Cajas
            .Include(c => c.Movimientos)
            .FirstOrDefaultAsync(c => c.Estado == EstadoCaja.Abierta);

        if (caja is null)
            return BadRequest(new { mensaje = "Abrí la caja para registrar la devolución de la anulación" });

        var efectivo = factura.Pagos.Where(p => p.MetodoPago == MetodoPago.Efectivo).Sum(p => p.Monto);
        if (efectivo > CajaCalculos.EfectivoEsperado(caja))
            return BadRequest(new { mensaje = "No hay suficiente efectivo en caja para devolver el cobro" });

        var usuarioId = UsuarioActualId();
        var ahora = DateTime.UtcNow;

        factura.Estado = EstadoFactura.Anulada;
        factura.FechaAnulacion = ahora;
        factura.MotivoAnulacion = motivo;

        foreach (var pago in factura.Pagos)
        {
            db.MovimientosCaja.Add(new MovimientoCaja
            {
                CajaId = caja.Id,
                Tipo = TipoMovimientoCaja.Egreso,
                MetodoPago = pago.MetodoPago,
                Monto = pago.Monto,
                Descripcion = $"Anulación factura {factura.Numero} · {factura.Orden.NumeroOrden}",
                Fecha = ahora,
                UsuarioId = usuarioId,
                FacturaId = factura.Id
            });
        }

        await db.SaveChangesAsync();

        var anulada = await ConsultaCompleta().AsNoTracking().FirstAsync(f => f.Id == id);
        return Ok(Mapear(anulada));
    }

    private IQueryable<Factura> ConsultaCompleta()
        => db.Facturas
            .Include(f => f.Orden).ThenInclude(o => o.Equipo)
            .Include(f => f.Cliente)
            .Include(f => f.Usuario)
            .Include(f => f.Items)
            .Include(f => f.Pagos);

    private async Task<string> GenerarNumero()
    {
        var numeros = await db.Facturas.AsNoTracking().Select(f => f.Numero).ToListAsync();

        var maximo = numeros
            .Select(n =>
            {
                var digitos = new string(n.Where(char.IsDigit).ToArray());
                return int.TryParse(digitos, out var valor) ? valor : 0;
            })
            .DefaultIfEmpty(0)
            .Max();

        return $"FAC-{(maximo + 1):D6}";
    }

    private int UsuarioActualId()
        => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 1;

    private static FacturaResponseDto Mapear(Factura f)
    {
        var equipo = f.Orden?.Equipo is null
            ? null
            : string.Join(' ', new[] { f.Orden.Equipo.Tipo, f.Orden.Equipo.Marca, f.Orden.Equipo.Modelo }
                .Where(s => !string.IsNullOrWhiteSpace(s)));

        return new FacturaResponseDto(
            f.Id,
            f.Numero,
            f.Tipo.ToString(),
            f.Estado.ToString(),
            f.OrdenId,
            f.Orden?.NumeroOrden ?? "",
            f.ClienteId,
            f.ClienteNombre,
            f.ClienteDocumento,
            f.ClienteDireccion,
            f.Cliente?.Telefono,
            f.Cliente?.Email,
            equipo,
            f.UsuarioId,
            f.Usuario?.Nombre ?? "",
            f.CajaId,
            f.Fecha,
            f.Subtotal,
            f.Descuento,
            f.Total,
            f.Observaciones,
            f.FechaAnulacion,
            f.MotivoAnulacion,
            f.Items
                .OrderBy(i => i.Id)
                .Select(i => new FacturaItemResponseDto(
                    i.Id, i.Tipo.ToString(), i.Descripcion, i.Cantidad, i.PrecioUnitario, i.Subtotal))
                .ToList(),
            f.Pagos
                .OrderBy(p => p.Id)
                .Select(p => new FacturaPagoResponseDto(p.Id, p.MetodoPago.ToString(), p.Monto))
                .ToList());
    }
}
