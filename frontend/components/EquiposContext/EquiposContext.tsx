'use client';

// ============================================================
// components/EquiposContext/EquiposContext.tsx — ESTADO DE EQUIPOS
// ------------------------------------------------------------
// Patrón ClientesContext aplicado a equipos (ROOM_MAP §7), con
// la particularidad del módulo: el listado necesita DOS datos —
// equipos Y clientes (el form usa el select de clientes) — así
// que el Provider compone DOS hooks:
//
//   · useEquiposApi  → lista principal + CRUD
//   · useClientesApi → el select del EquipoForm y para resolver
//     clienteNombre al editar (sin volver a pedir la tarjeta)
//
// cargando/error combinados: era un solo Promise.all antes y
// ahora son dos requests en paralelo — misma UX.
//
// Consumo (dentro del Provider, si no lanza):
//   const { equiposVisibles, setEquipoAEditar } = useEquipos();
// ============================================================

import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import useEquiposApi from '@/hooks/useEquiposApi';
import useListaPaginada, { type ListaPaginada } from '@/hooks/useListaPaginada';
import useClientesApi from '@/hooks/useClientesApi';
import type { ICliente } from '@/interfaces/ICliente';
import type { IEquipo, IEquipoInput } from '@/interfaces/IEquipo';

interface EquiposContextValue {
  // datos
  clientes: ICliente[];
  errorClientes: string | null;
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  // búsqueda
  busqueda: string;
  setBusqueda: (texto: string) => void;
  equiposVisibles: IEquipo[];
  lista: ListaPaginada<IEquipo>;
  // modales (null = cerrado)
  equipoAEditar: IEquipo | null;
  setEquipoAEditar: (equipo: IEquipo | null) => void;
  equipoAEliminar: IEquipo | null;
  setEquipoAEliminar: (equipo: IEquipo | null) => void;
  equipoOrden: IEquipo | null;
  setEquipoOrden: (equipo: IEquipo | null) => void;
  // operaciones
  guardarEdicion: (datos: IEquipoInput) => Promise<void>;
  confirmarEliminacion: () => Promise<void>;
  errorEliminar: string | null;
}

const EquiposContext = createContext<EquiposContextValue | null>(null);

export function EquiposProvider({ children }: { children: ReactNode }) {
  const { editarEquipo, eliminarEquipo } = useEquiposApi({ autoCargar: false });
  // Solo la página visible; la búsqueda la resuelve el backend.
  const lista = useListaPaginada<IEquipo>('/equipos');
  // La lista completa de clientes (desplegable) se pide al editar.
  const { clientes, error: errorClientes, obtenerClientes } = useClientesApi({ autoCargar: false });

  const [equipoAEditar, setEquipoEdicion] = useState<IEquipo | null>(null);

  function setEquipoAEditar(equipo: IEquipo | null) {
    if (equipo) obtenerClientes();
    setEquipoEdicion(equipo);
  }
  const [equipoAEliminar, setEquipoSeleccion] = useState<IEquipo | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  // Abrir o cerrar la confirmación descarta el error anterior.
  function setEquipoAEliminar(equipo: IEquipo | null) {
    setErrorEliminar(null);
    setEquipoSeleccion(equipo);
  }
  const [equipoOrden, setEquipoOrden] = useState<IEquipo | null>(null);

  // EDITAR: al guardar se vuelve a pedir la página visible.
  async function guardarEdicion(datos: IEquipoInput) {
    await editarEquipo(equipoAEditar!.id, datos);
    setEquipoAEditar(null);
    lista.recargar();
  }

  async function confirmarEliminacion() {
    setErrorEliminar(null);
    try {
      await eliminarEquipo(equipoAEliminar!.id);
      setEquipoAEliminar(null);
      lista.recargar();
    } catch (err) {
      setErrorEliminar(err instanceof Error ? err.message : 'Error al eliminar');
    }
  }

  const value: EquiposContextValue = {
    clientes,
    errorClientes,
    cargando: lista.cargando,
    error: lista.datos ? null : lista.error,
    recargar: lista.recargar,
    busqueda: lista.busqueda,
    setBusqueda: lista.setBusqueda,
    equiposVisibles: lista.items,
    lista,
    equipoAEditar,
    setEquipoAEditar,
    equipoAEliminar,
    setEquipoAEliminar,
    equipoOrden,
    setEquipoOrden,
    guardarEdicion,
    confirmarEliminacion,
    errorEliminar,
  };

  return (
    <EquiposContext.Provider value={value}>{children}</EquiposContext.Provider>
  );
}

// Consumidor con guardia (ver ClientesContext).
export function useEquipos(): EquiposContextValue {
  const ctx = useContext(EquiposContext);
  if (!ctx) {
    throw new Error('useEquipos() debe usarse dentro de <EquiposProvider>');
  }
  return ctx;
}
