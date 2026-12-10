using System.ComponentModel.DataAnnotations;

namespace Backend.Dtos;

public record LoginRequestDto
{
    [Required(ErrorMessage = "El email es obligatorio")]
    [EmailAddress(ErrorMessage = "El email no es válido")]
    public string Email { get; init; } = "";

    [Required(ErrorMessage = "La contraseña es obligatoria")]
    public string Password { get; init; } = "";
}

// Alta de usuario desde la pantalla de registro público (sin sesión).
// El rol NO se envía desde el cliente: el backend lo fija en
// Roles.Recepcion para que nadie se auto-asigne Admin/Tecnico.
public record RegistroRequestDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [StringLength(100, MinimumLength = 2,
        ErrorMessage = "El nombre debe tener entre 2 y 100 caracteres")]
    public string Nombre { get; init; } = "";

    [Required(ErrorMessage = "El email es obligatorio")]
    [RegularExpression(@"^\s*[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}\s*$", ErrorMessage = "El email no es válido")]
    [MaxLength(150, ErrorMessage = "El email no puede superar los 150 caracteres")]
    public string Email { get; init; } = "";

    [Required(ErrorMessage = "La contraseña es obligatoria")]
    [StringLength(100, MinimumLength = 6,
        ErrorMessage = "La contraseña debe tener entre 6 y 100 caracteres")]
    public string Password { get; init; } = "";
}

// Cambio de la contraseña propia (cualquier rol, con sesión): pide la actual.
public record CambiarPasswordDto
{
    [Required(ErrorMessage = "La contraseña actual es obligatoria")]
    [MaxLength(100, ErrorMessage = "La contraseña actual no puede superar los 100 caracteres")]
    public string PasswordActual { get; init; } = "";

    [Required(ErrorMessage = "La contraseña nueva es obligatoria")]
    [StringLength(100, MinimumLength = 6,
        ErrorMessage = "La contraseña nueva debe tener entre 6 y 100 caracteres")]
    public string PasswordNueva { get; init; } = "";
}

// Login con Google vía Firebase (pantallas /login y /registro).
// El frontend manda el ID token que emite Firebase; el backend lo
// verifica contra Google y NUNCA confía en un email enviado a mano.
public record GoogleLoginRequestDto
{
    [Required(ErrorMessage = "El token de Google es obligatorio")]
    public string IdToken { get; init; } = "";
}

// Token solo viene en login / registro / google: es la credencial que el
// cliente manda después en "Authorization: Bearer <token>".
public record UsuarioInfoDto(int Id, string Nombre, string Email, string Rol, string? Token = null);
