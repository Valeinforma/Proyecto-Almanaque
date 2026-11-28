using System.ComponentModel.DataAnnotations;
using Backend.Models;

namespace Backend.Dtos;

public record FacturaPagoInput(MetodoPago MetodoPago, decimal Monto);

public record FacturaCreateDto
{
    [Required]
    [Range(1, int.MaxValue)]
    public int OrdenId { get; init; }

    public TipoFactura Tipo { get; init; } = TipoFactura.C;

    [Range(0, 999_999_999)]
    public decimal Descuento { get; init; }

    // DNI / CUIT del cliente (opcional, el cliente no lo tiene cargado).
    [MaxLength(30)]
    public string? ClienteDocumento { get; init; }

    [MaxLength(1000)]
    public string? Observaciones { get; init; }

    // La suma de los pagos tiene que dar el total de la factura.
    [Required]
    [MinLength(1)]
    public List<FacturaPagoInput> Pagos { get; init; } = [];
}

public record FacturaAnularDto
{
    [Required]
    [MaxLength(500)]
    public string Motivo { get; init; } = "";
}

public record FacturaItemResponseDto(
    int Id,
    string Tipo,
    string Descripcion,
    int Cantidad,
    decimal PrecioUnitario,
    decimal Subtotal);

public record FacturaPagoResponseDto(int Id, string MetodoPago, decimal Monto);

public record FacturaResponseDto(
    int Id,
    string Numero,
    string Tipo,
    string Estado,
    int OrdenId,
    string OrdenNumero,
    int ClienteId,
    string ClienteNombre,
    string? ClienteDocumento,
    string? ClienteDireccion,
    string? ClienteTelefono,
    string? ClienteEmail,
    string? Equipo,
    int UsuarioId,
    string UsuarioNombre,
    int CajaId,
    DateTime Fecha,
    decimal Subtotal,
    decimal Descuento,
    decimal Total,
    string? Observaciones,
    DateTime? FechaAnulacion,
    string? MotivoAnulacion,
    List<FacturaItemResponseDto> Items,
    List<FacturaPagoResponseDto> Pagos);

// Orden con presupuesto lista para facturar (sin factura vigente).
public record OrdenFacturableDto(
    int Id,
    string NumeroOrden,
    string ClienteNombre,
    string? Equipo,
    string Estado,
    DateTime FechaIngreso,
    decimal Costo,
    int CantidadItems);
