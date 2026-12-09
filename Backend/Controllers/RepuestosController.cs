using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

[ApiController]
[Route("api/repuestos")]
[Authorize(Roles = "Admin,Tecnico")]
public class RepuestosController(AppDbContext db, SupabaseStorageService storage) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? search,
        [FromQuery] bool? soloActivos,
        [FromQuery] string? marca,
        [FromQuery] int? pagina = null,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        var query = db.Repuestos.AsNoTracking().AsQueryable();

        if (soloActivos == true)
            query = query.Where(r => r.Activo);

        if (!string.IsNullOrWhiteSpace(marca))
        {
            var m = marca.Trim().ToLower();
            query = query.Where(r => r.Marca != null && r.Marca.ToLower() == m);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(r =>
                r.Nombre.ToLower().Contains(termino) ||
                (r.Marca != null && r.Marca.ToLower().Contains(termino)) ||
                (r.Descripcion != null && r.Descripcion.ToLower().Contains(termino)));
        }

        var ordenados = query.OrderBy(r => r.Nombre).ThenBy(r => r.Id);

        // Sin "pagina" se devuelve la lista completa (la usan los desplegables).
        if (pagina.HasValue)
            return Ok(await ordenados.PaginarAsync(pagina.Value, porPagina));

        var repuestos = await ordenados.ToListAsync();

        return Ok(repuestos);
    }

    // Marcas distintas cargadas (alimentan el filtro y las sugerencias del form).
    [HttpGet("marcas")]
    public async Task<IActionResult> Marcas()
    {
        var marcas = await db.Repuestos.AsNoTracking()
            .Where(r => r.Marca != null && r.Marca != "")
            .Select(r => r.Marca!)
            .Distinct()
            .OrderBy(m => m)
            .ToListAsync();

        return Ok(marcas);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var repuesto = await db.Repuestos.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id);

        if (repuesto is null)
            return NotFound(new { mensaje = "Repuesto no encontrado" });

        return Ok(repuesto);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] RepuestoCreateDto request)
    {
        if (ImagenesCatalogo.FaltaImagen(request.Activo, request.ImagenUrl))
            return BadRequest(new { mensaje = ImagenesCatalogo.MensajeObligatoria });

        var repuesto = new Repuesto
        {
            Nombre = request.Nombre.Trim(),
            Descripcion = request.Descripcion,
            Marca = string.IsNullOrWhiteSpace(request.Marca) ? null : request.Marca.Trim(),
            Precio = request.Precio,
            Stock = request.Stock,
            Activo = request.Activo,
            ImagenUrl = request.ImagenUrl
        };

        db.Repuestos.Add(repuesto);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(Obtener), new { id = repuesto.Id }, repuesto);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Editar(int id, [FromBody] RepuestoUpdateDto request)
    {
        var repuesto = await db.Repuestos.FindAsync(id);

        if (repuesto is null)
            return NotFound(new { mensaje = "Repuesto no encontrado" });

        if (ImagenesCatalogo.FaltaImagen(request.Activo, request.ImagenUrl))
            return BadRequest(new { mensaje = ImagenesCatalogo.MensajeObligatoria });

        var imagenVieja = repuesto.ImagenUrl;

        repuesto.Nombre = request.Nombre.Trim();
        repuesto.Descripcion = request.Descripcion;
        repuesto.Marca = string.IsNullOrWhiteSpace(request.Marca) ? null : request.Marca.Trim();
        repuesto.Precio = request.Precio;
        repuesto.Stock = request.Stock;
        repuesto.Activo = request.Activo;
        repuesto.ImagenUrl = request.ImagenUrl;

        await db.SaveChangesAsync();

        // Si la foto cambió (o se quitó), borramos la vieja del
        // bucket cuando ya nadie la usa. Best-effort.
        if (imagenVieja != request.ImagenUrl)
            await ImagenesCatalogo.EliminarSiHuerfanaAsync(db, storage, imagenVieja);

        return Ok(new { mensaje = "Repuesto actualizado" });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var repuesto = await db.Repuestos.FindAsync(id);

        if (repuesto is null)
            return NotFound(new { mensaje = "Repuesto no encontrado" });

        var enUso = await db.OrdenRepuestoDetalles.AnyAsync(d => d.RepuestoId == id);

        if (enUso)
            return Conflict(new { mensaje = "No se puede eliminar: el repuesto se usa en órdenes de servicio" });

        db.Repuestos.Remove(repuesto);
        await db.SaveChangesAsync();

        // Foto del repuesto: borrarla del bucket si nadie más la usa.
        await ImagenesCatalogo.EliminarSiHuerfanaAsync(db, storage, repuesto.ImagenUrl);

        return Ok(new { mensaje = "Repuesto eliminado" });
    }
}
