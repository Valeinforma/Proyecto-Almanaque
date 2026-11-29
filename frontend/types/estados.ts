// ============================================================
// types/estados.ts
// ------------------------------------------------------------
// Estados de orden (Models/EstadoOrden.cs) y las reglas de
// negocio asociadas, COPIADAS del backend.
//
// Los estados viajan como TEXTO en JSON gracias al
// JsonStringEnumConverter de ASP.NET.
// ============================================================

export type EstadoOrden =
  | 'Recibido'
  | 'EnDiagnostico'
  | 'Presupuestado'
  | 'EnReparacion'
  | 'Listo'
  | 'Entregado'
  | 'Cancelado';

// Flujo principal de la línea de progreso del detalle de orden
// (sin Cancelado, que es una rama lateral).
export const FLUJO_ESTADOS: EstadoOrden[] = [
  'Recibido',
  'EnDiagnostico',
  'Presupuestado',
  'EnReparacion',
  'Listo',
  'Entregado',
];

// Texto amigable para mostrar en la UI.
export const ETIQUETAS_ESTADO: Record<EstadoOrden, string> = {
  Recibido: 'Recibido',
  EnDiagnostico: 'Diagnóstico',
  Presupuestado: 'Presupuesto',
  EnReparacion: 'Reparación',
  Listo: 'Listo',
  Entregado: 'Entregado',
  Cancelado: 'Cancelado',
};

// Qué significa cada estado (se muestra en el panel de cambio
// de estado del detalle de orden).
export const DESCRIPCION_ESTADO: Record<EstadoOrden, string> = {
  Recibido: 'El equipo ingresó al taller y espera revisión.',
  EnDiagnostico: 'Un técnico está revisando el equipo para encontrar la falla.',
  Presupuestado: 'El presupuesto está armado y espera la aprobación del cliente.',
  EnReparacion: 'El cliente aprobó y el equipo se está reparando.',
  Listo: 'La reparación terminó: el equipo está listo para retirar.',
  Entregado: 'El cliente retiró el equipo. La orden está cerrada.',
  Cancelado: 'La orden se canceló y no avanza más.',
};

// Transiciones permitidas: COPIADAS del backend
// (OrdenesController.Transiciones). Si el backend cambia las
// reglas, hay que actualizar este mapa para que el frontend
// solo ofrezca botones válidos igual que la API.
export const TRANSICIONES: Record<EstadoOrden, EstadoOrden[]> = {
  Recibido: ['EnDiagnostico', 'Cancelado'],
  EnDiagnostico: ['Presupuestado', 'Cancelado'],
  Presupuestado: ['EnReparacion', 'Cancelado'],
  EnReparacion: ['Listo', 'Cancelado'],
  Listo: ['Entregado'],
  Entregado: [],
  Cancelado: [],
};

// Devuelve a qué estados se puede avanzar desde el estado actual.
export function transicionesDesde(estado: EstadoOrden): EstadoOrden[] {
  return TRANSICIONES[estado] ?? [];
}
