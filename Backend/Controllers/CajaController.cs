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
    // Caja abierta con sus movimientos. 204 si no hay ninguna abierta.
    [HttpGet("actual")]
    public async Task<IActionResult> Actual()
    {
        var caja = await ConsultaCompleta()
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Estado == EstadoCaja.Abierta);

        return caja is null ? NoContent() : Ok(CajaCalculos.Detalle(caja));
    }

    // Historial de cajas (más reciente primero), con filtro opcional de fechas.
    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] DateTime? desde, [FromQuery] DateTime? hasta)
    {
        var query = db.Cajas
            .AsNoTracking()
            .Include(c => c.UsuarioApertura)
            .Include(c => c.UsuarioCierre)
            .Include(c => c.Movimientos)
            .AsQueryable();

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

        var cajas = await query
            .OrderByDescending(c => c.Id)
            .Take(200)
            .ToListAsync();

        return Ok(cajas.Select(CajaCalculos.Resumen));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var caja = await ConsultaCompleta()
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id);

        return caja is null
            ? NotFound(new { mensaje = "Caja no encontrada" })
            : Ok(CajaCalculos.Detalle(caja));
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
        var caja = await ConsultaCompleta()
            .FirstOrDefaultAsync(c => c.Estado == EstadoCaja.Abierta);

        if (caja is null)
            return BadRequest(new { mensaje = "No hay ninguna caja abierta" });

        caja.EfectivoEsperado = CajaCalculos.EfectivoEsperado(caja);
        caja.MontoContado = request.MontoContado;
        caja.Estado = EstadoCaja.Cerrada;
        caja.FechaCierre = DateTime.UtcNow;
        caja.UsuarioCierreId = UsuarioActualId();
        caja.ObservacionesCierre = Limpiar(request.Observaciones);

        await db.SaveChangesAsync();

        var cerrada = await ConsultaCompleta().AsNoTracking().FirstAsync(c => c.Id == caja.Id);
        return Ok(CajaCalculos.Detalle(cerrada));
    }

    // Ingreso o egreso manual (ej. compra de insumos, retiro, fondo de cambio).
    [HttpPost("movimientos")]
    public async Task<IActionResult> RegistrarMovimiento([FromBody] MovimientoCajaCreateDto request)
    {
        var caja = await ConsultaCompleta()
            .FirstOrDefaultAsync(c => c.Estado == EstadoCaja.Abierta);

        if (caja is null)
            return BadRequest(new { mensaje = "Abrí la caja antes de registrar movimientos" });

        var descripcion = request.Descripcion.Trim();
        if (descripcion.Length == 0)
            return BadRequest(new { mensaje = "La descripción es obligatoria" });

        if (request.Tipo == TipoMovimientoCaja.Egreso
            && request.MetodoPago == MetodoPago.Efectivo
            && request.Monto > CajaCalculos.EfectivoEsperado(caja))
        {
            return BadRequest(new { mensaje = "No hay suficiente efectivo en caja para ese egreso" });
        }

        db.MovimientosCaja.Add(new MovimientoCaja
        {
            CajaId = caja.Id,
            Tipo = request.Tipo,
            MetodoPago = request.MetodoPago,
            Monto = request.Monto,
            Descripcion = descripcion,
            Fecha = DateTime.UtcNow,
            UsuarioId = UsuarioActualId()
        });

        await db.SaveChangesAsync();

        return await Actual();
    }

    private IQueryable<Caja> ConsultaCompleta()
        => db.Cajas
            .Include(c => c.UsuarioApertura)
            .Include(c => c.UsuarioCierre)
            .Include(c => c.Movimientos).ThenInclude(m => m.Usuario)
            .Include(c => c.Movimientos).ThenInclude(m => m.Factura);

    private int UsuarioActualId()
        => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 1;

    private static string? Limpiar(string? texto)
        => string.IsNullOrWhiteSpace(texto) ? null : texto.Trim();
}
