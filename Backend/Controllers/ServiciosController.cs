using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

[ApiController]
[Route("api/servicios")]
[Authorize]
public class ServiciosController(AppDbContext db, SupabaseStorageService storage) : ControllerBase
{
    private const string MensajeNombreRepetido = "Ya existe un servicio con ese nombre";

    private Task<bool> NombreRepetidoAsync(string nombre)
    {
        var buscado = nombre.Trim().ToLower();
        return db.Servicios.AnyAsync(s => s.Nombre.ToLower() == buscado);
    }

    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? search,
        [FromQuery] bool? soloActivos,
        [FromQuery] int? pagina = null,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        var query = db.Servicios.AsNoTracking().AsQueryable();

        if (soloActivos == true)
            query = query.Where(s => s.Activo);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(s =>
                s.Nombre.ToLower().Contains(termino) ||
                (s.Descripcion != null && s.Descripcion.ToLower().Contains(termino)));
        }

        var ordenados = query.OrderBy(s => s.Nombre).ThenBy(s => s.Id);

        // Sin "pagina" se devuelve la lista completa (la usan los desplegables).
        if (pagina.HasValue)
            return Ok(await ordenados.PaginarAsync(pagina.Value, porPagina));

        var servicios = await ordenados.ToListAsync();

        return Ok(servicios);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var servicio = await db.Servicios.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id);

        if (servicio is null)
            return NotFound(new { mensaje = "Servicio no encontrado" });

        return Ok(servicio);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Tecnico")]
    public async Task<IActionResult> Crear([FromBody] ServicioCreateDto request)
    {
        if (ImagenesCatalogo.FaltaImagen(request.Activo, request.ImagenUrl))
            return BadRequest(new { mensaje = ImagenesCatalogo.MensajeObligatoria });

        if (await NombreRepetidoAsync(request.Nombre))
            return Conflict(new { mensaje = MensajeNombreRepetido });

        var servicio = new Servicio
        {
            Nombre = request.Nombre.Trim(),
            Descripcion = Validaciones.Limpiar(request.Descripcion),
            Precio = request.Precio,
            Activo = request.Activo,
            ImagenUrl = request.ImagenUrl
        };

        db.Servicios.Add(servicio);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(Obtener), new { id = servicio.Id }, servicio);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin,Tecnico")]
    public async Task<IActionResult> Editar(int id, [FromBody] ServicioUpdateDto request)
    {
        var servicio = await db.Servicios.FindAsync(id);

        if (servicio is null)
            return NotFound(new { mensaje = "Servicio no encontrado" });

        if (ImagenesCatalogo.FaltaImagen(request.Activo, request.ImagenUrl))
            return BadRequest(new { mensaje = ImagenesCatalogo.MensajeObligatoria });

        // Solo si cambia el nombre: un duplicado viejo se puede seguir editando.
        if (!servicio.Nombre.Equals(request.Nombre.Trim(), StringComparison.OrdinalIgnoreCase)
            && await NombreRepetidoAsync(request.Nombre))
            return Conflict(new { mensaje = MensajeNombreRepetido });

        var imagenVieja = servicio.ImagenUrl;

        servicio.Nombre = request.Nombre.Trim();
        servicio.Descripcion = Validaciones.Limpiar(request.Descripcion);
        servicio.Precio = request.Precio;
        servicio.Activo = request.Activo;
        servicio.ImagenUrl = request.ImagenUrl;

        await db.SaveChangesAsync();

        // Foto vieja → fuera del bucket si cambió y nadie más la usa.
        if (imagenVieja != request.ImagenUrl)
            await ImagenesCatalogo.EliminarSiHuerfanaAsync(db, storage, imagenVieja);

        return Ok(new { mensaje = "Servicio actualizado" });
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin,Tecnico")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var servicio = await db.Servicios.FindAsync(id);

        if (servicio is null)
            return NotFound(new { mensaje = "Servicio no encontrado" });

        var enUso = await db.OrdenDetalles.AnyAsync(d => d.ServicioId == id);

        if (enUso)
            return Conflict(new { mensaje = "No se puede eliminar: el servicio está en órdenes de servicio" });

        db.Servicios.Remove(servicio);
        await db.SaveChangesAsync();

        // Foto del servicio: borrarla del bucket si nadie más la usa.
        await ImagenesCatalogo.EliminarSiHuerfanaAsync(db, storage, servicio.ImagenUrl);

        return Ok(new { mensaje = "Servicio eliminado" });
    }
}
