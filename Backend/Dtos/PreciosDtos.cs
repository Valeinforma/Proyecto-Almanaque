using System.ComponentModel.DataAnnotations;

namespace Backend.Dtos;

public enum ObjetivoAjuste
{
    Repuestos,
    Servicios,
    Ambos
}

public enum ModoAjuste
{
    Porcentaje,
    MontoFijo
}

public record AjustePreciosDto
{
    [Required(ErrorMessage = "Elegí qué ajustar")]
    public ObjetivoAjuste? Objetivo { get; init; }

    [Required(ErrorMessage = "Elegí el tipo de ajuste")]
    public ModoAjuste? Modo { get; init; }

    // Porcentaje (ej. 10 = +10 %, -5 = -5 %) o monto en pesos; puede ser negativo.
    [Range(-99999999d, 99999999d, ErrorMessage = "El valor está fuera de rango")]
    public decimal Valor { get; init; }

    // Solo repuestos de esa marca (los servicios no tienen marca).
    [MaxLength(100, ErrorMessage = "La marca no puede superar los 100 caracteres")]
    public string? Marca { get; init; }

    // Si viene, solo esos repuestos / servicios (por id).
    public List<int>? RepuestoIds { get; init; }
    public List<int>? ServicioIds { get; init; }

    public bool SoloActivos { get; init; } = true;

    // Redondea el precio nuevo al peso entero.
    public bool RedondearEntero { get; init; }
}

public record AjustePrecioFilaDto(
    string Tipo,
    int Id,
    string Nombre,
    string? Marca,
    decimal PrecioActual,
    decimal PrecioNuevo);

public record AjustePreciosVistaPreviaDto(
    List<AjustePrecioFilaDto> Filas,
    int Total,
    // Filas cuyo precio nuevo quedaría <= 0 o fuera de rango: bloquean el ajuste.
    int Invalidas);

public record AjustePreciosResultadoDto(int Actualizados, string Mensaje);
