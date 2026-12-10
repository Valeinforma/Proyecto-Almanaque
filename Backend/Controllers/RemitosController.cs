using System.Security.Claims;
using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

// Remitos: comprobante de entrega de una orden, sin facturar. No exige
// caja abierta ni presupuesto con importe, y no genera movimientos de caja.
[ApiController]
[Route("api/remitos")]
[Authorize(Roles = "Admin,Tecnico,Recepcion")]
public class RemitosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] EstadoRemito? estado,
        [FromQuery] string? search,
        [FromQuery] DateTime? desde,
        [FromQuery] DateTime? hasta,
        [FromQuery] int? pagina = null,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        var query = ConsultaCompleta().AsNoTracking();

        if (estado.HasValue)
            query = query.Where(r => r.Estado == estado);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(r =>
                r.Numero.ToLower().Contains(termino) ||
                r.ClienteNombre.ToLower().Contains(termino) ||
                r.Orden.NumeroOrden.ToLower().Contains(termino));
        }

        if (desde.HasValue)
        {
            var d = DateTime.SpecifyKind(desde.Value.Date, DateTimeKind.Utc);
            query = query.Where(r => r.Fecha >= d);
        }

        if (hasta.HasValue)
        {
            var h = DateTime.SpecifyKind(hasta.Value.Date.AddDays(1), DateTimeKind.Utc);
            query = query.Where(r => r.Fecha < h);
        }

        var ordenados = query.OrderByDescending(r => r.Id);

        if (pagina.HasValue)
        {
            var total = await ordenados.CountAsync();
            var p = Paginacion.Calcular(total, pagina.Value, porPagina);
            var items = await ordenados.Skip(p.Saltar).Take(p.PorPagina).ToListAsync();
            return Ok(new PaginaDto<RemitoResponseDto>(
                items.Select(Mapear).ToList(), total, p.Pagina, p.PorPagina, p.TotalPaginas));
        }

        var remitos = await ordenados.ToListAsync();
        return Ok(remitos.Select(Mapear));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var remito = await ConsultaCompleta().AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);

        return remito is null
            ? NotFound(new { mensaje = "Remito no encontrado" })
            : Ok(Mapear(remito));
    }

    // Órdenes terminadas, con líneas (o costo) y sin remito vigente.
    [HttpGet("pendientes")]
    public async Task<IActionResult> Pendientes()
    {
        var conRemito = db.Remitos
            .Where(r => r.Estado == EstadoRemito.Emitido)
            .Select(r => r.OrdenId);

        var ordenes = await db.OrdenesServicio
            .AsNoTracking()
            .Where(o => FacturasController.EstadosFacturables.Contains(o.Estado)
                && !conRemito.Contains(o.Id)
                && (o.Costo > 0 || o.DetallesServicios.Any() || o.DetallesRepuestos.Any()))
            .OrderByDescending(o => o.Id)
            .Select(o => new OrdenRemitibleDto(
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
    public async Task<IActionResult> Crear([FromBody] RemitoCreateDto request)
    {
        var orden = await db.OrdenesServicio
            .Include(o => o.Equipo).ThenInclude(e => e.Cliente)
            .Include(o => o.DetallesServicios).ThenInclude(d => d.Servicio)
            .Include(o => o.DetallesRepuestos).ThenInclude(d => d.Repuesto)
            .FirstOrDefaultAsync(o => o.Id == request.OrdenId);

        if (orden is null)
            return BadRequest(new { mensaje = "La orden indicada no existe" });

        if (!FacturasController.EstadosFacturables.Contains(orden.Estado))
            return BadRequest(new
            {
                mensaje = $"La orden está en estado '{orden.Estado}': solo se emiten remitos de órdenes en estado Listo o Entregado"
            });

        if (await db.Remitos.AnyAsync(r => r.OrdenId == orden.Id && r.Estado == EstadoRemito.Emitido))
            return BadRequest(new { mensaje = $"La orden {orden.NumeroOrden} ya tiene un remito emitido" });

        var items = new List<RemitoItem>();
        items.AddRange(orden.DetallesServicios.Select(d => new RemitoItem
        {
            Tipo = TipoItemFactura.Servicio,
            Descripcion = d.Servicio?.Nombre ?? $"Servicio #{d.ServicioId}",
            Cantidad = d.Cantidad,
            PrecioUnitario = d.Precio,
            Subtotal = d.Subtotal
        }));
        items.AddRange(orden.DetallesRepuestos.Select(d => new RemitoItem
        {
            Tipo = TipoItemFactura.Repuesto,
            Descripcion = d.Repuesto?.Nombre ?? $"Repuesto #{d.RepuestoId}",
            Cantidad = d.Cantidad,
            PrecioUnitario = d.Precio,
            Subtotal = d.Subtotal
        }));

        if (items.Count == 0)
        {
            if (orden.Costo <= 0)
                return BadRequest(new { mensaje = "La orden no tiene líneas para detallar en el remito" });

            items.Add(new RemitoItem
            {
                Tipo = TipoItemFactura.Otro,
                Descripcion = $"Servicio técnico — orden {orden.NumeroOrden}",
                Cantidad = 1,
                PrecioUnitario = orden.Costo,
                Subtotal = orden.Costo
            });
        }

        var cliente = orden.Equipo.Cliente;

        await using var transaccion = await db.Database.BeginTransactionAsync();
        await Numeracion.BloquearAsync(db, Numeracion.Remitos);

        if (await db.Remitos.AnyAsync(r => r.OrdenId == orden.Id && r.Estado == EstadoRemito.Emitido))
            return BadRequest(new { mensaje = $"La orden {orden.NumeroOrden} ya tiene un remito emitido" });

        var remito = new Remito
        {
            Numero = await GenerarNumero(),
            Estado = EstadoRemito.Emitido,
            OrdenId = orden.Id,
            ClienteId = cliente.Id,
            ClienteNombre = $"{cliente.Nombre} {cliente.Apellido}".Trim(),
            ClienteDocumento = string.IsNullOrWhiteSpace(request.ClienteDocumento) ? null : request.ClienteDocumento.Trim(),
            ClienteDireccion = cliente.Direccion,
            UsuarioId = UsuarioActualId(),
            Fecha = DateTime.UtcNow,
            Total = items.Sum(i => i.Subtotal),
            Observaciones = string.IsNullOrWhiteSpace(request.Observaciones) ? null : request.Observaciones.Trim(),
            Items = items
        };

        db.Remitos.Add(remito);
        await db.SaveChangesAsync();
        await transaccion.CommitAsync();

        var creado = await ConsultaCompleta().AsNoTracking().FirstAsync(r => r.Id == remito.Id);
        return CreatedAtAction(nameof(Obtener), new { id = remito.Id }, Mapear(creado));
    }

    [HttpPost("{id:int}/anular")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Anular(int id, [FromBody] RemitoAnularDto request)
    {
        var remito = await db.Remitos.FirstOrDefaultAsync(r => r.Id == id);

        if (remito is null)
            return NotFound(new { mensaje = "Remito no encontrado" });

        if (remito.Estado == EstadoRemito.Anulado)
            return BadRequest(new { mensaje = "El remito ya está anulado" });

        var motivo = request.Motivo.Trim();
        if (motivo.Length == 0)
            return BadRequest(new { mensaje = "Indicá el motivo de la anulación" });

        remito.Estado = EstadoRemito.Anulado;
        remito.FechaAnulacion = DateTime.UtcNow;
        remito.MotivoAnulacion = motivo;

        await db.SaveChangesAsync();

        var anulado = await ConsultaCompleta().AsNoTracking().FirstAsync(r => r.Id == id);
        return Ok(Mapear(anulado));
    }

    private IQueryable<Remito> ConsultaCompleta()
        => db.Remitos
            .Include(r => r.Orden).ThenInclude(o => o.Equipo)
            .Include(r => r.Cliente)
            .Include(r => r.Usuario)
            .Include(r => r.Items);

    private async Task<string> GenerarNumero()
    {
        var numeros = await db.Remitos.AsNoTracking().Select(r => r.Numero).ToListAsync();

        var maximo = numeros
            .Select(n =>
            {
                var digitos = new string(n.Where(char.IsDigit).ToArray());
                return int.TryParse(digitos, out var valor) ? valor : 0;
            })
            .DefaultIfEmpty(0)
            .Max();

        return $"REM-{(maximo + 1):D6}";
    }

    private int UsuarioActualId()
        => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 1;

    private static RemitoResponseDto Mapear(Remito r)
    {
        var equipo = r.Orden?.Equipo is null
            ? null
            : string.Join(' ', new[] { r.Orden.Equipo.Tipo, r.Orden.Equipo.Marca, r.Orden.Equipo.Modelo }
                .Where(s => !string.IsNullOrWhiteSpace(s)));

        return new RemitoResponseDto(
            r.Id,
            r.Numero,
            r.Estado.ToString(),
            r.OrdenId,
            r.Orden?.NumeroOrden ?? "",
            r.ClienteId,
            r.ClienteNombre,
            r.ClienteDocumento,
            r.ClienteDireccion,
            r.Cliente?.Telefono,
            r.Cliente?.Email,
            equipo,
            r.Orden?.Equipo?.Imei,
            r.UsuarioId,
            r.Usuario?.Nombre ?? "",
            r.Fecha,
            r.Total,
            r.Observaciones,
            r.FechaAnulacion,
            r.MotivoAnulacion,
            r.Items
                .OrderBy(i => i.Id)
                .Select(i => new RemitoItemResponseDto(
                    i.Id, i.Tipo.ToString(), i.Descripcion, i.Cantidad, i.PrecioUnitario, i.Subtotal))
                .ToList());
    }
}
