using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

public enum EstadoRemito
{
    Emitido,
    Anulado
}

// Remito (comprobante de entrega) de una orden de servicio. NO es una
// factura: no tiene pagos y no toca la caja. Copia (snapshot) los datos
// del cliente y las líneas de la orden al emitir. Una orden solo puede
// tener UN remito Emitido (índice filtrado); anulado, se puede emitir otro.
[Table("remitos")]
public class Remito
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Required]
    [MaxLength(20)]
    [Column("numero")]
    public string Numero { get; set; } = "";

    [Required]
    [MaxLength(20)]
    [Column("estado")]
    public EstadoRemito Estado { get; set; } = EstadoRemito.Emitido;

    [Column("orden_id")]
    public int OrdenId { get; set; }

    [Column("cliente_id")]
    public int ClienteId { get; set; }

    [Required]
    [MaxLength(200)]
    [Column("cliente_nombre")]
    public string ClienteNombre { get; set; } = "";

    [MaxLength(30)]
    [Column("cliente_documento")]
    public string? ClienteDocumento { get; set; }

    [MaxLength(255)]
    [Column("cliente_direccion")]
    public string? ClienteDireccion { get; set; }

    [Column("usuario_id")]
    public int UsuarioId { get; set; }

    [Column("fecha")]
    public DateTime Fecha { get; set; } = DateTime.UtcNow;

    [Column("total")]
    public decimal Total { get; set; }

    [MaxLength(1000)]
    [Column("observaciones")]
    public string? Observaciones { get; set; }

    [Column("fecha_anulacion")]
    public DateTime? FechaAnulacion { get; set; }

    [MaxLength(500)]
    [Column("motivo_anulacion")]
    public string? MotivoAnulacion { get; set; }

    [ForeignKey(nameof(OrdenId))]
    public OrdenServicio Orden { get; set; } = null!;

    [ForeignKey(nameof(ClienteId))]
    public Cliente Cliente { get; set; } = null!;

    [ForeignKey(nameof(UsuarioId))]
    public Usuario Usuario { get; set; } = null!;

    public List<RemitoItem> Items { get; set; } = [];
}

[Table("remito_items")]
public class RemitoItem
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("remito_id")]
    public int RemitoId { get; set; }

    [Required]
    [MaxLength(20)]
    [Column("tipo")]
    public TipoItemFactura Tipo { get; set; }

    [Required]
    [MaxLength(200)]
    [Column("descripcion")]
    public string Descripcion { get; set; } = "";

    [Column("cantidad")]
    public int Cantidad { get; set; } = 1;

    [Column("precio_unitario")]
    public decimal PrecioUnitario { get; set; }

    [Column("subtotal")]
    public decimal Subtotal { get; set; }

    [ForeignKey(nameof(RemitoId))]
    public Remito Remito { get; set; } = null!;
}
