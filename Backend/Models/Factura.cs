using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

// Factura emitida sobre el presupuesto de una orden de servicio.
// Los ítems y los datos del cliente se copian (snapshot) al emitir:
// si después cambia un precio o el cliente, la factura no cambia.
// Una orden solo puede tener UNA factura Emitida (índice filtrado);
// anulada, se puede volver a facturar.
[Table("facturas")]
public class Factura
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Required]
    [MaxLength(20)]
    [Column("numero")]
    public string Numero { get; set; } = "";

    [Required]
    [MaxLength(5)]
    [Column("tipo")]
    public TipoFactura Tipo { get; set; } = TipoFactura.C;

    [Required]
    [MaxLength(20)]
    [Column("estado")]
    public EstadoFactura Estado { get; set; } = EstadoFactura.Emitida;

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

    [Column("caja_id")]
    public int CajaId { get; set; }

    [Column("fecha")]
    public DateTime Fecha { get; set; } = DateTime.UtcNow;

    [Column("subtotal")]
    public decimal Subtotal { get; set; }

    [Column("descuento")]
    public decimal Descuento { get; set; }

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

    [ForeignKey(nameof(CajaId))]
    public Caja Caja { get; set; } = null!;

    public List<FacturaItem> Items { get; set; } = [];

    public List<FacturaPago> Pagos { get; set; } = [];
}

[Table("factura_items")]
public class FacturaItem
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("factura_id")]
    public int FacturaId { get; set; }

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

    [ForeignKey(nameof(FacturaId))]
    public Factura Factura { get; set; } = null!;
}

[Table("factura_pagos")]
public class FacturaPago
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Column("factura_id")]
    public int FacturaId { get; set; }

    [Required]
    [MaxLength(30)]
    [Column("metodo_pago")]
    public MetodoPago MetodoPago { get; set; }

    [Column("monto")]
    public decimal Monto { get; set; }

    [ForeignKey(nameof(FacturaId))]
    public Factura Factura { get; set; } = null!;
}
