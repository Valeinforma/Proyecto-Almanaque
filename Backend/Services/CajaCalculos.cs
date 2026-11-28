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

    // Efectivo que debería haber en el cajón: saldo inicial + ingresos
    // en efectivo − egresos en efectivo. Los demás medios no pasan por
    // el cajón (van al banco / billetera).
    public static decimal EfectivoEsperado(Caja caja)
        => caja.SaldoInicial
           + caja.Movimientos
               .Where(m => m.MetodoPago == MetodoPago.Efectivo)
               .Sum(m => m.Tipo == TipoMovimientoCaja.Ingreso ? m.Monto : -m.Monto);

    public static CajaResumenDto Resumen(Caja caja)
    {
        var esperado = caja.Estado == EstadoCaja.Cerrada && caja.EfectivoEsperado.HasValue
            ? caja.EfectivoEsperado.Value
            : EfectivoEsperado(caja);

        return new CajaResumenDto(
            caja.Id,
            caja.Estado.ToString(),
            caja.FechaApertura,
            caja.FechaCierre,
            caja.UsuarioApertura?.Nombre ?? "",
            caja.UsuarioCierre?.Nombre,
            caja.SaldoInicial,
            caja.Movimientos.Where(m => m.Tipo == TipoMovimientoCaja.Ingreso).Sum(m => m.Monto),
            caja.Movimientos.Where(m => m.Tipo == TipoMovimientoCaja.Egreso).Sum(m => m.Monto),
            esperado,
            caja.MontoContado,
            caja.MontoContado.HasValue ? caja.MontoContado.Value - esperado : null,
            caja.Movimientos.Count);
    }

    public static CajaDetalleDto Detalle(Caja caja)
    {
        var totales = Enum.GetValues<MetodoPago>()
            .Select(metodo =>
            {
                var delMetodo = caja.Movimientos.Where(m => m.MetodoPago == metodo).ToList();
                var ingresos = delMetodo.Where(m => m.Tipo == TipoMovimientoCaja.Ingreso).Sum(m => m.Monto);
                var egresos = delMetodo.Where(m => m.Tipo == TipoMovimientoCaja.Egreso).Sum(m => m.Monto);
                return new TotalMetodoPagoDto(metodo.ToString(), ingresos, egresos, ingresos - egresos);
            })
            .ToList();

        var movimientos = caja.Movimientos
            .OrderByDescending(m => m.Fecha)
            .ThenByDescending(m => m.Id)
            .Select(m => new MovimientoCajaResponseDto(
                m.Id,
                m.Fecha,
                m.Tipo.ToString(),
                m.MetodoPago.ToString(),
                m.Monto,
                m.Descripcion,
                m.Usuario?.Nombre ?? "",
                m.FacturaId,
                m.Factura?.Numero))
            .ToList();

        return new CajaDetalleDto(
            Resumen(caja),
            caja.Observaciones,
            caja.ObservacionesCierre,
            totales,
            movimientos);
    }
}
