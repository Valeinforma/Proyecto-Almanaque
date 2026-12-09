using Backend.Data;
using Backend.Dtos;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

// Ajuste masivo de precios de repuestos y/o servicios: por porcentaje o
// monto fijo, con vista previa. Aplicar es todo o nada (una transacción).
[ApiController]
[Route("api/precios")]
[Authorize(Roles = "Admin")]
public class PreciosController(AppDbContext db) : ControllerBase
{
    private const decimal PrecioMaximo = 99999999m;

    [HttpPost("ajuste/vista-previa")]
    public async Task<IActionResult> VistaPrevia([FromBody] AjustePreciosDto request)
    {
        var error = Validar(request);
        if (error is not null) return BadRequest(new { mensaje = error });

        var (filas, _, _) = await CalcularAsync(request, tracking: false);
        var invalidas = filas.Count(f => f.PrecioNuevo <= 0 || f.PrecioNuevo > PrecioMaximo);

        return Ok(new AjustePreciosVistaPreviaDto(filas, filas.Count, invalidas));
    }

    [HttpPost("ajuste")]
    public async Task<IActionResult> Aplicar([FromBody] AjustePreciosDto request)
    {
        var error = Validar(request);
        if (error is not null) return BadRequest(new { mensaje = error });

        await using var transaccion = await db.Database.BeginTransactionAsync();

        var (filas, repuestos, servicios) = await CalcularAsync(request, tracking: true);

        if (filas.Count == 0)
            return BadRequest(new { mensaje = "No hay ítems que coincidan con el filtro" });

        var invalidas = filas.Count(f => f.PrecioNuevo <= 0 || f.PrecioNuevo > PrecioMaximo);
        if (invalidas > 0)
            return BadRequest(new
            {
                mensaje = $"{invalidas} ítem(s) quedarían con un precio menor o igual a 0 o fuera de rango; ajustá el valor o el filtro"
            });

        foreach (var r in repuestos)
            r.Precio = filas.First(f => f.Tipo == "Repuesto" && f.Id == r.Id).PrecioNuevo;

        foreach (var s in servicios)
            s.Precio = filas.First(f => f.Tipo == "Servicio" && f.Id == s.Id).PrecioNuevo;

        await db.SaveChangesAsync();
        await transaccion.CommitAsync();

        return Ok(new AjustePreciosResultadoDto(filas.Count, $"Se actualizaron {filas.Count} precios"));
    }

    private static string? Validar(AjustePreciosDto r)
    {
        if (r.Valor == 0)
            return "El valor del ajuste no puede ser 0";

        if (r.Modo == ModoAjuste.Porcentaje && r.Valor <= -100)
            return "El porcentaje no puede ser -100 % o menos";

        return null;
    }

    private async Task<(List<AjustePrecioFilaDto> Filas, List<Models.Repuesto> Repuestos, List<Models.Servicio> Servicios)>
        CalcularAsync(AjustePreciosDto r, bool tracking)
    {
        var repuestos = new List<Models.Repuesto>();
        var servicios = new List<Models.Servicio>();

        if (r.Objetivo is ObjetivoAjuste.Repuestos or ObjetivoAjuste.Ambos)
        {
            var q = tracking ? db.Repuestos.AsQueryable() : db.Repuestos.AsNoTracking();
            if (r.SoloActivos) q = q.Where(x => x.Activo);
            if (!string.IsNullOrWhiteSpace(r.Marca))
            {
                var m = r.Marca.Trim().ToLower();
                q = q.Where(x => x.Marca != null && x.Marca.ToLower() == m);
            }
            if (r.RepuestoIds is { Count: > 0 })
                q = q.Where(x => r.RepuestoIds.Contains(x.Id));
            repuestos = await q.OrderBy(x => x.Nombre).ThenBy(x => x.Id).ToListAsync();
        }

        // Los servicios no tienen marca: con filtro de marca no se tocan.
        if (r.Objetivo is ObjetivoAjuste.Servicios or ObjetivoAjuste.Ambos && string.IsNullOrWhiteSpace(r.Marca))
        {
            var q = tracking ? db.Servicios.AsQueryable() : db.Servicios.AsNoTracking();
            if (r.SoloActivos) q = q.Where(x => x.Activo);
            if (r.ServicioIds is { Count: > 0 })
                q = q.Where(x => r.ServicioIds.Contains(x.Id));
            servicios = await q.OrderBy(x => x.Nombre).ThenBy(x => x.Id).ToListAsync();
        }

        var filas = repuestos
            .Select(x => new AjustePrecioFilaDto("Repuesto", x.Id, x.Nombre, x.Marca, x.Precio, Nuevo(x.Precio, r)))
            .Concat(servicios
                .Select(x => new AjustePrecioFilaDto("Servicio", x.Id, x.Nombre, null, x.Precio, Nuevo(x.Precio, r))))
            .ToList();

        return (filas, repuestos, servicios);
    }

    private static decimal Nuevo(decimal actual, AjustePreciosDto r)
    {
        var nuevo = r.Modo == ModoAjuste.Porcentaje
            ? actual * (1 + r.Valor / 100m)
            : actual + r.Valor;

        return r.RedondearEntero
            ? Math.Round(nuevo, 0, MidpointRounding.AwayFromZero)
            : Math.Round(nuevo, 2, MidpointRounding.AwayFromZero);
    }
}
