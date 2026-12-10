using Backend.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

/// <summary>
/// Catálogo PÚBLICO para la pantalla de inicio del frontend.
/// No requiere sesión (AllowAnonymous): expone únicamente los
/// servicios y repuestos activos, con los mínimos campos necesarios
/// para mostrarlos como vitrina. Nunca informa cantidades de stock.
/// Los endpoints internos (/api/servicios, /api/repuestos)
/// conservan sus roles: esto es solo lectura de vitrina.
/// </summary>
[ApiController]
[Route("api/publico")]
[AllowAnonymous]
public class CatalogoPublicoController(AppDbContext db) : ControllerBase
{
    /// <summary>
    /// Devuelve el catálogo público: servicios ofrecidos y
    /// repuestos, indicando solo si hay o no disponibilidad.
    /// </summary>
    [HttpGet("catalogo")]
    public async Task<IActionResult> Catalogo()
    {
        var servicios = await db.Servicios
            .AsNoTracking()
            .Where(s => s.Activo)
            .OrderBy(s => s.Nombre)
            .Select(s => new
            {
                s.Id,
                s.Nombre,
                s.Descripcion,
                s.Precio,
                s.ImagenUrl
            })
            .ToListAsync();

        // El inventario es interno: se publica "disponible", no la cantidad.
        var repuestos = await db.Repuestos
            .AsNoTracking()
            .Where(r => r.Activo)
            .OrderBy(r => r.Nombre)
            .Select(r => new
            {
                r.Id,
                r.Nombre,
                r.Descripcion,
                r.Precio,
                Disponible = r.Stock > 0,
                r.ImagenUrl
            })
            .ToListAsync();

        return Ok(new { servicios, repuestos });
    }
}
