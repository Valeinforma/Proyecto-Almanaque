'use client';

// ============================================================
// components/ServiciosContext/ServiciosContext.tsx — ESTADO DE SERVICIOS
// ------------------------------------------------------------
// Patrón ClientesContext aplicado al catálogo de servicios
// (ROOM_MAP §9): Provider dueño de la lista, la búsqueda y los
// modales de editar/eliminar.
//   · capa de datos → hooks/useServiciosApi (sobre lib/api.ts)
//   · el ROL (Admin/Tecnico escriben; Recepcion solo mira) es
//     comodidad visual de la vista — la API igual valida 403.
//
// Consumo (dentro del Provider, si no lanza):
//   const { serviciosVisibles, setServicioAEditar } = useServicios();
// ============================================================

import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import useServiciosApi from '@/hooks/useServiciosApi';
import useListaPaginada, { type ListaPaginada } from '@/hooks/useListaPaginada';
import type { IServicio, IServicioInput } from '@/interfaces/IServicio';

interface ServiciosContextValue {
  // datos (del hook)
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  // búsqueda
  busqueda: string;
  setBusqueda: (texto: string) => void;
  serviciosVisibles: IServicio[];
  lista: ListaPaginada<IServicio>;
  // modales (null = cerrado)
  servicioAEditar: IServicio | null;
  setServicioAEditar: (servicio: IServicio | null) => void;
  servicioAEliminar: IServicio | null;
  setServicioAEliminar: (servicio: IServicio | null) => void;
  // operaciones
  guardarEdicion: (datos: IServicioInput) => Promise<void>;
  confirmarEliminacion: () => Promise<void>;
  errorEliminar: string | null;
}

const ServiciosContext = createContext<ServiciosContextValue | null>(null);

export function ServiciosProvider({ children }: { children: ReactNode }) {
  const { editarServicio, eliminarServicio } = useServiciosApi({ autoCargar: false });
  // Solo la página visible; la búsqueda la resuelve el backend.
  const lista = useListaPaginada<IServicio>('/servicios');

  const [servicioAEditar, setServicioAEditar] = useState<IServicio | null>(null);
  const [servicioAEliminar, setServicioSeleccion] = useState<IServicio | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  // Abrir o cerrar la confirmación descarta el error anterior.
  function setServicioAEliminar(servicio: IServicio | null) {
    setErrorEliminar(null);
    setServicioSeleccion(servicio);
  }

  // EDITAR: si el PUT falla, el form muestra el error y el
  // modal queda abierto.
  async function guardarEdicion(datos: IServicioInput) {
    await editarServicio(servicioAEditar!.id, datos);
    setServicioAEditar(null);
    lista.recargar();
  }

  // ELIMINAR: el backend conserva las líneas de órdenes que ya
  // usaron este servicio (aviso en el modal de confirmación).
  async function confirmarEliminacion() {
    setErrorEliminar(null);
    try {
      await eliminarServicio(servicioAEliminar!.id);
      setServicioAEliminar(null);
      lista.recargar();
    } catch (err) {
      setErrorEliminar(err instanceof Error ? err.message : 'Error al eliminar');
    }
  }

  const value: ServiciosContextValue = {
    cargando: lista.cargando,
    error: lista.datos ? null : lista.error,
    recargar: lista.recargar,
    busqueda: lista.busqueda,
    setBusqueda: lista.setBusqueda,
    serviciosVisibles: lista.items,
    lista,
    servicioAEditar,
    setServicioAEditar,
    servicioAEliminar,
    setServicioAEliminar,
    guardarEdicion,
    confirmarEliminacion,
    errorEliminar,
  };

  return (
    <ServiciosContext.Provider value={value}>{children}</ServiciosContext.Provider>
  );
}

// Consumidor con guardia (ver ClientesContext).
export function useServicios(): ServiciosContextValue {
  const ctx = useContext(ServiciosContext);
  if (!ctx) {
    throw new Error('useServicios() debe usarse dentro de <ServiciosProvider>');
  }
  return ctx;
}
