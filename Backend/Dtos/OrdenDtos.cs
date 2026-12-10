using System.ComponentModel.DataAnnotations;
using Backend.Models;
using Backend.Services;

namespace Backend.Dtos;

public record DetalleServicioInput(
    int ServicioId,
    [Range(1, Limites.StockMaximo, ErrorMessage = "La cantidad debe ser mayor a 0")] int Cantidad);

public record DetalleRepuestoInput(
    int RepuestoId,
    [Range(1, Limites.StockMaximo, ErrorMessage = "La cantidad debe ser mayor a 0")] int Cantidad);

public record OrdenCreateDto
{
    [Required(ErrorMessage = "El equipo es obligatorio")]
    [Range(1, int.MaxValue, ErrorMessage = "Seleccioná el equipo")]
    public int EquipoId { get; init; }

    [Required(ErrorMessage = "El responsable es obligatorio")]
    [Range(1, int.MaxValue, ErrorMessage = "Seleccioná el responsable")]
    public int UsuarioId { get; init; }

    [MaxLength(1000, ErrorMessage = "ProblemaReportado no puede superar los 1.000 caracteres")]
    public string? ProblemaReportado { get; init; }

    public DateTime? FechaEstimada { get; init; }

    [MaxLength(Limites.ObservacionesOrden, ErrorMessage = "Las observaciones no pueden superar los 10.000 caracteres")]
    public string? Observaciones { get; init; }

    public List<DetalleServicioInput>? DetallesServicios { get; init; }

    public List<DetalleRepuestoInput>? DetallesRepuestos { get; init; }
}

public record OrdenUpdateDto
{
    [MaxLength(1000, ErrorMessage = "ProblemaReportado no puede superar los 1.000 caracteres")]
    public string? ProblemaReportado { get; init; }

    public DateTime? FechaEstimada { get; init; }

    [MaxLength(Limites.ObservacionesOrden, ErrorMessage = "Las observaciones no pueden superar los 10.000 caracteres")]
    public string? Observaciones { get; init; }

    [Range(0d, 99999999d,
        ErrorMessage = "El costo debe estar entre 0 y 99.999.999")]
    public decimal? Costo { get; init; }

    public List<DetalleServicioInput>? DetallesServicios { get; init; }

    public List<DetalleRepuestoInput>? DetallesRepuestos { get; init; }
}

public record OrdenEstadoDto
{
    [Required(ErrorMessage = "El estado es obligatorio")]
    public EstadoOrden Estado { get; init; }

    [MaxLength(2000, ErrorMessage = "Diagnostico no puede superar los 2.000 caracteres")]
    public string? Diagnostico { get; init; }

    [MaxLength(2000, ErrorMessage = "Solucion no puede superar los 2.000 caracteres")]
    public string? Solucion { get; init; }

    [MaxLength(Limites.ObservacionesOrden, ErrorMessage = "Las observaciones no pueden superar los 10.000 caracteres")]
    public string? Observaciones { get; init; }
}

public record OrdenDetalleResponseDto(
    int Id,
    int ServicioId,
    string ServicioNombre,
    int Cantidad,
    decimal Precio,
    decimal Subtotal);

public record OrdenRepuestoDetalleResponseDto(
    int Id,
    int RepuestoId,
    string RepuestoNombre,
    int Cantidad,
    decimal Precio,
    decimal Subtotal);

public record OrdenResponseDto(
    int Id,
    string NumeroOrden,
    int EquipoId,
    string? EquipoTipo,
    string? EquipoMarca,
    string? EquipoModelo,
    string? EquipoImei,
    int ClienteId,
    string ClienteNombre,
    int UsuarioId,
    string UsuarioNombre,
    DateTime FechaIngreso,
    DateTime? FechaEstimada,
    string? ProblemaReportado,
    string? Diagnostico,
    string? Solucion,
    string Estado,
    decimal Costo,
    string? Observaciones,
    DateTime? FechaEntrega,
    List<OrdenDetalleResponseDto> DetallesServicios,
    List<OrdenRepuestoDetalleResponseDto> DetallesRepuestos,
    int? FacturaId,
    string? FacturaNumero);

// Técnico asignable como responsable de una orden.
public record TecnicoDto(int Id, string Nombre, string Email);
