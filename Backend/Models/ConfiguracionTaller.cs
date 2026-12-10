using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

// Datos del taller que se imprimen en facturas y remitos.
// Hay una sola fila (Id = 1).
[Table("configuracion_taller")]
public class ConfiguracionTaller
{
    public const int IdUnico = 1;

    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; } = IdUnico;

    [Required]
    [MaxLength(100)]
    [Column("nombre")]
    public string Nombre { get; set; } = "";

    [MaxLength(30)]
    [Column("telefono")]
    public string? Telefono { get; set; }

    [MaxLength(150)]
    [Column("email")]
    public string? Email { get; set; }

    [MaxLength(255)]
    [Column("direccion")]
    public string? Direccion { get; set; }
}
