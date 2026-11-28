using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

// Turno de caja: se abre con un saldo inicial en efectivo, recibe
// los movimientos (cobros de facturas, ingresos/egresos manuales) y
// se cierra con el arqueo (monto contado vs. efectivo esperado).
// Solo puede haber UNA caja abierta a la vez (índice único filtrado).
[Table("cajas")]
public class Caja
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Required]
    [MaxLength(20)]
    [Column("estado")]
    public EstadoCaja Estado { get; set; } = EstadoCaja.Abierta;

    [Column("fecha_apertura")]
    public DateTime FechaApertura { get; set; } = DateTime.UtcNow;

    [Column("fecha_cierre")]
    public DateTime? FechaCierre { get; set; }

    [Column("saldo_inicial")]
    public decimal SaldoInicial { get; set; }

    // Snapshot al cerrar: efectivo que debería haber según los movimientos.
    [Column("efectivo_esperado")]
    public decimal? EfectivoEsperado { get; set; }

    // Efectivo contado físicamente al cerrar.
    [Column("monto_contado")]
    public decimal? MontoContado { get; set; }

    [Column("usuario_apertura_id")]
    public int UsuarioAperturaId { get; set; }

    [Column("usuario_cierre_id")]
    public int? UsuarioCierreId { get; set; }

    [MaxLength(500)]
    [Column("observaciones")]
    public string? Observaciones { get; set; }

    [MaxLength(500)]
    [Column("observaciones_cierre")]
    public string? ObservacionesCierre { get; set; }

    [ForeignKey(nameof(UsuarioAperturaId))]
    public Usuario UsuarioApertura { get; set; } = null!;

    [ForeignKey(nameof(UsuarioCierreId))]
    public Usuario? UsuarioCierre { get; set; }

    public List<MovimientoCaja> Movimientos { get; set; } = [];
}
