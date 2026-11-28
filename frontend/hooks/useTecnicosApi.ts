'use client';

// ============================================================
// hooks/useTecnicosApi.ts — TÉCNICOS ASIGNABLES A UNA ORDEN
// ------------------------------------------------------------
// GET /api/ordenes/tecnicos: usuarios ACTIVOS con rol Tecnico.
// Lo pueden pedir todos los roles (a diferencia de /usuarios,
// que es solo Admin), así cualquiera elige el responsable.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { ITecnico } from '@/interfaces/IOrden';

export default function useTecnicosApi() {
  const [tecnicos, setTecnicos] = useState<ITecnico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const obtenerTecnicos = useCallback((): Promise<ITecnico[] | undefined> => {
    return Promise.resolve()
      .then(() => {
        setCargando(true);
        setError(null);
      })
      .then(() => api.get<ITecnico[]>('/ordenes/tecnicos'))
      .then((lista) => {
        setTecnicos(lista);
        setCargando(false);
        return lista;
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Ocurrió un error desconocido');
        setCargando(false);
        return undefined;
      });
  }, []);

  useEffect(() => {
    obtenerTecnicos();
  }, [obtenerTecnicos]);

  return { tecnicos, cargando, error, obtenerTecnicos };
}
