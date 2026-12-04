'use client';

// ============================================================
// components/ClientesContext/ClientesContext.tsx — ESTADO DE CLIENTES
// ------------------------------------------------------------
// Patrón TodoContext del repo de referencia aplicado a un módulo
// de TechFix: el Provider es el DUEÑO del estado del módulo —
// lista, búsqueda, modales y operaciones — y la vista lo consume.
//
//   · capa de datos → hooks/useClientesApi (sobre lib/api.ts)
//   · estado UI     → busqueda + los tres modales (editar,
//     eliminar, ver equipos); null = cerrado (mismo criterio
//     que las páginas originales)
//   · lista         → una página por vez (hooks/useListaPaginada)
//
// Consumo (dentro del Provider, si no lanza):
//   const { clientesVisibles, setClienteAEditar } = useClientes();
// ============================================================

import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import useClientesApi from '@/hooks/useClientesApi';
import useListaPaginada, { type ListaPaginada } from '@/hooks/useListaPaginada';
import type { ICliente, IClienteInput } from '@/interfaces/ICliente';

interface ClientesContextValue {
  // datos (del hook)
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  // búsqueda
  busqueda: string;
  setBusqueda: (texto: string) => void;
  clientesVisibles: ICliente[];
  lista: ListaPaginada<ICliente>;
  // modales (null = cerrado)
  clienteAEditar: ICliente | null;
  setClienteAEditar: (cliente: ICliente | null) => void;
  clienteAEliminar: ICliente | null;
  setClienteAEliminar: (cliente: ICliente | null) => void;
  clienteEquipos: ICliente | null;
  setClienteEquipos: (cliente: ICliente | null) => void;
  // operaciones
  guardarEdicion: (datos: IClienteInput) => Promise<void>;
  confirmarEliminacion: () => Promise<void>;
  errorEliminar: string | null;
}

const ClientesContext = createContext<ClientesContextValue | null>(null);

export function ClientesProvider({ children }: { children: ReactNode }) {
  const { editarCliente, eliminarCliente } = useClientesApi({ autoCargar: false });
  // Solo la página visible; la búsqueda la resuelve el backend.
  const lista = useListaPaginada<ICliente>('/clientes');

  const [clienteAEditar, setClienteAEditar] = useState<ICliente | null>(null);
  const [clienteAEliminar, setClienteSeleccion] = useState<ICliente | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  // Abrir o cerrar la confirmación descarta el error anterior.
  function setClienteAEliminar(cliente: ICliente | null) {
    setErrorEliminar(null);
    setClienteSeleccion(cliente);
  }
  const [clienteEquipos, setClienteEquipos] = useState<ICliente | null>(null);

  // EDITAR: el form manda los datos → PUT → el hook actualiza la
  // copia local y cerramos el modal (si el PUT falla, el error
  // lo captura el form y el modal queda abierto).
  async function guardarEdicion(datos: IClienteInput) {
    await editarCliente(clienteAEditar!.id, datos);
    setClienteAEditar(null);
    lista.recargar();
  }

  // ELIMINAR: DELETE → el hook quita de la lista local.
  async function confirmarEliminacion() {
    setErrorEliminar(null);
    try {
      await eliminarCliente(clienteAEliminar!.id);
      setClienteAEliminar(null);
      lista.recargar();
    } catch (err) {
      setErrorEliminar(err instanceof Error ? err.message : 'Error al eliminar');
    }
  }

  const value: ClientesContextValue = {
    cargando: lista.cargando,
    error: lista.datos ? null : lista.error,
    recargar: lista.recargar,
    busqueda: lista.busqueda,
    setBusqueda: lista.setBusqueda,
    clientesVisibles: lista.items,
    lista,
    clienteAEditar,
    setClienteAEditar,
    clienteAEliminar,
    setClienteAEliminar,
    clienteEquipos,
    setClienteEquipos,
    guardarEdicion,
    confirmarEliminacion,
    errorEliminar,
  };

  return <ClientesContext.Provider value={value}>{children}</ClientesContext.Provider>;
}

// Consumidor con guardia (en el repo usan aserción no-nula;
// acá lanzamos un error explicativo para fallar temprano y claro).
export function useClientes(): ClientesContextValue {
  const ctx = useContext(ClientesContext);
  if (!ctx) {
    throw new Error('useClientes() debe usarse dentro de <ClientesProvider>');
  }
  return ctx;
}
