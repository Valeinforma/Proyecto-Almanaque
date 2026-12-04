using System.ComponentModel.DataAnnotations;
using Backend.Models;

namespace Backend.Dtos;

public record UsuarioCreateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(100, ErrorMessage = "El nombre no puede superar los 100 caracteres")]
    public string Nombre { get; init; } = "";

    [Required(ErrorMessage = "El email es obligatorio")]
    [EmailAddress(ErrorMessage = "El email no es válido")]
    [MaxLength(150, ErrorMessage = "El email no puede superar los 150 caracteres")]
    public string Email { get; init; } = "";

    [Required(ErrorMessage = "La contraseña es obligatoria")]
    [MinLength(6, ErrorMessage = "La contraseña debe tener al menos 6 caracteres")]
    [MaxLength(100, ErrorMessage = "La contraseña no puede superar los 100 caracteres")]
    public string Password { get; init; } = "";

    [Required(ErrorMessage = "El rol es obligatorio")]
    public string Rol { get; init; } = Roles.Tecnico;

    public bool Activo { get; init; } = true;
}

public record UsuarioUpdateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(100, ErrorMessage = "El nombre no puede superar los 100 caracteres")]
    public string Nombre { get; init; } = "";

    [Required(ErrorMessage = "El email es obligatorio")]
    [EmailAddress(ErrorMessage = "El email no es válido")]
    [MaxLength(150, ErrorMessage = "El email no puede superar los 150 caracteres")]
    public string Email { get; init; } = "";

    [MinLength(6, ErrorMessage = "La contraseña debe tener al menos 6 caracteres")]
    [MaxLength(100, ErrorMessage = "La contraseña no puede superar los 100 caracteres")]
    public string? Password { get; init; }

    [Required(ErrorMessage = "El rol es obligatorio")]
    public string Rol { get; init; } = Roles.Tecnico;

    public bool Activo { get; init; } = true;
}

public record UsuarioResponseDto(
    int Id,
    string Nombre,
    string Email,
    string Rol,
    bool Activo);
