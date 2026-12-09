'use client';

// ============================================================
// components/RepuestosContext/RepuestosContext.tsx — ESTADO DE REPUESTOS
// ------------------------------------------------------------
// Patrón ClientesContext aplicado al inventario de repuestos
// (ROOM_MAP §8) + la guarda de rol propia del módulo:
//
//   · TODOS los endpoints /api/repuestos exigen Admin/Tecnico
//     (incluso el GET) → si el rol no alcanza, NI SE PIDE la
//     lista (autoCargar: acceso) y la vista muestra "sin acceso"
//     sin generar un 403 (esto es solo UX: el backend también
//     rechazaría).
//
// Consumo (dentro del Provider, si no lanza):
//   const { repuestosVisibles, setRepuestoAEditar } = useRepuestos();
// ============================================================

import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import useRepuestosApi from '@/hooks/useRepuestosApi';
import useListaPaginada, { type ListaPaginada } from '@/hooks/useListaPaginada';
import { api } from '@/lib/api';
import { tieneRol } from '@/lib/auth';
import type { IRepuesto, IRepuestoInput } from '@/interfaces/IRepuesto';

interface RepuestosContextValue {
  /** false → rol sin acceso (Recepcion): no hay request ni lista. */
  acceso: boolean;
  // datos (del hook)
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  // búsqueda
  busqueda: string;
  setBusqueda: (texto: string) => void;
  // filtro por marca ('' = todas)
  marca: string;
  setMarca: (marca: string) => void;
  marcas: string[];
  repuestosVisibles: IRepuesto[];
  lista: ListaPaginada<IRepuesto>;
  // modales (null = cerrado)
  repuestoAEditar: IRepuesto | null;
  setRepuestoAEditar: (repuesto: IRepuesto | null) => void;
  repuestoAEliminar: IRepuesto | null;
  setRepuestoAEliminar: (repuesto: IRepuesto | null) => void;
  // operaciones
  guardarEdicion: (datos: IRepuestoInput) => Promise<void>;
  confirmarEliminacion: () => Promise<void>;
  errorEliminar: string | null;
}

const RepuestosContext = createContext<RepuestosContextValue | null>(null);

export function RepuestosProvider({ children }: { children: ReactNode }) {
  // Guarda de rol ANTES de tocar la API (el backend también
  // rechazaría con 403 — esto ahorra el request y da mejor UX).
  const acceso = tieneRol('Admin', 'Tecnico');

  const { editarRepuesto, eliminarRepuesto } = useRepuestosApi({ autoCargar: false });
  // Solo la página visible; la búsqueda la resuelve el backend.
  const [marca, setMarca] = useState('');
  const [marcas, setMarcas] = useState<string[]>([]);
  const lista = useListaPaginada<IRepuesto>('/repuestos', { activo: acceso, filtros: { marca } });

  // Marcas para el filtro; se refrescan al recargar la lista (alta/edición).
  const { datos } = lista;
  useEffect(() => {
    if (!acceso) return;
    let vigente = true;
    api.get<string[]>('/repuestos/marcas').then((l) => vigente && setMarcas(l)).catch(() => {});
    return () => {
      vigente = false;
    };
  }, [acceso, datos]);

  const [repuestoAEditar, setRepuestoAEditar] = useState<IRepuesto | null>(null);
  const [repuestoAEliminar, setRepuestoSeleccion] = useState<IRepuesto | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  // Abrir o cerrar la confirmación descarta el error anterior.
  function setRepuestoAEliminar(repuesto: IRepuesto | null) {
    setErrorEliminar(null);
    setRepuestoSeleccion(repuesto);
  }

  async function guardarEdicion(datos: IRepuestoInput) {
    await editarRepuesto(repuestoAEditar!.id, datos);
    setRepuestoAEditar(null);
    lista.recargar();
  }

  // ELIMINAR: el backend conserva las líneas de órdenes que ya
  // usaron este repuesto (aviso en el modal de confirmación).
  async function confirmarEliminacion() {
    setErrorEliminar(null);
    try {
      await eliminarRepuesto(repuestoAEliminar!.id);
      setRepuestoAEliminar(null);
      lista.recargar();
    } catch (err) {
      setErrorEliminar(err instanceof Error ? err.message : 'Error al eliminar');
    }
  }

  const value: RepuestosContextValue = {
    acceso,
    cargando: lista.cargando,
    error: lista.datos ? null : lista.error,
    recargar: lista.recargar,
    busqueda: lista.busqueda,
    setBusqueda: lista.setBusqueda,
    marca,
    setMarca,
    marcas,
    repuestosVisibles: lista.items,
    lista,
    repuestoAEditar,
    setRepuestoAEditar,
    repuestoAEliminar,
    setRepuestoAEliminar,
    guardarEdicion,
    confirmarEliminacion,
    errorEliminar,
  };

  return (
    <RepuestosContext.Provider value={value}>{children}</RepuestosContext.Provider>
  );
}

// Consumidor con guardia (ver ClientesContext).
export function useRepuestos(): RepuestosContextValue {
  const ctx = useContext(RepuestosContext);
  if (!ctx) {
    throw new Error('useRepuestos() debe usarse dentro de <RepuestosProvider>');
  }
  return ctx;
}
