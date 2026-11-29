using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

// Reglas de imagen compartidas por Servicios y Repuestos.
//
// 1. Todo ítem ACTIVO puede aparecer en la tienda pública, así
//    que tiene que tener imagen.
// 2. La misma URL puede estar en varios ítems (el seed reutiliza
//    fotos): una imagen solo se borra del bucket cuando ya no la
//    usa NINGÚN servicio ni repuesto.
public static class ImagenesCatalogo
{
    public const string MensajeObligatoria =
        "La imagen es obligatoria para los ítems activos (se muestran en la tienda).";

    public static bool FaltaImagen(bool activo, string? imagenUrl) =>
        activo && string.IsNullOrWhiteSpace(imagenUrl);

    // Llamar DESPUÉS de SaveChanges, para que el ítem editado o
    // borrado ya no cuente como uso.
    public static async Task EliminarSiHuerfanaAsync(
        AppDbContext db,
        SupabaseStorageService storage,
        string? imagenUrl)
    {
        if (string.IsNullOrWhiteSpace(imagenUrl))
            return;

        var enUso =
            await db.Servicios.AnyAsync(s => s.ImagenUrl == imagenUrl) ||
            await db.Repuestos.AnyAsync(r => r.ImagenUrl == imagenUrl);

        if (!enUso)
            await storage.EliminarImagenAsync(imagenUrl);
    }
}
