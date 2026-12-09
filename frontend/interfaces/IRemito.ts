// ============================================================
// interfaces/IRemito.ts — espejo de RemitoDtos.cs (camelCase).
// Remito = comprobante de entrega sin facturar (no toca la caja).
// ============================================================

export type EstadoRemito = 'Emitido' | 'Anulado';

export interface IRemitoItem {
  id: number;
  tipo: 'Servicio' | 'Repuesto' | 'Otro';
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface IRemito {
  id: number;
  numero: string;
  estado: EstadoRemito;
  ordenId: number;
  ordenNumero: string;
  clienteId: number;
  clienteNombre: string;
  clienteDocumento: string | null;
  clienteDireccion: string | null;
  clienteTelefono: string | null;
  clienteEmail: string | null;
  equipo: string | null;
  equipoImei: string | null;
  usuarioId: number;
  usuarioNombre: string;
  fecha: string;
  total: number;
  observaciones: string | null;
  fechaAnulacion: string | null;
  motivoAnulacion: string | null;
  items: IRemitoItem[];
}

export interface IRemitoInput {
  ordenId: number;
  clienteDocumento?: string | null;
  observaciones?: string | null;
}

// Orden a la que todavía se le puede emitir remito (GET /remitos/pendientes).
export interface IOrdenRemitible {
  id: number;
  numeroOrden: string;
  cliente: string;
  equipo: string;
  estado: string;
  fechaIngreso: string;
  costo: number;
  lineas: number;
}
