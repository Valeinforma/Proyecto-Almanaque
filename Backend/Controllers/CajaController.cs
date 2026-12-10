using System.Security.Claims;
using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

// Caja del taller: apertura con saldo inicial, movimientos manuales,
// cobros de facturas (los registra FacturasController) y cierre con
// arqueo. Solo puede haber una caja abierta a la vez.
[ApiController]
[Route("api/caja")]
[Authorize(Roles = "Admin,Recepcion")]
public class CajaController(AppDbContext db) : ControllerBase
{
    // Resumen de la caja abierta. 204 si no hay ninguna abierta.
    [HttpGet("actual")]
    public async Task<IActionResult> Actual()
    {
        var caja = await ConUsuarios()
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Estado == EstadoCaja.Abierta);

        return caja is null ? NoContent() : Ok(await DetalleAsync(caja));
    }

    // Historial de cajas (más reciente primero), paginado y con filtros
    // opcionales de estado y fechas.
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] DateTime? desde,
        [FromQuery] DateTime? hasta,
        [FromQuery] EstadoCaja? estado,
        [FromQuery] int pagina = 1,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        var query = ConUsuarios().AsNoTracking();

        if (estado.HasValue)
            query = query.Where(c => c.Estado == estado.Value);

        if (desde.HasValue)
        {
            var d = DateTime.SpecifyKind(desde.Value.Date, DateTimeKind.Utc);
            query = query.Where(c => c.FechaApertura >= d);
        }

        if (hasta.HasValue)
        {
            var h = DateTime.SpecifyKind(hasta.Value.Date.AddDays(1), DateTimeKind.Utc);
            query = query.Where(c => c.FechaApertura < h);
        }

        var total = await query.CountAsync();
        var p = Paginacion.Calcular(total, pagina, porPagina);

        var cajas = await query
            .OrderByDescending(c => c.Id)
            .Skip(p.Saltar)
            .Take(p.PorPagina)
            .ToListAsync();

        var totales = await CajaCalculos.TotalesAsync(db, cajas.Select(c => c.Id).ToArray());
        var items = cajas.Select(c => CajaCalculos.Resumen(c, totales)).ToList();

        return Ok(new PaginaDto<CajaResumenDto>(items, total, p.Pagina, p.PorPagina, p.TotalPaginas));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var caja = await ConUsuarios()
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id);

        return caja is null
            ? NotFound(new { mensaje = "Caja no encontrada" })
            : Ok(await DetalleAsync(caja));
    }

    // Movimientos de una caja, del más reciente al más viejo, de a páginas.
    [HttpGet("{id:int}/movimientos")]
    public async Task<IActionResult> Movimientos(
        int id,
        [FromQuery] int pagina = 1,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        if (!await db.Cajas.AnyAsync(c => c.Id == id))
            return NotFound(new { mensaje = "Caja no encontrada" });

        var query = db.MovimientosCaja.AsNoTracking().Where(m => m.CajaId == id);

        var total = await query.CountAsync();
        var p = Paginacion.Calcular(total, pagina, porPagina);

        var movimientos = await query
            .Include(m => m.Usuario)
            .Include(m => m.Factura)
            .OrderByDescending(m => m.Fecha)
            .ThenByDescending(m => m.Id)
            .Skip(p.Saltar)
            .Take(p.PorPagina)
            .ToListAsync();

        var items = movimientos.Select(CajaCalculos.Movimiento).ToList();

        return Ok(new PaginaDto<MovimientoCajaResponseDto>(
            items, total, p.Pagina, p.PorPagina, p.TotalPaginas));
    }

    [HttpPost("abrir")]
    public async Task<IActionResult> Abrir([FromBody] CajaAbrirDto request)
    {
        if (await CajaCalculos.ObtenerAbiertaAsync(db) is not null)
            return BadRequest(new { mensaje = "Ya hay una caja abierta. Cerrala antes de abrir otra." });

        var caja = new Caja
        {
            Estado = EstadoCaja.Abierta,
            FechaApertura = DateTime.UtcNow,
            SaldoInicial = request.SaldoInicial,
            UsuarioAperturaId = UsuarioActualId(),
            Observaciones = Limpiar(request.Observaciones)
        };

        db.Cajas.Add(caja);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Dos aperturas simultáneas: el índice único filtrado frena la segunda.
            return BadRequest(new { mensaje = "Ya hay una caja abierta. Cerrala antes de abrir otra." });
        }

        return await Actual();
    }

    [HttpPost("cerrar")]
    public async Task<IActionResult> Cerrar([FromBody] CajaCerrarDto request)
    {
        var caja = await CajaCalculos.ObtenerAbiertaAsync(db);

        if (caja is null)
            return BadRequest(new { mensaje = "No hay ninguna caja abierta" });

        var totales = await CajaCalculos.TotalesAsync(db, caja.Id);
        caja.EfectivoEsperado = CajaCalculos.EfectivoEsperado(caja, totales);
        caja.MontoContado = request.MontoContado!.Value;
        caja.Estado = EstadoCaja.Cerrada;
        caja.FechaCierre = DateTime.UtcNow;
        caja.UsuarioCierreId = UsuarioActualId();
        caja.ObservacionesCierre = Limpiar(request.Observaciones);

        await db.SaveChangesAsync();

        var cerrada = await ConUsuarios().AsNoTracking().FirstAsync(c => c.Id == caja.Id);
        return Ok(await DetalleAsync(cerrada));
    }

    // Ingreso o egreso manual (ej. compra de insumos, retiro, fondo de cambio).
    [HttpPost("movimientos")]
    public async Task<IActionResult> RegistrarMovimiento([FromBody] MovimientoCajaCreateDto request)
    {
        // Sacar dinero de la caja es solo del Admin.
        if (request.Tipo == TipoMovimientoCaja.Egreso && !User.IsInRole(Roles.Admin))
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new { mensaje = "Solo un administrador puede registrar egresos de caja" });

        var caja = await CajaCalculos.ObtenerAbiertaAsync(db);

        if (caja is null)
            return BadRequest(new { mensaje = "Abrí la caja antes de registrar movimientos" });

        var descripcion = request.Descripcion.Trim();
        if (descripcion.Length == 0)
            return BadRequest(new { mensaje = "La descripción es obligatoria" });

        if (request.Tipo == TipoMovimientoCaja.Egreso
            && request.MetodoPago == MetodoPago.Efectivo
            && request.Monto > CajaCalculos.EfectivoEsperado(
                caja, await CajaCalculos.TotalesAsync(db, caja.Id)))
        {
            return BadRequest(new { mensaje = "No hay suficiente efectivo en caja para ese egreso" });
        }

        db.MovimientosCaja.Add(new MovimientoCaja
        {
            CajaId = caja.Id,
            Tipo = request.Tipo!.Value,
            MetodoPago = request.MetodoPago!.Value,
            Monto = request.Monto,
            Descripcion = descripcion,
            Fecha = DateTime.UtcNow,
            UsuarioId = UsuarioActualId()
        });

        await db.SaveChangesAsync();

        return await Actual();
    }

    private IQueryable<Caja> ConUsuarios()
        => db.Cajas
            .Include(c => c.UsuarioApertura)
            .Include(c => c.UsuarioCierre);

    private async Task<CajaDetalleDto> DetalleAsync(Caja caja)
        => CajaCalculos.Detalle(caja, await CajaCalculos.TotalesAsync(db, caja.Id));

    private int UsuarioActualId()
        => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 1;

    private static string? Limpiar(string? texto)
        => string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();
}
