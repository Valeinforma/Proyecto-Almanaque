using System.ComponentModel.DataAnnotations;
using Backend.Services;

namespace Backend.Dtos;

public record ServicioCreateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(150, ErrorMessage = "El nombre no puede superar los 150 caracteres")]
    public string Nombre { get; init; } = "";

    [MaxLength(1000, ErrorMessage = "La descripción no puede superar los 1.000 caracteres")]
    public string? Descripcion { get; init; }

    [Range(0.01d, 99999999d,
        ErrorMessage = "El precio debe ser mayor a 0 y menor a 100.000.000")]
    public decimal Precio { get; init; }

    public bool Activo { get; init; } = true;

    // URL devuelta por POST /api/archivo/imagen (null = sin foto).
    [MaxLength(500, ErrorMessage = "La dirección de la imagen no puede superar los 500 caracteres")]
    public string? ImagenUrl { get; init; }
}

public record ServicioUpdateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(150, ErrorMessage = "El nombre no puede superar los 150 caracteres")]
    public string Nombre { get; init; } = "";

    [MaxLength(1000, ErrorMessage = "La descripción no puede superar los 1.000 caracteres")]
    public string? Descripcion { get; init; }

    [Range(0.01d, 99999999d,
        ErrorMessage = "El precio debe ser mayor a 0 y menor a 100.000.000")]
    public decimal Precio { get; init; }

    public bool Activo { get; init; } = true;

    [MaxLength(500, ErrorMessage = "La dirección de la imagen no puede superar los 500 caracteres")]
    public string? ImagenUrl { get; init; }
}

public record RepuestoCreateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(150, ErrorMessage = "El nombre no puede superar los 150 caracteres")]
    public string Nombre { get; init; } = "";

    [MaxLength(1000, ErrorMessage = "La descripción no puede superar los 1.000 caracteres")]
    public string? Descripcion { get; init; }

    [MaxLength(100, ErrorMessage = "La marca no puede superar los 100 caracteres")]
    public string? Marca { get; init; }

    [Range(0.01d, 99999999d,
        ErrorMessage = "El precio debe ser mayor a 0 y menor a 100.000.000")]
    public decimal Precio { get; init; }

    [Range(0, Limites.StockMaximo, ErrorMessage = "El stock debe estar entre 0 y 1.000.000")]
    public int Stock { get; init; }

    public bool Activo { get; init; } = true;

    // URL devuelta por POST /api/archivo/imagen (null = sin foto).
    [MaxLength(500, ErrorMessage = "La dirección de la imagen no puede superar los 500 caracteres")]
    public string? ImagenUrl { get; init; }
}

public record RepuestoUpdateDto
{
    [Required(ErrorMessage = "El nombre es obligatorio")]
    [MaxLength(150, ErrorMessage = "El nombre no puede superar los 150 caracteres")]
    public string Nombre { get; init; } = "";

    [MaxLength(1000, ErrorMessage = "La descripción no puede superar los 1.000 caracteres")]
    public string? Descripcion { get; init; }

    [MaxLength(100, ErrorMessage = "La marca no puede superar los 100 caracteres")]
    public string? Marca { get; init; }

    [Range(0.01d, 99999999d,
        ErrorMessage = "El precio debe ser mayor a 0 y menor a 100.000.000")]
    public decimal Precio { get; init; }

    [Range(0, Limites.StockMaximo, ErrorMessage = "El stock debe estar entre 0 y 1.000.000")]
    public int Stock { get; init; }

    public bool Activo { get; init; } = true;

    [MaxLength(500, ErrorMessage = "La dirección de la imagen no puede superar los 500 caracteres")]
    public string? ImagenUrl { get; init; }
}
