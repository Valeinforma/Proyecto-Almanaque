// ============================================================
// interfaces/IFacturacion.ts
// ------------------------------------------------------------
// Espejo en TypeScript de FacturaDtos.cs y CajaDtos.cs: facturas
// de presupuestos, caja (apertura / arqueo) y sus movimientos.
// Mismos nombres EXACTOS que el JSON del backend (camelCase).
// ============================================================

export type MetodoPago =
  | 'Efectivo'
  | 'Transferencia'
  | 'TarjetaDebito'
  | 'TarjetaCredito'
  | 'MercadoPago';

export type TipoFactura = 'A' | 'B' | 'C';
export type EstadoFactura = 'Emitida' | 'Anulada';
export type TipoMovimientoCaja = 'Ingreso' | 'Egreso';
export type EstadoCaja = 'Abierta' | 'Cerrada';

// ---------- facturas ----------

export interface IFacturaItem {
  id: number;
  tipo: 'Servicio' | 'Repuesto' | 'Otro';
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface IFacturaPago {
  id: number;
  metodoPago: MetodoPago;
  monto: number;
}

export interface IFactura {
  id: number;
  numero: string;
  tipo: TipoFactura;
  estado: EstadoFactura;
  ordenId: number;
  ordenNumero: string;
  clienteId: number;
  clienteNombre: string;
  clienteDocumento: string | null;
  clienteDireccion: string | null;
  clienteTelefono: string | null;
  clienteEmail: string | null;
  equipo: string | null;
  usuarioId: number;
  usuarioNombre: string;
  cajaId: number;
  fecha: string;
  subtotal: number;
  descuento: number;
  total: number;
  observaciones: string | null;
  fechaAnulacion: string | null;
  motivoAnulacion: string | null;
  items: IFacturaItem[];
  pagos: IFacturaPago[];
}

export interface IFacturaPagoInput {
  metodoPago: MetodoPago;
  monto: number;
}

export interface IFacturaInput {
  ordenId: number;
  tipo: TipoFactura;
  descuento: number;
  clienteDocumento?: string | null;
  observaciones?: string | null;
  pagos: IFacturaPagoInput[];
}

// Orden con presupuesto sin factura vigente (GET /facturas/pendientes).
export interface IOrdenFacturable {
  id: number;
  numeroOrden: string;
  clienteNombre: string;
  equipo: string | null;
  estado: string;
  fechaIngreso: string;
  costo: number;
  cantidadItems: number;
}

// ---------- caja ----------

export interface IMovimientoCaja {
  id: number;
  fecha: string;
  tipo: TipoMovimientoCaja;
  metodoPago: MetodoPago;
  monto: number;
  descripcion: string;
  usuarioNombre: string;
  facturaId: number | null;
  facturaNumero: string | null;
}

export interface ITotalMetodoPago {
  metodoPago: MetodoPago;
  ingresos: number;
  egresos: number;
  neto: number;
}

export interface ICajaResumen {
  id: number;
  estado: EstadoCaja;
  fechaApertura: string;
  fechaCierre: string | null;
  usuarioApertura: string;
  usuarioCierre: string | null;
  saldoInicial: number;
  totalIngresos: number;
  totalEgresos: number;
  efectivoEsperado: number;
  montoContado: number | null;
  diferencia: number | null;
  cantidadMovimientos: number;
}

export interface ICajaDetalle {
  resumen: ICajaResumen;
  observaciones: string | null;
  observacionesCierre: string | null;
  totalesPorMetodo: ITotalMetodoPago[];
  movimientos: IMovimientoCaja[];
}

export interface IMovimientoCajaInput {
  tipo: TipoMovimientoCaja;
  metodoPago: MetodoPago;
  monto: number;
  descripcion: string;
}
