// ============================================================
// types/facturacion.ts
// ------------------------------------------------------------
// Etiquetas legibles y listas de opciones de facturación/caja.
// ============================================================

import type { MetodoPago, TipoFactura } from '@/interfaces/IFacturacion';

export const METODOS_PAGO: MetodoPago[] = [
  'Efectivo',
  'Transferencia',
  'TarjetaDebito',
  'TarjetaCredito',
  'MercadoPago',
];

export const ETIQUETAS_METODO: Record<MetodoPago, string> = {
  Efectivo: 'Efectivo',
  Transferencia: 'Transferencia',
  TarjetaDebito: 'Tarjeta de débito',
  TarjetaCredito: 'Tarjeta de crédito',
  MercadoPago: 'Mercado Pago',
};

export const TIPOS_FACTURA: { valor: TipoFactura; texto: string }[] = [
  { valor: 'C', texto: 'Factura C (monotributo)' },
  { valor: 'B', texto: 'Factura B (consumidor final)' },
  { valor: 'A', texto: 'Factura A (responsable inscripto)' },
];

// Estados de orden con presupuesto armado: espejo de
// FacturasController.EstadosFacturables.
export const ESTADOS_FACTURABLES = ['Presupuestado', 'EnReparacion', 'Listo', 'Entregado'];

// Roles que operan caja y facturación (espejo del backend).
export const ROLES_FACTURACION = ['Admin', 'Recepcion'] as const;
