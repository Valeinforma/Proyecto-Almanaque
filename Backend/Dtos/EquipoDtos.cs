using System.ComponentModel.DataAnnotations;

namespace Backend.Dtos;

public record EquipoCreateDto
{
    [Required(ErrorMessage = "El cliente es obligatorio")]
    [Range(1, int.MaxValue, ErrorMessage = "Seleccioná el cliente")]
    public int ClienteId { get; init; }

    [MaxLength(100, ErrorMessage = "El tipo no puede superar los 100 caracteres")]
    public string? Tipo { get; init; }

    [MaxLength(100, ErrorMessage = "La marca no puede superar los 100 caracteres")]
    public string? Marca { get; init; }

    [MaxLength(100, ErrorMessage = "El modelo no puede superar los 100 caracteres")]
    public string? Modelo { get; init; }

    [MaxLength(100, ErrorMessage = "El número de serie no puede superar los 100 caracteres")]
    public string? NumeroSerie { get; init; }

    [MaxLength(1000, ErrorMessage = "La descripción no puede superar los 1.000 caracteres")]
    public string? Descripcion { get; init; }
}

public record EquipoUpdateDto
{
    [Required(ErrorMessage = "El cliente es obligatorio")]
    [Range(1, int.MaxValue, ErrorMessage = "Seleccioná el cliente")]
    public int ClienteId { get; init; }

    [MaxLength(100, ErrorMessage = "El tipo no puede superar los 100 caracteres")]
    public string? Tipo { get; init; }

    [MaxLength(100, ErrorMessage = "La marca no puede superar los 100 caracteres")]
    public string? Marca { get; init; }

    [MaxLength(100, ErrorMessage = "El modelo no puede superar los 100 caracteres")]
    public string? Modelo { get; init; }

    [MaxLength(100, ErrorMessage = "El número de serie no puede superar los 100 caracteres")]
    public string? NumeroSerie { get; init; }

    [MaxLength(1000, ErrorMessage = "La descripción no puede superar los 1.000 caracteres")]
    public string? Descripcion { get; init; }
}

public record EquipoResponseDto(
    int Id,
    int ClienteId,
    string? Tipo,
    string? Marca,
    string? Modelo,
    string? NumeroSerie,
    string? Descripcion,
    string ClienteNombre,
    string? OrdenEstado);
