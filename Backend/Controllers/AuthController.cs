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
    TokenService tokens) : ControllerBase
{
    private UsuarioInfoDto ConToken(UsuarioInfoDto usuario)
        => usuario with { Token = tokens.Crear(usuario.Id) };

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto request)
    {
        var usuario = await authService.LoginAsync(request);

        if (usuario is null)
            return Unauthorized(new { mensaje = "Credenciales incorrectas" });

        return Ok(ConToken(usuario));
    }

    // Registro público (pantalla /registro): crea un usuario con rol
    // Recepcion y responde con la MISMA forma que el login, así el
    // frontend puede guardar la sesión sin un paso extra.
    [HttpPost("registro")]
    [AllowAnonymous]
    public async Task<IActionResult> Registro([FromBody] RegistroRequestDto request)
    {
        var usuario = await authService.RegistroAsync(request);

        if (usuario is null)
            return Conflict(new { mensaje = "Ya existe un usuario con ese email" });

        return Ok(ConToken(usuario));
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
                new { mensaje = "Tu usuario está inactivo. Contactá al administrador." });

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
