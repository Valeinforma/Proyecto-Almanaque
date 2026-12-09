using System.ComponentModel.DataAnnotations;

namespace Backend.Dtos;

public record RemitoCreateDto
{
    [Required(ErrorMessage = "La orden es obligatoria")]
    [Range(1, int.MaxValue, ErrorMessage = "Seleccioná la orden")]
    public int OrdenId { get; init; }

    [MaxLength(30, ErrorMessage = "El DNI / CUIT no puede superar los 30 caracteres")]
    public string? ClienteDocumento { get; init; }

    [MaxLength(1000, ErrorMessage = "Las observaciones no pueden superar los 1.000 caracteres")]
    public string? Observaciones { get; init; }
}

public record RemitoAnularDto
{
    [Required(ErrorMessage = "El motivo es obligatorio")]
    [MaxLength(500, ErrorMessage = "El motivo no puede superar los 500 caracteres")]
    public string Motivo { get; init; } = "";
}

public record RemitoItemResponseDto(
    int Id,
    string Tipo,
    string Descripcion,
    int Cantidad,
    decimal PrecioUnitario,
    decimal Subtotal);

public record RemitoResponseDto(
    int Id,
    string Numero,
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
    string? EquipoImei,
    int UsuarioId,
    string UsuarioNombre,
    DateTime Fecha,
    decimal Total,
    string? Observaciones,
    DateTime? FechaAnulacion,
    string? MotivoAnulacion,
    List<RemitoItemResponseDto> Items);

// Orden a la que todavía se le puede emitir un remito.
public record OrdenRemitibleDto(
    int Id,
    string NumeroOrden,
    string Cliente,
    string Equipo,
    string Estado,
    DateTime FechaIngreso,
    decimal Costo,
    int Lineas);
