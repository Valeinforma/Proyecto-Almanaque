using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Backend.Models;

[Table("servicios")]
public class Servicio
{
    [Key]
    [Column("id")]
    public int Id { get; set; }

    [Required]
    [MaxLength(150)]
    [Column("nombre")]
    public string Nombre { get; set; } = "";

    [MaxLength(1000)]
    [Column("descripcion")]
    public string? Descripcion { get; set; }

    [Column("precio")]
    public decimal Precio { get; set; }

    [Column("activo")]
    public bool Activo { get; set; } = true;

    // URL pública de la foto en Supabase Storage (bucket del
    // proyecto, carpeta imagenes/). Null = sin foto.
    [MaxLength(500)]
    [Column("imagen_url")]
    public string? ImagenUrl { get; set; }
}
