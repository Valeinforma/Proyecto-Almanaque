using System.ComponentModel.DataAnnotations;
using Backend.Models;

namespace Backend.Dtos;

public record FacturaPagoInput(
    // Anulable a propósito: si falta, no debe asumirse Efectivo.
    [Required(ErrorMessage = "Elegí el medio de pago de cada cobro")] MetodoPago? MetodoPago,
    [Range(0d, 999999999d, ErrorMessage = "Cada pago debe estar entre 0 y 999.999.999")] decimal Monto);

public record FacturaCreateDto
{
    [Required(ErrorMessage = "La orden es obligatoria")]
    [Range(1, int.MaxValue, ErrorMessage = "Seleccioná la orden")]
    public int OrdenId { get; init; }

    public TipoFactura Tipo { get; init; } = TipoFactura.C;

    [Range(0d, 999999999d,
        ErrorMessage = "El descuento debe estar entre 0 y 999.999.999")]
    public decimal Descuento { get; init; }

    // DNI / CUIT del cliente (opcional, el cliente no lo tiene cargado).
    [MaxLength(30, ErrorMessage = "El DNI / CUIT no puede superar los 30 caracteres")]
    public string? ClienteDocumento { get; init; }

    [MaxLength(1000, ErrorMessage = "Las observaciones no pueden superar los 1.000 caracteres")]
    public string? Observaciones { get; init; }

    // La suma de los pagos tiene que dar el total de la factura.
    [Required(ErrorMessage = "Los pagos son obligatorios")]
    [MinLength(1, ErrorMessage = "Cargá al menos un medio de pago")]
    public List<FacturaPagoInput> Pagos { get; init; } = [];
}

public record FacturaAnularDto
{
    [Required(ErrorMessage = "El motivo es obligatorio")]
    [MaxLength(500, ErrorMessage = "El motivo no puede superar los 500 caracteres")]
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
