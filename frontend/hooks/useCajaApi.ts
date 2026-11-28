'use client';

// ============================================================
// hooks/useCajaApi.ts — CAJA DEL TALLER
// ------------------------------------------------------------
//   · actual    → GET /caja/actual (204 = no hay caja abierta → null)
//   · historial → GET /caja (cajas anteriores con su arqueo)
// Abrir, cerrar y registrar movimientos devuelven la caja
// actualizada; igual se recarga el historial (cambia el resumen).
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type {
  ICajaDetalle,
  ICajaResumen,
  IMovimientoCajaInput,
} from '@/interfaces/IFacturacion';

export default function useCajaApi() {
  const [actual, setActual] = useState<ICajaDetalle | null>(null);
  const [historial, setHistorial] = useState<ICajaResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const traerTodo = useCallback((): Promise<void> => {
    return Promise.all([
      api.get<ICajaDetalle | undefined>('/caja/actual'),
      api.get<ICajaResumen[]>('/caja'),
    ])
      .then(([a, h]) => {
        setActual(a ?? null);
        setHistorial(h);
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

  const abrirCaja = useCallback(
    async (saldoInicial: number, observaciones: string | null): Promise<void> => {
      await api.post('/caja/abrir', { saldoInicial, observaciones });
      await traerTodo();
    },
    [traerTodo]
  );

  const cerrarCaja = useCallback(
    async (montoContado: number, observaciones: string | null): Promise<ICajaDetalle> => {
      const cerrada = await api.post<ICajaDetalle>('/caja/cerrar', {
        montoContado,
        observaciones,
      });
      await traerTodo();
      return cerrada;
    },
    [traerTodo]
  );

  const registrarMovimiento = useCallback(
    async (datos: IMovimientoCajaInput): Promise<void> => {
      await api.post('/caja/movimientos', datos);
      await traerTodo();
    },
    [traerTodo]
  );

  const obtenerCaja = useCallback(
    (id: number): Promise<ICajaDetalle> => api.get<ICajaDetalle>(`/caja/${id}`),
    []
  );

  useEffect(() => {
    obtener();
  }, [obtener]);

  return {
    actual,
    historial,
    cargando,
    error,
    obtener,
    abrirCaja,
    cerrarCaja,
    registrarMovimiento,
    obtenerCaja,
  };
}
