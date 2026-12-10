using Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<Equipo> Equipos => Set<Equipo>();
    public DbSet<OrdenServicio> OrdenesServicio => Set<OrdenServicio>();
    public DbSet<Servicio> Servicios => Set<Servicio>();
    public DbSet<Repuesto> Repuestos => Set<Repuesto>();
    public DbSet<OrdenDetalle> OrdenDetalles => Set<OrdenDetalle>();
    public DbSet<OrdenRepuestoDetalle> OrdenRepuestoDetalles => Set<OrdenRepuestoDetalle>();
    public DbSet<Caja> Cajas => Set<Caja>();
    public DbSet<MovimientoCaja> MovimientosCaja => Set<MovimientoCaja>();
    public DbSet<Factura> Facturas => Set<Factura>();
    public DbSet<FacturaItem> FacturaItems => Set<FacturaItem>();
    public DbSet<FacturaPago> FacturaPagos => Set<FacturaPago>();
    public DbSet<Remito> Remitos => Set<Remito>();
    public DbSet<RemitoItem> RemitoItems => Set<RemitoItem>();
    public DbSet<ConfiguracionTaller> ConfiguracionTaller => Set<ConfiguracionTaller>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<OrdenServicio>(entity =>
        {
            entity.HasIndex(o => o.NumeroOrden).IsUnique();
            entity.Property(o => o.Estado).HasConversion<string>().HasMaxLength(30);
            entity.Property(o => o.Costo).HasPrecision(10, 2);

            entity.HasOne(o => o.Equipo)
                .WithMany()
                .HasForeignKey(o => o.EquipoId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(o => o.Usuario)
                .WithMany()
                .HasForeignKey(o => o.UsuarioId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(o => o.DetallesServicios)
                .WithOne(d => d.Orden)
                .HasForeignKey(d => d.OrdenId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(o => o.DetallesRepuestos)
                .WithOne(d => d.Orden)
                .HasForeignKey(d => d.OrdenId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Usuario>(entity =>
        {
            // El login, el registro y el login con Google buscan por
            // email. El índice único evita cuentas duplicadas si dos
            // pedidos llegan al mismo tiempo.
            entity.HasIndex(u => u.Email).IsUnique();
        });

        modelBuilder.Entity<Cliente>(entity =>
        {
            entity.Property(c => c.FechaAlta).HasDefaultValueSql("now()");
        });

        modelBuilder.Entity<Equipo>(entity =>
        {
            // Un IMEI identifica un solo equipo. Se puede dejar vacío.
            entity.HasIndex(e => e.Imei)
                .IsUnique()
                .HasFilter("imei IS NOT NULL")
                .HasDatabaseName("ix_equipos_imei");

            entity.HasOne(e => e.Cliente)
                .WithMany(c => c.Equipos)
                .HasForeignKey(e => e.ClienteId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Servicio>(entity =>
        {
            entity.Property(s => s.Precio).HasPrecision(10, 2);
        });

        modelBuilder.Entity<Repuesto>(entity =>
        {
            entity.Property(r => r.Precio).HasPrecision(10, 2);
        });

        modelBuilder.Entity<OrdenDetalle>(entity =>
        {
            entity.Property(d => d.Precio).HasPrecision(10, 2);
            entity.Property(d => d.Subtotal).HasPrecision(10, 2);

            entity.HasOne(d => d.Servicio)
                .WithMany()
                .HasForeignKey(d => d.ServicioId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<OrdenRepuestoDetalle>(entity =>
        {
            entity.Property(d => d.Precio).HasPrecision(10, 2);
            entity.Property(d => d.Subtotal).HasPrecision(10, 2);

            entity.HasOne(d => d.Repuesto)
                .WithMany()
                .HasForeignKey(d => d.RepuestoId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ---------- facturación y caja ----------

        modelBuilder.Entity<Caja>(entity =>
        {
            entity.Property(c => c.Estado).HasConversion<string>().HasMaxLength(20);
            entity.Property(c => c.SaldoInicial).HasPrecision(12, 2);
            entity.Property(c => c.EfectivoEsperado).HasPrecision(12, 2);
            entity.Property(c => c.MontoContado).HasPrecision(12, 2);

            // Una sola caja abierta a la vez.
            entity.HasIndex(c => c.Estado)
                .IsUnique()
                .HasFilter("estado = 'Abierta'")
                .HasDatabaseName("ix_cajas_una_abierta");

            entity.HasOne(c => c.UsuarioApertura)
                .WithMany()
                .HasForeignKey(c => c.UsuarioAperturaId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(c => c.UsuarioCierre)
                .WithMany()
                .HasForeignKey(c => c.UsuarioCierreId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(c => c.Movimientos)
                .WithOne(m => m.Caja)
                .HasForeignKey(m => m.CajaId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<MovimientoCaja>(entity =>
        {
            entity.Property(m => m.Tipo).HasConversion<string>().HasMaxLength(20);
            entity.Property(m => m.MetodoPago).HasConversion<string>().HasMaxLength(30);
            entity.Property(m => m.Monto).HasPrecision(12, 2);
            entity.HasIndex(m => m.CajaId);

            entity.HasOne(m => m.Usuario)
                .WithMany()
                .HasForeignKey(m => m.UsuarioId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(m => m.Factura)
                .WithMany()
                .HasForeignKey(m => m.FacturaId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Factura>(entity =>
        {
            entity.HasIndex(f => f.Numero).IsUnique();
            entity.Property(f => f.Tipo).HasConversion<string>().HasMaxLength(5);
            entity.Property(f => f.Estado).HasConversion<string>().HasMaxLength(20);
            entity.Property(f => f.Subtotal).HasPrecision(12, 2);
            entity.Property(f => f.Descuento).HasPrecision(12, 2);
            entity.Property(f => f.Total).HasPrecision(12, 2);

            // Una orden no puede tener dos facturas vigentes.
            entity.HasIndex(f => f.OrdenId)
                .IsUnique()
                .HasFilter("estado = 'Emitida'")
                .HasDatabaseName("ix_facturas_orden_emitida");

            entity.HasOne(f => f.Orden)
                .WithMany()
                .HasForeignKey(f => f.OrdenId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(f => f.Cliente)
                .WithMany()
                .HasForeignKey(f => f.ClienteId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(f => f.Usuario)
                .WithMany()
                .HasForeignKey(f => f.UsuarioId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(f => f.Caja)
                .WithMany()
                .HasForeignKey(f => f.CajaId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(f => f.Items)
                .WithOne(i => i.Factura)
                .HasForeignKey(i => i.FacturaId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(f => f.Pagos)
                .WithOne(p => p.Factura)
                .HasForeignKey(p => p.FacturaId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Remito>(entity =>
        {
            entity.HasIndex(r => r.Numero).IsUnique();
            entity.Property(r => r.Estado).HasConversion<string>().HasMaxLength(20);
            entity.Property(r => r.Total).HasPrecision(12, 2);

            // Una orden no puede tener dos remitos vigentes.
            entity.HasIndex(r => r.OrdenId)
                .IsUnique()
                .HasFilter("estado = 'Emitido'")
                .HasDatabaseName("ix_remitos_orden_emitido");

            entity.HasOne(r => r.Orden)
                .WithMany()
                .HasForeignKey(r => r.OrdenId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.Cliente)
                .WithMany()
                .HasForeignKey(r => r.ClienteId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.Usuario)
                .WithMany()
                .HasForeignKey(r => r.UsuarioId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(r => r.Items)
                .WithOne(i => i.Remito)
                .HasForeignKey(i => i.RemitoId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RemitoItem>(entity =>
        {
            entity.Property(i => i.Tipo).HasConversion<string>().HasMaxLength(20);
            entity.Property(i => i.PrecioUnitario).HasPrecision(12, 2);
            entity.Property(i => i.Subtotal).HasPrecision(12, 2);
        });

        modelBuilder.Entity<FacturaItem>(entity =>
        {
            entity.Property(i => i.Tipo).HasConversion<string>().HasMaxLength(20);
            entity.Property(i => i.PrecioUnitario).HasPrecision(12, 2);
            entity.Property(i => i.Subtotal).HasPrecision(12, 2);
        });

        modelBuilder.Entity<FacturaPago>(entity =>
        {
            entity.Property(p => p.MetodoPago).HasConversion<string>().HasMaxLength(30);
            entity.Property(p => p.Monto).HasPrecision(12, 2);
        });

        foreach (var entity in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var prop in entity.GetProperties().Where(p => p.ClrType == typeof(string)))
            {
                if (prop.GetMaxLength() is null && prop.Name != "PasswordHash")
                    prop.SetMaxLength(255);
            }
        }
    }
}
