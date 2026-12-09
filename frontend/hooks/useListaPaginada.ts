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

interface Opciones {
  activo?: boolean;
  /** Filtros extra de la consulta (ej. { marca: 'Samsung' }); los vacíos se omiten. */
  filtros?: Record<string, string>;
}

export default function useListaPaginada<T>(ruta: string, { activo = true, filtros }: Opciones = {}) {
  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState({ termino: '', pagina: 1, filtros: '{}' });
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);
  const filtrosClave = JSON.stringify(filtros ?? {});
  const { termino } = consulta;
  // Cambiar un filtro vuelve a la primera página.
  const pagina = consulta.filtros === filtrosClave ? consulta.pagina : 1;
  const pedido = JSON.stringify([ruta, termino, pagina, intento, filtrosClave]);

  useEffect(() => {
    const nuevo = busqueda.trim();
    if (nuevo === termino) return;

    // Una búsqueda distinta arranca desde la primera página.
    const espera = setTimeout(() => setConsulta({ termino: nuevo, pagina: 1, filtros: filtrosClave }), DEMORA_BUSQUEDA_MS);
    return () => clearTimeout(espera);
  }, [busqueda, termino, filtrosClave]);

  useEffect(() => {
    if (!activo) return;
    let vigente = true;

    const parametros = new URLSearchParams({
      pagina: String(pagina),
      porPagina: String(POR_PAGINA),
    });
    if (termino) parametros.set('search', termino);
    for (const [k, v] of Object.entries(JSON.parse(filtrosClave) as Record<string, string>)) {
      if (v) parametros.set(k, v);
    }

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
  }, [activo, ruta, termino, pagina, pedido, filtrosClave]);

  const datos = resultado?.datos ?? null;
  const pendiente = activo && resultado?.pedido !== pedido;

  const irAPagina = useCallback((n: number) => setConsulta((c) => ({ ...c, pagina: n, filtros: filtrosClave })), [filtrosClave]);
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
