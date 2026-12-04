using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

// Las cuentas de seed.sql tienen contraseñas publicadas en el repo.
// Al arrancar:
//   · si está definida Auth:PasswordAdmin (en Render: Auth__PasswordAdmin)
//     y el admin sigue con la contraseña de ejemplo, se reemplaza;
//   · cualquier cuenta que conserve la de ejemplo se avisa en el log.
public static class CuentasIniciales
{
    private const string EmailAdmin = "admin@techfix.com";

    private static readonly (string Email, string Password)[] DeEjemplo =
    [
        (EmailAdmin, "admin123"),
        ("tecnico@techfix.com", "tecnico123"),
        ("recepcion@techfix.com", "recepcion123")
    ];

    public static async Task AsegurarAsync(AppDbContext db, IConfiguration config, ILogger log)
    {
        var nueva = config["Auth:PasswordAdmin"];

        foreach (var (email, password) in DeEjemplo)
        {
            var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Email == email);

            if (usuario is null || !usuario.Activo
                || !AuthService.VerificarPassword(password, usuario.PasswordHash))
            {
                continue;
            }

            if (email == EmailAdmin && !string.IsNullOrWhiteSpace(nueva)
                && nueva.Length >= 8 && nueva != password)
            {
                usuario.PasswordHash = AuthService.HashPassword(nueva);
                await db.SaveChangesAsync();
                log.LogInformation("Se reemplazó la contraseña de ejemplo de {Email}.", email);
                continue;
            }

            log.LogWarning(
                "{Email} sigue usando la contraseña de ejemplo. Cambiala (para el admin: Auth__PasswordAdmin, mínimo 8 caracteres).",
                email);
        }
    }
}
