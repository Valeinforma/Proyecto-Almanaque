using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

// Datos del taller: los lee cualquier usuario (salen en los comprobantes)
// y solo un Admin los cambia.
[ApiController]
[Route("api/configuracion")]
[Authorize]
public class ConfiguracionController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Obtener()
    {
        var config = await db.ConfiguracionTaller
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == ConfiguracionTaller.IdUnico);

        return Ok(Mapear(config ?? new ConfiguracionTaller { Nombre = "TechFix" }));
    }

    [HttpPut]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Guardar([FromBody] ConfiguracionTallerDto request)
    {
        if (!Validaciones.Telefono(request.Telefono, out var telefono))
            return BadRequest(new { mensaje = Validaciones.MensajeTelefono });

        if (!Validaciones.Email(request.Email, out var email))
            return BadRequest(new { mensaje = Validaciones.MensajeEmail });

        var config = await db.ConfiguracionTaller.FindAsync(ConfiguracionTaller.IdUnico);

        if (config is null)
        {
            config = new ConfiguracionTaller();
            db.ConfiguracionTaller.Add(config);
        }

        config.Nombre = request.Nombre.Trim();
        config.Telefono = telefono;
        config.Email = email;
        config.Direccion = Validaciones.Limpiar(request.Direccion);

        await db.SaveChangesAsync();

        return Ok(Mapear(config));
    }

    private static ConfiguracionTallerDto Mapear(ConfiguracionTaller c) => new()
    {
        Nombre = c.Nombre,
        Telefono = c.Telefono,
        Email = c.Email,
        Direccion = c.Direccion
    };
}
