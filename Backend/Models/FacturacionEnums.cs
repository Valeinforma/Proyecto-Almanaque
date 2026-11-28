namespace Backend.Models;

// Medios de pago aceptados en caja y facturas.
public enum MetodoPago
{
    Efectivo,
    Transferencia,
    TarjetaDebito,
    TarjetaCredito,
    MercadoPago
}

public enum TipoMovimientoCaja
{
    Ingreso,
    Egreso
}

public enum EstadoCaja
{
    Abierta,
    Cerrada
}

// Letra del comprobante (A: responsable inscripto, B: consumidor
// final, C: monotributista).
public enum TipoFactura
{
    A,
    B,
    C
}

public enum EstadoFactura
{
    Emitida,
    Anulada
}

public enum TipoItemFactura
{
    Servicio,
    Repuesto,
    Otro
}
