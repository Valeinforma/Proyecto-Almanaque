using System.ComponentModel.DataAnnotations;
using Backend.Models;

namespace Backend.Dtos;

public record CajaAbrirDto
{
    [Range(0, 999_999_999)]
    public decimal SaldoInicial { get; init; }

    [MaxLength(500)]
    public string? Observaciones { get; init; }
}

public record CajaCerrarDto
{
    // Efectivo contado físicamente en el arqueo.
    [Range(0, 999_999_999)]
    public decimal MontoContado { get; init; }

    [MaxLength(500)]
    public string? Observaciones { get; init; }
}

public record MovimientoCajaCreateDto
{
    [Required]
    public TipoMovimientoCaja Tipo { get; init; }

    public MetodoPago MetodoPago { get; init; } = MetodoPago.Efectivo;

    [Range(0.01, 999_999_999)]
    public decimal Monto { get; init; }

    [Required]
    [MaxLength(300)]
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
    List<TotalMetodoPagoDto> TotalesPorMetodo,
    List<MovimientoCajaResponseDto> Movimientos);
