using System.ComponentModel.DataAnnotations;

namespace Backend.Dtos;

public record ConfiguracionTallerDto
{
    [Required(ErrorMessage = "El nombre del taller es obligatorio")]
    [MaxLength(100, ErrorMessage = "El nombre no puede superar los 100 caracteres")]
    public string Nombre { get; init; } = "";

    [MaxLength(30, ErrorMessage = "El teléfono no puede superar los 30 caracteres")]
    public string? Telefono { get; init; }

    [MaxLength(150, ErrorMessage = "El email no puede superar los 150 caracteres")]
    public string? Email { get; init; }

    [MaxLength(255, ErrorMessage = "La dirección no puede superar los 255 caracteres")]
    public string? Direccion { get; init; }
}
