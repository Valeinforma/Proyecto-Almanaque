using System.ComponentModel.DataAnnotations;
using Backend.Models;

namespace Backend.Dtos;

public record CajaAbrirDto
{
    [Range(0d, 999999999d,
        ErrorMessage = "El saldo inicial debe estar entre 0 y 999.999.999")]
    public decimal SaldoInicial { get; init; }

    [MaxLength(500, ErrorMessage = "Las observaciones no pueden superar los 500 caracteres")]
    public string? Observaciones { get; init; }
}

public record CajaCerrarDto
{
    // Efectivo contado físicamente en el arqueo.
    // Obligatorio: si faltara se cerraría la caja con $0 contado.
    [Required(ErrorMessage = "Ingresá el efectivo contado")]
    [Range(0d, 999999999d,
        ErrorMessage = "El efectivo contado debe estar entre 0 y 999.999.999")]
    public decimal? MontoContado { get; init; }

    [MaxLength(500, ErrorMessage = "Las observaciones no pueden superar los 500 caracteres")]
    public string? Observaciones { get; init; }
}

public record MovimientoCajaCreateDto
{
    [Required(ErrorMessage = "El tipo es obligatorio")]
    public TipoMovimientoCaja? Tipo { get; init; }

    [Required(ErrorMessage = "El medio de pago es obligatorio")]
    public MetodoPago? MetodoPago { get; init; }

    [Range(0.01d, 999999999d,
        ErrorMessage = "El monto debe estar entre 0,01 y 999.999.999")]
    public decimal Monto { get; init; }

    [Required(ErrorMessage = "La descripción es obligatoria")]
    [MaxLength(300, ErrorMessage = "La descripción no puede superar los 300 caracteres")]
    public string Descripcion { get; init; } = "";
}

public record MovimientoCajaResponseDto(
    int Id,
    DateTime Fecha,
    string Tipo,
    string MetodoPago,
    decimal Monto,
    string Descripcion,
    string UsuarioNombre,
    int? FacturaId,
    string? FacturaNumero);

public record TotalMetodoPagoDto(string MetodoPago, decimal Ingresos, decimal Egresos, decimal Neto);

public record CajaResumenDto(
    int Id,
    string Estado,
    DateTime FechaApertura,
    DateTime? FechaCierre,
    string UsuarioApertura,
    string? UsuarioCierre,
    decimal SaldoInicial,
    decimal TotalIngresos,
    decimal TotalEgresos,
    decimal EfectivoEsperado,
    decimal? MontoContado,
    decimal? Diferencia,
    int CantidadMovimientos);

public record CajaDetalleDto(
    CajaResumenDto Resumen,
    string? Observaciones,
    string? ObservacionesCierre,
    List<TotalMetodoPagoDto> TotalesPorMetodo);

