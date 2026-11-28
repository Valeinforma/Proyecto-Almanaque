using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

// Ingreso o egreso de una caja. Los cobros de facturas (y sus
// anulaciones) se registran solos con FacturaId; el resto son
// movimientos manuales (ej. compra de insumos, retiro, cambio).
[Table("movimientos_caja")]
public class MovimientoCaja
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("caja_id")]
    public int CajaId { get; set; }

    [Required]
    [MaxLength(20)]
    [Column("tipo")]
    public TipoMovimientoCaja Tipo { get; set; }

    [Required]
    [MaxLength(30)]
    [Column("metodo_pago")]
    public MetodoPago MetodoPago { get; set; } = MetodoPago.Efectivo;

    [Column("monto")]
    public decimal Monto { get; set; }

    [Required]
    [MaxLength(300)]
    [Column("descripcion")]
    public string Descripcion { get; set; } = "";

    [Column("fecha")]
    public DateTime Fecha { get; set; } = DateTime.UtcNow;

    [Column("usuario_id")]
    public int UsuarioId { get; set; }

    [Column("factura_id")]
    public int? FacturaId { get; set; }

    [ForeignKey(nameof(CajaId))]
    public Caja Caja { get; set; } = null!;

    [ForeignKey(nameof(UsuarioId))]
    public Usuario Usuario { get; set; } = null!;

    [ForeignKey(nameof(FacturaId))]
    public Factura? Factura { get; set; }
}
