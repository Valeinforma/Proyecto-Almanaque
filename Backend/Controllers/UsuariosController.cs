using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace Backend.Controllers;

[ApiController]
[Route("api/usuarios")]
[Authorize(Roles = "Admin")]
public class UsuariosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Listar(
        [FromQuery] string? search = null,
        [FromQuery] int? pagina = null,
        [FromQuery] int porPagina = Paginacion.PorDefecto)
    {
        var query = db.Usuarios.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var termino = search.Trim().ToLower();
            query = query.Where(u =>
                u.Nombre.ToLower().Contains(termino) ||
                u.Email.ToLower().Contains(termino) ||
                u.Rol.ToLower().Contains(termino));
        }

        var ordenados = query
            .OrderBy(u => u.Nombre)
            .ThenBy(u => u.Id)
            .Select(u => new UsuarioResponseDto(u.Id, u.Nombre, u.Email, u.Rol, u.Activo));

        // Sin "pagina" se devuelve la lista completa.
        if (pagina.HasValue)
            return Ok(await ordenados.PaginarAsync(pagina.Value, porPagina));

        return Ok(await ordenados.ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var usuario = await db.Usuarios
            .AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new UsuarioResponseDto(u.Id, u.Nombre, u.Email, u.Rol, u.Activo))
            .FirstOrDefaultAsync();

        if (usuario is null)
            return NotFound(new { mensaje = "Usuario no encontrado" });

        return Ok(usuario);
    }

    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] UsuarioCreateDto request)
    {
        if (!Roles.Todos.Contains(request.Rol))
            return BadRequest(new { mensaje = $"Rol inválido. Valores permitidos: {string.Join(", ", Roles.Todos)}" });

        if (request.Nombre.Trim().Length < 2)
            return BadRequest(new { mensaje = "El nombre debe tener al menos 2 caracteres" });

        if (!Validaciones.Email(request.Email, out var emailValido))
            return BadRequest(new { mensaje = Validaciones.MensajeEmail });

        var email = emailValido!;

        if (await db.Usuarios.AnyAsync(u => u.Email.ToLower() == email))
            return Conflict(new { mensaje = "Ya existe un usuario con ese email" });

        var usuario = new Usuario
        {
            Nombre = request.Nombre.Trim(),
            Email = email,
            PasswordHash = AuthService.HashPassword(request.Password),
            Rol = request.Rol,
            Activo = request.Activo
        };

        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        var response = new UsuarioResponseDto(usuario.Id, usuario.Nombre, usuario.Email, usuario.Rol, usuario.Activo);
        return CreatedAtAction(nameof(Obtener), new { id = usuario.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Editar(int id, [FromBody] UsuarioUpdateDto request)
    {
        var usuario = await db.Usuarios.FindAsync(id);

        if (usuario is null)
            return NotFound(new { mensaje = "Usuario no encontrado" });

        if (!Roles.Todos.Contains(request.Rol))
            return BadRequest(new { mensaje = $"Rol inválido. Valores permitidos: {string.Join(", ", Roles.Todos)}" });

        if (request.Nombre.Trim().Length < 2)
            return BadRequest(new { mensaje = "El nombre debe tener al menos 2 caracteres" });

        // Un email ya guardado no bloquea la edición (cuentas viejas).
        var email = request.Email.Trim().ToLower();

        if (email != usuario.Email.ToLower() && !Validaciones.Email(email, out _))
            return BadRequest(new { mensaje = Validaciones.MensajeEmail });

        if (await db.Usuarios.AnyAsync(u => u.Email.ToLower() == email && u.Id != id))
            return Conflict(new { mensaje = "Ya existe un usuario con ese email" });

        // Sin ningún Admin activo nadie podría volver a administrar el sistema.
        var dejaDeSerAdmin = usuario.Rol == Roles.Admin && usuario.Activo
            && (request.Rol != Roles.Admin || !request.Activo);

        if (dejaDeSerAdmin
            && !await db.Usuarios.AnyAsync(u => u.Id != id && u.Activo && u.Rol == Roles.Admin))
            return BadRequest(new { mensaje = "Es el único administrador activo: nombrá otro antes de cambiarle el rol o desactivarlo" });

        usuario.Nombre = request.Nombre.Trim();
        usuario.Email = email;
        usuario.Rol = request.Rol;
        usuario.Activo = request.Activo;

        if (!string.IsNullOrEmpty(request.Password))
            usuario.PasswordHash = AuthService.HashPassword(request.Password);

        await db.SaveChangesAsync();

        return Ok(new { mensaje = "Usuario actualizado" });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var usuario = await db.Usuarios.FindAsync(id);

        if (usuario is null)
            return NotFound(new { mensaje = "Usuario no encontrado" });

        if (int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var actual) && actual == id)
            return BadRequest(new { mensaje = "No puedes eliminar tu propio usuario" });

        var tieneOrdenes = await db.OrdenesServicio.AnyAsync(o => o.UsuarioId == id);

        if (tieneOrdenes)
            return Conflict(new { mensaje = "No se puede eliminar: el usuario tiene órdenes de servicio" });

        var tieneCaja =
            await db.Facturas.AnyAsync(f => f.UsuarioId == id) ||
            await db.MovimientosCaja.AnyAsync(m => m.UsuarioId == id) ||
            await db.Cajas.AnyAsync(c => c.UsuarioAperturaId == id || c.UsuarioCierreId == id);

        if (tieneCaja)
            return Conflict(new { mensaje = "No se puede eliminar: el usuario tiene facturas o movimientos de caja (podés desactivarlo)" });

        if (await db.Remitos.AnyAsync(r => r.UsuarioId == id))
            return Conflict(new { mensaje = "No se puede eliminar: el usuario emitió remitos (podés desactivarlo)" });

        db.Usuarios.Remove(usuario);
        await db.SaveChangesAsync();

        return Ok(new { mensaje = "Usuario eliminado" });
    }
}
