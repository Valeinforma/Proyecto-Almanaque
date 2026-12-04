'use client';

// ============================================================
// hooks/useListaPaginada.ts — LISTA PAGINADA EN EL SERVIDOR
// ------------------------------------------------------------
//   GET {ruta}?pagina=N&porPagina=8&search=texto
// Solo trae la página visible; la búsqueda la hace el backend
// (así encuentra registros de cualquier página).
//   · cargando     → primera carga (todavía no hay datos)
//   · actualizando → llega otra página; se ven los datos previos
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { IPagina } from '@/interfaces/IPagina';
import { POR_PAGINA } from '@/types/paginacion';

// Espera a que se deje de escribir antes de buscar.
const DEMORA_BUSQUEDA_MS = 300;

interface Resultado<T> {
  pedido: string;
  datos: IPagina<T> | null;
  error: string | null;
}

export default function useListaPaginada<T>(ruta: string, { activo = true } = {}) {
  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState({ termino: '', pagina: 1 });
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);
  const { termino, pagina } = consulta;
  const pedido = JSON.stringify([ruta, termino, pagina, intento]);

  useEffect(() => {
    const nuevo = busqueda.trim();
    if (nuevo === termino) return;

    // Una búsqueda distinta arranca desde la primera página.
    const espera = setTimeout(() => setConsulta({ termino: nuevo, pagina: 1 }), DEMORA_BUSQUEDA_MS);
    return () => clearTimeout(espera);
  }, [busqueda, termino]);

  useEffect(() => {
    if (!activo) return;
    let vigente = true;

    const parametros = new URLSearchParams({
      pagina: String(pagina),
      porPagina: String(POR_PAGINA),
    });
    if (termino) parametros.set('search', termino);

    api
      .get<IPagina<T>>(`${ruta}?${parametros}`)
      .then((datos) => {
        if (vigente) setResultado({ pedido, datos, error: null });
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        const error = e instanceof Error ? e.message : 'Ocurrió un error desconocido';
        setResultado((previo) => ({ pedido, datos: previo?.datos ?? null, error }));
      });

    return () => {
      vigente = false;
    };
  }, [activo, ruta, termino, pagina, pedido]);

  const datos = resultado?.datos ?? null;
  const pendiente = activo && resultado?.pedido !== pedido;

  const irAPagina = useCallback((n: number) => setConsulta((c) => ({ ...c, pagina: n })), []);
  const recargar = useCallback(() => setIntento((n) => n + 1), []);

  return {
    datos,
    items: datos?.items ?? [],
    busqueda,
    setBusqueda,
    termino,
    cargando: pendiente && datos === null,
    actualizando: pendiente && datos !== null,
    error: pendiente ? null : (resultado?.error ?? null),
    irAPagina,
    recargar,
  };
}

export type ListaPaginada<T> = ReturnType<typeof useListaPaginada<T>>;
