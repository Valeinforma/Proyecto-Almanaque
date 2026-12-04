using Backend.Data;
using Backend.Dtos;
using Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

// Cálculos del arqueo compartidos por CajaController y
// FacturasController (que necesita la caja abierta para cobrar).
public static class CajaCalculos
{
    public static Task<Caja?> ObtenerAbiertaAsync(AppDbContext db)
        => db.Cajas.FirstOrDefaultAsync(c => c.Estado == EstadoCaja.Abierta);

    // Sumas por caja, medio y tipo hechas en la base: el arqueo no
    // necesita traer los movimientos (la lista se pide paginada).
    public static async Task<List<TotalMovimientos>> TotalesAsync(AppDbContext db, params int[] cajaIds)
    {
        var grupos = await db.MovimientosCaja
            .Where(m => cajaIds.Contains(m.CajaId))
            .GroupBy(m => new { m.CajaId, m.MetodoPago, m.Tipo })
            .Select(g => new
            {
                g.Key.CajaId,
                g.Key.MetodoPago,
                g.Key.Tipo,
                Monto = g.Sum(m => m.Monto),
                Cantidad = g.Count()
            })
            .ToListAsync();

        return grupos
            .Select(g => new TotalMovimientos(g.CajaId, g.MetodoPago, g.Tipo, g.Monto, g.Cantidad))
            .ToList();
    }

    // Efectivo que debería haber en el cajón: saldo inicial + ingresos
    // en efectivo − egresos en efectivo. Los demás medios no pasan por
    // el cajón (van al banco / billetera).
    public static decimal EfectivoEsperado(Caja caja, IEnumerable<TotalMovimientos> totales)
        => caja.SaldoInicial
           + totales
               .Where(t => t.CajaId == caja.Id && t.MetodoPago == MetodoPago.Efectivo)
               .Sum(t => t.Tipo == TipoMovimientoCaja.Ingreso ? t.Monto : -t.Monto);

    public static CajaResumenDto Resumen(Caja caja, IEnumerable<TotalMovimientos> totales)
    {
        var propios = totales.Where(t => t.CajaId == caja.Id).ToList();
        var esperado = caja.Estado == EstadoCaja.Cerrada && caja.EfectivoEsperado.HasValue
            ? caja.EfectivoEsperado.Value
            : EfectivoEsperado(caja, propios);

        return new CajaResumenDto(
            caja.Id,
            caja.Estado.ToString(),
            caja.FechaApertura,
            caja.FechaCierre,
            caja.UsuarioApertura?.Nombre ?? "",
            caja.UsuarioCierre?.Nombre,
            caja.SaldoInicial,
            propios.Where(t => t.Tipo == TipoMovimientoCaja.Ingreso).Sum(t => t.Monto),
            propios.Where(t => t.Tipo == TipoMovimientoCaja.Egreso).Sum(t => t.Monto),
            esperado,
            caja.MontoContado,
            caja.MontoContado.HasValue ? caja.MontoContado.Value - esperado : null,
            propios.Sum(t => t.Cantidad));
    }

    public static CajaDetalleDto Detalle(Caja caja, IReadOnlyCollection<TotalMovimientos> totales)
    {
        var porMetodo = Enum.GetValues<MetodoPago>()
            .Select(metodo =>
            {
                var delMetodo = totales.Where(t => t.CajaId == caja.Id && t.MetodoPago == metodo).ToList();
                var ingresos = delMetodo.Where(t => t.Tipo == TipoMovimientoCaja.Ingreso).Sum(t => t.Monto);
                var egresos = delMetodo.Where(t => t.Tipo == TipoMovimientoCaja.Egreso).Sum(t => t.Monto);
                return new TotalMetodoPagoDto(metodo.ToString(), ingresos, egresos, ingresos - egresos);
            })
            .ToList();

        return new CajaDetalleDto(
            Resumen(caja, totales),
            caja.Observaciones,
            caja.ObservacionesCierre,
            porMetodo);
    }

    public static MovimientoCajaResponseDto Movimiento(MovimientoCaja m)
        => new(
            m.Id,
            m.Fecha,
            m.Tipo.ToString(),
            m.MetodoPago.ToString(),
            m.Monto,
            m.Descripcion,
            m.Usuario?.Nombre ?? "",
            m.FacturaId,
            m.Factura?.Numero);
}

public record TotalMovimientos(
    int CajaId,
    MetodoPago MetodoPago,
    TipoMovimientoCaja Tipo,
    decimal Monto,
    int Cantidad);
