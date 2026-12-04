'use client';

// ============================================================
// hooks/useMovimientosCaja.ts — MOVIMIENTOS DE UNA CAJA
// ------------------------------------------------------------
// Pide al backend solo la página visible:
//   GET /caja/{id}/movimientos?pagina=N&porPagina=8
// Mientras llega la página nueva se siguen mostrando los datos
// anteriores (cargando = true).
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { IMovimientoCaja } from '@/interfaces/IFacturacion';
import type { IPagina } from '@/interfaces/IPagina';
import { POR_PAGINA } from '@/types/paginacion';

interface Resultado {
  pedido: string;
  datos: IPagina<IMovimientoCaja> | null;
  error: string | null;
}

export default function useMovimientosCaja(cajaId: number) {
  const [pagina, setPagina] = useState(1);
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const pedido = `${cajaId}-${pagina}-${intento}`;

  useEffect(() => {
    let vigente = true;

    api
      .get<IPagina<IMovimientoCaja>>(
        `/caja/${cajaId}/movimientos?pagina=${pagina}&porPagina=${POR_PAGINA}`
      )
      .then((datos) => {
        if (vigente) setResultado({ pedido, datos, error: null });
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        const error = e instanceof Error ? e.message : 'No se pudieron cargar los movimientos';
        setResultado((previo) => ({ pedido, datos: previo?.datos ?? null, error }));
      });

    return () => {
      vigente = false;
    };
  }, [cajaId, pagina, pedido]);

  return {
    datos: resultado?.datos ?? null,
    error: resultado?.pedido === pedido ? resultado.error : null,
    cargando: resultado?.pedido !== pedido,
    irAPagina: setPagina,
    reintentar: () => setIntento((n) => n + 1),
  };
}
