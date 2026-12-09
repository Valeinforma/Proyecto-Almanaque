// Espejo de PreciosDtos.cs.
export type ObjetivoAjuste = 'Repuestos' | 'Servicios' | 'Ambos';
export type ModoAjuste = 'Porcentaje' | 'MontoFijo';

export interface IAjustePrecios {
  objetivo: ObjetivoAjuste;
  modo: ModoAjuste;
  valor: number;
  marca?: string | null;
  soloActivos: boolean;
  redondearEntero: boolean;
}

export interface IAjustePrecioFila {
  tipo: 'Repuesto' | 'Servicio';
  id: number;
  nombre: string;
  marca: string | null;
  precioActual: number;
  precioNuevo: number;
}

export interface IAjusteVistaPrevia {
  filas: IAjustePrecioFila[];
  total: number;
  invalidas: number;
}
