using System.Security.Claims;
using System.Text.Encodings.Web;
using Backend.Data;
using Backend.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Backend.Services;

// Autenticación por "Authorization: Bearer <token>" (ver TokenService).
// El usuario tiene que existir y estar activo; su rol sale de la base.
public class TokenAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    AppDbContext db,
    TokenService tokens,
    IConfiguration config) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Bearer";
    private const string Prefijo = "Bearer ";

    // Auth:Habilitada (default true). Solo con un "false" explícito la API
    // queda abierta para pedidos SIN credenciales (entran como admin);
    // pensado para demos locales. Una credencial inválida, vencida o de
    // un usuario inactivo se rechaza siempre.
    public static bool Habilitada(IConfiguration config)
        => !bool.TryParse(config["Auth:Habilitada"], out var valor) || valor;

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var header = Request.Headers.Authorization.ToString();

        if (string.IsNullOrWhiteSpace(header))
            return Habilitada(config)
                ? AuthenticateResult.NoResult()
                : Exito(1, "admin@techfix.com", "Admin (abierto)", Roles.Admin);

        if (!header.StartsWith(Prefijo, StringComparison.OrdinalIgnoreCase))
            return AuthenticateResult.Fail("Esquema de autorización no soportado");

        var usuarioId = tokens.Validar(header[Prefijo.Length..].Trim());

        if (usuarioId is null)
            return AuthenticateResult.Fail("Token inválido o vencido");

        var usuario = await db.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == usuarioId);

        if (usuario is null || !usuario.Activo)
            return AuthenticateResult.Fail("Usuario inexistente o inactivo");

        return Exito(usuario.Id, usuario.Email, usuario.Nombre, usuario.Rol);
    }

    private AuthenticateResult Exito(int id, string email, string nombre, string rol)
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, id.ToString()),
            new Claim(ClaimTypes.Name, email),
            new Claim(ClaimTypes.GivenName, nombre),
            new Claim(ClaimTypes.Role, rol)
        };

        var identity = new ClaimsIdentity(claims, Scheme.Name);
        var principal = new ClaimsPrincipal(identity);

        return AuthenticateResult.Success(new AuthenticationTicket(principal, Scheme.Name));
    }
}
