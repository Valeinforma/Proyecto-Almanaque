using Backend.Dtos;
using Backend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    AuthService authService,
    FirebaseAuthService firebase,
    TokenService tokens,
    LimiteIntentos intentos) : ControllerBase
{
    private UsuarioInfoDto ConToken(UsuarioInfoDto usuario)
        => usuario with { Token = tokens.Crear(usuario.Id) };

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto request)
    {
        // Fuerza bruta: tras varios fallos seguidos el email se bloquea un rato.
        // La respuesta es la misma exista o no la cuenta.
        if (intentos.Bloqueado(request.Email, out var minutos))
            return StatusCode(
                StatusCodes.Status429TooManyRequests,
                new { mensaje = $"Demasiados intentos fallidos. Probá de nuevo en {minutos} min." });

        var usuario = await authService.LoginAsync(request);

        if (usuario is null)
        {
            intentos.RegistrarFallo(request.Email);
            return Unauthorized(new { mensaje = "Credenciales incorrectas" });
        }

        intentos.Limpiar(request.Email);
        return Ok(ConToken(usuario));
    }

    // Registro público (pantalla /registro): crea un usuario Recepcion
    // INACTIVO y no entrega token. Entra recién cuando un Admin lo activa.
    [HttpPost("registro")]
    [AllowAnonymous]
    public async Task<IActionResult> Registro([FromBody] RegistroRequestDto request)
    {
        if (!await authService.RegistroAsync(request))
            return Conflict(new { mensaje = "Ya existe un usuario con ese email" });

        return Accepted(new
        {
            mensaje = "Cuenta creada. Un administrador tiene que activarla antes de que puedas ingresar."
        });
    }

    // Login / registro con Google (Firebase).
    // El frontend manda el ID token; acá se verifica contra Google y
    // el rol SIEMPRE sale de la base (nunca del cliente).
    [HttpPost("google")]
    [AllowAnonymous]
    public async Task<IActionResult> Google([FromBody] GoogleLoginRequestDto request)
    {
        var cuenta = await firebase.VerificarIdTokenAsync(request.IdToken);

        if (cuenta is null)
            return Unauthorized(new { mensaje = "No se pudo validar la cuenta de Google" });

        var usuario = await authService.LoginConGoogleAsync(cuenta);

        if (usuario is null)
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new { mensaje = "Tu cuenta está pendiente de activación o fue desactivada. Pedile a un administrador que la habilite." });

        return Ok(ConToken(usuario));
    }

    // Cada usuario cambia SU contraseña (Admin, Tecnico y Recepcion).
    [HttpPut("password")]
    [Authorize]
    public async Task<IActionResult> CambiarPassword([FromBody] CambiarPasswordDto request)
    {
        var idClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(idClaim, out var usuarioId))
            return Unauthorized();

        if (!await authService.CambiarPasswordAsync(usuarioId, request.PasswordActual, request.PasswordNueva))
            return BadRequest(new { mensaje = "La contraseña actual no es correcta" });

        return Ok(new { mensaje = "Contraseña actualizada" });
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me()
    {
        var idClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(idClaim, out var usuarioId))
            return Unauthorized();

        var usuario = await authService.GetUsuarioAsync(usuarioId);

        if (usuario is null || !usuario.Activo)
            return Unauthorized();

        return Ok(new UsuarioInfoDto(usuario.Id, usuario.Nombre, usuario.Email, usuario.Rol));
    }
}
