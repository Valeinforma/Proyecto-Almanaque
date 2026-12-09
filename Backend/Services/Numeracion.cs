using Backend.Data;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

// Los números ORD-/FAC- salen de "máximo + 1": dos altas simultáneas
// calcularían el mismo. Este lock de PostgreSQL las pone en fila; se
// libera solo al terminar la transacción que lo tomó.
public static class Numeracion
{
    public const long Ordenes = 7001;
    public const long Facturas = 7002;
    public const long Remitos = 7003;

    public static Task BloquearAsync(AppDbContext db, long clave)
        => db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock({clave})");
}
