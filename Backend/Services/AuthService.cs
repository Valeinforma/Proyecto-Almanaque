using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

public class AuthService(AppDbContext db)
{
    public async Task<UsuarioInfoDto?> LoginAsync(LoginRequestDto request)
    {
        var email = request.Email.Trim().ToLower();

        var usuario = await db.Usuarios
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

        if (usuario is null || !usuario.Activo || !VerificarPassword(request.Password, usuario.PasswordHash))
            return null;

        return new UsuarioInfoDto(usuario.Id, usuario.Nombre, usuario.Email, usuario.Rol);
    }

    public async Task<Usuario?> GetUsuarioAsync(int id)
        => await db.Usuarios.FirstOrDefaultAsync(u => u.Id == id);

    /// <summary>
    /// Alta de usuario desde el registro público (sin sesión).
    /// El rol SIEMPRE es Recepcion (no se acepta del cliente) para
    /// que nadie pueda auto-asignarse Admin/Tecnico.
    /// Devuelve:
    ///   · null si el email ya existe (el controller responde 409)
    ///   · el DTO de sesión si todo salió bien (mismo shape que el
    ///     login, para que el frontend guarde la sesión igual)
    /// </summary>
    public async Task<UsuarioInfoDto?> RegistroAsync(RegistroRequestDto request)
    {
        var email = request.Email.Trim().ToLower();

        if (await db.Usuarios.AnyAsync(u => u.Email.ToLower() == email))
            return null;

        var usuario = new Usuario
        {
            Nombre = request.Nombre.Trim(),
            Email = email,
            PasswordHash = HashPassword(request.Password),
            Rol = Roles.Recepcion,
            Activo = true
        };

        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        return new UsuarioInfoDto(usuario.Id, usuario.Nombre, usuario.Email, usuario.Rol);
    }

    /// <summary>
    /// Cambia la contraseña del propio usuario. Devuelve false si la
    /// actual no coincide (o el usuario no existe / está inactivo).
    /// </summary>
    public async Task<bool> CambiarPasswordAsync(int id, string actual, string nueva)
    {
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Id == id);

        if (usuario is null || !usuario.Activo || !VerificarPassword(actual, usuario.PasswordHash))
            return false;

        usuario.PasswordHash = HashPassword(nueva);
        await db.SaveChangesAsync();
        return true;
    }

    public static string HashPassword(string password)
        => BCrypt.Net.BCrypt.HashPassword(password);

    public static bool VerificarPassword(string password, string hash)
        => BCrypt.Net.BCrypt.Verify(password, hash);

    /// <summary>
    /// Login con Google: el email ya viene VERIFICADO por Firebase
    /// (FirebaseAuthService valida el ID token). Si la cuenta no
    /// existe se crea con rol Recepcion — mismo criterio que el
    /// registro público. Devuelve null solo si el usuario existe
    /// pero está inactivo (el controller responde 403).
    /// </summary>
    public async Task<UsuarioInfoDto?> LoginConGoogleAsync(GoogleUser google)
    {
        var email = google.Email.Trim().ToLowerInvariant();

        var usuario = await db.Usuarios
            .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

        if (usuario is null)
        {
            usuario = new Usuario
            {
                // El nombre de la cuenta de Google puede superar la columna.
                Nombre = google.Nombre.Length > 100 ? google.Nombre[..100] : google.Nombre,
                Email = email,
                // La columna es NOT NULL. Con un hash aleatorio el
                // login local queda imposible hasta que un Admin le
                // asigne contraseña desde Usuarios.
                PasswordHash = HashPassword(Guid.NewGuid().ToString()),
                Rol = Roles.Recepcion,
                Activo = true
            };

            db.Usuarios.Add(usuario);

            try
            {
                await db.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // Otro pedido creó el mismo email en paralelo
                // (el índice único lo frenó): releemos.
                db.Entry(usuario).State = EntityState.Detached;

                usuario = await db.Usuarios
                    .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

                if (usuario is null)
                    throw;
            }
        }

        if (!usuario.Activo)
            return null;

        return new UsuarioInfoDto(usuario.Id, usuario.Nombre, usuario.Email, usuario.Rol);
    }
}
