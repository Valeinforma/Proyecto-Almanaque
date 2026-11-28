'use client';

// ============================================================
// hooks/useFacturasApi.ts — FACTURACIÓN DE PRESUPUESTOS
// ------------------------------------------------------------
// Dos listas en paralelo:
//   · facturas   → GET /facturas (emitidas y anuladas)
//   · pendientes → GET /facturas/pendientes (órdenes con
//                  presupuesto y sin factura vigente)
// Tras emitir o anular se recargan las dos: cambian juntas
// (la orden sale de pendientes / vuelve a pendientes).
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { OpcionesHook } from './opciones';
import type { IFactura, IFacturaInput, IOrdenFacturable } from '@/interfaces/IFacturacion';

export default function useFacturasApi({ autoCargar = true }: OpcionesHook = {}) {
  const [facturas, setFacturas] = useState<IFactura[]>([]);
  const [pendientes, setPendientes] = useState<IOrdenFacturable[]>([]);
  const [cargando, setCargando] = useState(autoCargar);
  const [error, setError] = useState<string | null>(null);

  // Recarga silenciosa (sin spinner) de las dos listas.
  const traerTodo = useCallback((): Promise<void> => {
    return Promise.all([
      api.get<IFactura[]>('/facturas'),
      api.get<IOrdenFacturable[]>('/facturas/pendientes'),
    ])
      .then(([f, p]) => {
        setFacturas(f);
        setPendientes(p);
        setError(null);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Ocurrió un error desconocido');
      });
  }, []);

  const obtener = useCallback((): Promise<void> => {
    return Promise.resolve()
      .then(() => {
        setCargando(true);
        setError(null);
      })
      .then(() => traerTodo())
      .finally(() => setCargando(false));
  }, [traerTodo]);

  const obtenerFactura = useCallback(
    (id: number): Promise<IFactura> => api.get<IFactura>(`/facturas/${id}`),
    []
  );

  const emitirFactura = useCallback(
    async (datos: IFacturaInput): Promise<IFactura> => {
      const nueva = await api.post<IFactura>('/facturas', datos);
      if (autoCargar) await traerTodo();
      return nueva;
    },
    [autoCargar, traerTodo]
  );

  const anularFactura = useCallback(
    async (id: number, motivo: string): Promise<IFactura> => {
      const anulada = await api.post<IFactura>(`/facturas/${id}/anular`, { motivo });
      if (autoCargar) await traerTodo();
      return anulada;
    },
    [autoCargar, traerTodo]
  );

  useEffect(() => {
    if (autoCargar) obtener();
  }, [autoCargar, obtener]);

  return {
    facturas,
    pendientes,
    cargando,
    error,
    obtener,
    obtenerFactura,
    emitirFactura,
    anularFactura,
  };
}
