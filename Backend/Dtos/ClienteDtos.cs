using System.ComponentModel.DataAnnotations;

namespace Backend.Dtos;

public record ClienteCreateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(100, ErrorMessage = "El nombre no puede superar los 100 caracteres")]
    public string Nombre { get; init; } = "";

    [Required(ErrorMessage = "El apellido es obligatorio")]
    [MaxLength(100, ErrorMessage = "El apellido no puede superar los 100 caracteres")]
    public string Apellido { get; init; } = "";

    [MaxLength(30, ErrorMessage = "El teléfono no puede superar los 30 caracteres")]
    public string? Telefono { get; init; }

    [EmailAddress(ErrorMessage = "El email no es válido")]
    [MaxLength(150, ErrorMessage = "El email no puede superar los 150 caracteres")]
    public string? Email { get; init; }

    [MaxLength(255, ErrorMessage = "La dirección no puede superar los 255 caracteres")]
    public string? Direccion { get; init; }
}

public record ClienteUpdateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(100, ErrorMessage = "El nombre no puede superar los 100 caracteres")]
    public string Nombre { get; init; } = "";

    [Required(ErrorMessage = "El apellido es obligatorio")]
    [MaxLength(100, ErrorMessage = "El apellido no puede superar los 100 caracteres")]
    public string Apellido { get; init; } = "";

    [MaxLength(30, ErrorMessage = "El teléfono no puede superar los 30 caracteres")]
    public string? Telefono { get; init; }

    [EmailAddress(ErrorMessage = "El email no es válido")]
    [MaxLength(150, ErrorMessage = "El email no puede superar los 150 caracteres")]
    public string? Email { get; init; }

    [MaxLength(255, ErrorMessage = "La dirección no puede superar los 255 caracteres")]
    public string? Direccion { get; init; }
}

public record ClienteResponseDto(
    int Id,
    string Nombre,
    string Apellido,
    string? Telefono,
    string? Email,
    string? Direccion,
    DateTime FechaAlta,
    int TotalEquipos);
