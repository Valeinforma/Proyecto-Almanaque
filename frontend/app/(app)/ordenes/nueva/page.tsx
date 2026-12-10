'use client';

// ============================================================
// app/(app)/ordenes/nueva/page.tsx — ALTA DE ORDEN
// (ROOM_MAP §2: /ordenes/nueva)
// ------------------------------------------------------------
// Flujo: elegir CLIENTE → sus EQUIPOS (en cascada) → describir
// el problema → crear (useOrdenesApi().agregarOrden).
//
// El backend exige `usuarioId` = técnico responsable, y SOLO
// acepta usuarios activos con rol Tecnico. La lista sale de
// GET /ordenes/tecnicos (abierto a todos los roles):
//  • si el usuario en sesión es técnico, queda preseleccionado.
//  • si no, hay que elegir uno de la lista.
//
// Los DETALLES (servicios/repuestos) no se cargan acá: se
// agregan desde el detalle de la orden, donde se controla
// el stock repuesto por repuesto.
//
// Cliente, Equipo y Técnico usan <Autocompletar>: se escribe
// para filtrar y se elige de la lista desplegada.
//
// ALTA RÁPIDA: los campos de Cliente y Equipo llevan al final
// una acción "+ Nuevo…" que abre un modal con el MISMO form de
// /clientes/nuevo y /equipos/nuevo (ClienteForm / EquipoForm).
// Al guardar, el registro creado queda seleccionado en la orden
// sin salir de la pantalla: los hooks ya agregan el ítem a su
// propia lista (agregarCliente / agregarEquipo lo devuelven).
// ============================================================

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Button from '@/components/Button/Button';
import ClienteForm from '@/components/ClienteForm/ClienteForm';
import EquipoForm from '@/components/EquipoForm/EquipoForm';
import Input from '@/components/Input/Input';
import Modal from '@/components/Modal/Modal';
import Autocompletar from '@/components/Autocompletar/Autocompletar';
import TextArea from '@/components/TextArea/TextArea';
import useClientesApi from '@/hooks/useClientesApi';
import useEquiposApi from '@/hooks/useEquiposApi';
import useTecnicosApi from '@/hooks/useTecnicosApi';
import useOrdenesApi from '@/hooks/useOrdenesApi';
import { useSesion } from '@/lib/auth';
import { hoyISO } from '@/lib/fechas';
import type { IClienteInput } from '@/interfaces/ICliente';
import type { IEquipoInput } from '@/interfaces/IEquipo';
import type { IOrdenInput } from '@/interfaces/IOrden';

export default function NuevaOrdenPage() {
  const router = useRouter();
  const sesion = useSesion();

  // ---------- datos de apoyo (auto-cargados) ----------
  const {
    clientes,
    cargando: cargandoClientes,
    error: errorClientes,
    agregarCliente,
  } = useClientesApi();
  const {
    equipos,
    cargando: cargandoEquipos,
    error: errorEquipos,
    agregarEquipo,
  } = useEquiposApi();
  // Técnicos asignables (solo rol Tecnico y activos).
  const {
    tecnicos,
    cargando: cargandoTecnicos,
    error: errorTecnicos,
  } = useTecnicosApi();
  // Alta de orden: sin listado propio.
  const { agregarOrden } = useOrdenesApi({ autoCargar: false });

  // ---------- campos del formulario ----------
  const [clienteId, setClienteId] = useState('');
  const [equipoId, setEquipoId] = useState('');
  const [usuarioId, setUsuarioId] = useState(''); // responsable
  const [problema, setProblema] = useState('');
  const [fechaEstimada, setFechaEstimada] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [errorBackend, setErrorBackend] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Alta rápida: modales de cliente / equipo (opción "+ Nuevo…").
  const [modalCliente, setModalCliente] = useState(false);
  const [modalEquipo, setModalEquipo] = useState(false);

  // Responsable por defecto: yo, SOLO si soy técnico. Patrón
  // "adjust state during render" (permitido) en vez de setState
  // dentro del effect — react-hooks/set-state-in-effect lo rechazaría.
  const [tecnicosPrevios, setTecnicosPrevios] = useState(tecnicos);
  if (tecnicosPrevios !== tecnicos) {
    setTecnicosPrevios(tecnicos);
    if (!usuarioId && sesion && tecnicos.some((t) => t.id === sesion.id)) {
      setUsuarioId(String(sesion.id));
    }
  }

  // Combinados de las listas auto-cargadas (mismo UX que el
  // Promise.all original).
  const cargando = cargandoClientes || cargandoEquipos || cargandoTecnicos;
  const errorCarga = errorClientes ?? errorEquipos ?? errorTecnicos;

  // Cascada: al cambiar de cliente, el equipo vuelve a vacío.
  // (setState en handler de evento: permitido.)
  const alCambiarCliente = (valor: string) => {
    setClienteId(valor);
    setEquipoId('');
  };

  const equiposDelCliente = equipos.filter(
    (eq) => eq.clienteId === Number(clienteId)
  );

  // Altas rápidas: si el backend falla, el error sube al form
  // (ApiError) y el modal queda abierto para corregir.
  async function crearCliente(datos: IClienteInput) {
    const nuevo = await agregarCliente(datos);
    setClienteId(String(nuevo.id)); // queda elegido en la orden
    setEquipoId(''); // cliente nuevo → otros equipos
    setModalCliente(false);
  }

  async function crearEquipo(datos: IEquipoInput) {
    const nuevo = await agregarEquipo(datos);
    setEquipoId(String(nuevo.id));
    setModalEquipo(false);
  }

  async function alEnviar() {
    if (enviando) return;

    if (!clienteId || !equipoId) {
      setErrorLocal('Elegí el cliente y luego uno de sus equipos.');
      return;
    }
    if (!usuarioId) {
      setErrorLocal('Elegí el técnico responsable.');
      return;
    }
    if (!problema.trim()) {
      setErrorLocal('Describí el problema reportado por el cliente.');
      return;
    }
    if (fechaEstimada && fechaEstimada < hoyISO()) {
      setErrorLocal('La fecha estimada de entrega no puede ser anterior a hoy.');
      return;
    }

    setErrorLocal(null);
    setErrorBackend(null);
    setEnviando(true);

    const datos: IOrdenInput = {
      equipoId: Number(equipoId),
      usuarioId: Number(usuarioId),
      problemaReportado: problema.trim(),
      fechaEstimada: fechaEstimada || null,
      observaciones: observaciones.trim() || null,
    };

    try {
      await agregarOrden(datos);
      router.push('/ordenes');
    } catch (err) {
      setErrorBackend(err instanceof Error ? err.message : 'Error al crear');
      setEnviando(false);
    }
  }

  if (errorCarga) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-error/30 bg-error/10 p-6 text-center">
        <p className="text-sm text-error">No se pudieron cargar los datos.</p>
        <p className="mt-1 text-xs text-texto-2">{errorCarga}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <button
        type="button"
        onClick={() => router.push('/ordenes')}
        className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-sm text-texto-2 transition-colors hover:text-primario"
      >
        <ArrowLeft className="size-4" />
        Volver a órdenes
      </button>

      <div className="rounded-xl border border-white/10 bg-panel p-6">
        <h2 className="text-lg font-semibold text-texto">Nueva orden de servicio</h2>
        <p className="mb-5 mt-1 text-sm text-texto-2">
          La orden entra en estado <strong className="text-texto">Recibido</strong>{' '}
          y su N° se genera solo (ORD-000000).
        </p>

        {cargando ? (
          <div className="flex justify-center py-8">
            <span className="size-6 animate-spin rounded-full border-2 border-primario border-t-transparent" />
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void alEnviar();
            }}
            className="flex flex-col gap-4"
          >
            {/* 1) Cliente → 2) equipo en cascada.
                Al final de cada lista, una ACCIÓN de alta rápida. */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Autocompletar
                label="Cliente *"
                valor={clienteId}
                onChange={alCambiarCliente}
                placeholder="Buscá por nombre o teléfono…"
                textoSinResultados="Ningún cliente coincide."
                opciones={clientes.map((c) => ({
                  valor: c.id,
                  texto: `${c.nombre} ${c.apellido}`,
                  detalle: c.telefono ?? undefined,
                }))}
                accion={{ texto: '+ Nuevo cliente…', onSeleccionar: () => setModalCliente(true) }}
                disabled={enviando}
              />
              <Autocompletar
                label="Equipo *"
                valor={equipoId}
                onChange={setEquipoId}
                placeholder={
                  !clienteId
                    ? 'Primero elegí el cliente'
                    : equiposDelCliente.length === 0
                      ? 'Sin equipos — creá uno'
                      : 'Buscá por tipo, marca, modelo o IMEI…'
                }
                textoSinResultados="Ningún equipo del cliente coincide."
                disabled={!clienteId || enviando}
                opciones={equiposDelCliente.map((eq) => ({
                  valor: eq.id,
                  texto:
                    [eq.tipo, eq.marca, eq.modelo].filter(Boolean).join(' ') ||
                    `Equipo #${eq.id}`,
                  detalle: eq.imei ? `IMEI ${eq.imei}` : undefined,
                }))}
                accion={{ texto: '+ Nuevo equipo…', onSeleccionar: () => setModalEquipo(true) }}
              />
            </div>

            {/* Responsable: solo usuarios con rol Técnico */}
            {tecnicos.length > 0 ? (
              <Autocompletar
                label="Técnico responsable *"
                valor={usuarioId}
                onChange={setUsuarioId}
                placeholder="Buscá un técnico…"
                textoSinResultados="Ningún técnico coincide."
                opciones={tecnicos.map((t) => ({ valor: t.id, texto: t.nombre, detalle: t.email }))}
                disabled={enviando}
              />
            ) : (
              <div className="rounded-lg border border-aviso/30 bg-aviso/10 px-3 py-2 text-sm text-aviso">
                No hay técnicos activos. Un administrador tiene que dar de alta
                un usuario con rol Técnico para poder asignar la orden.
              </div>
            )}

            <TextArea
              label="Problema reportado *"
              maxLength={1000}
              valor={problema}
              onChange={setProblema}
              placeholder="Qué falla, cuándo empezó, cómo se reproduce…"
              disabled={enviando}
            />

            <Input
              type="date"
              label="Fecha estimada de entrega"
              min={hoyISO()}
              valor={fechaEstimada}
              onChange={setFechaEstimada}
              disabled={enviando}
            />

            <TextArea
              label="Observaciones internas"
              maxLength={10000}
              valor={observaciones}
              onChange={setObservaciones}
              placeholder="Notas para el taller (opcional)…"
              disabled={enviando}
            />

            {errorBackend && (
              <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
                {errorBackend}
              </p>
            )}
            {errorLocal && (
              <p className="rounded-lg border border-aviso/30 bg-aviso/10 px-3 py-2 text-sm text-aviso">
                {errorLocal}
              </p>
            )}

            <div className="mt-2 flex justify-end gap-3">
              <Button
                type="button"
                variante="ghost"
                onClick={() => router.push('/ordenes')}
                disabled={enviando}
              >
                Cancelar
              </Button>
              <Button type="submit" loading={enviando}>
                Crear orden
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Alta rápida: el MISMO form de /clientes/nuevo y /equipos/nuevo.
          Modal no renderiza nada al estar cerrado → los forms se
          remontan en cada apertura y toman el cliente vigente. */}
      <Modal
        abierto={modalCliente}
        onCerrar={() => setModalCliente(false)}
        titulo="Nuevo cliente"
      >
        <ClienteForm
          onGuardar={crearCliente}
          onCancelar={() => setModalCliente(false)}
        />
      </Modal>

      <Modal
        abierto={modalEquipo}
        onCerrar={() => setModalEquipo(false)}
        titulo="Nuevo equipo"
      >
        <EquipoForm
          clientes={clientes}
          clienteIdInicial={clienteId ? Number(clienteId) : undefined}
          onGuardar={crearEquipo}
          onCancelar={() => setModalEquipo(false)}
        />
      </Modal>
    </div>
  );
}
