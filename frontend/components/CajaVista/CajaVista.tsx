'use client';

// ============================================================
// components/CajaVista/CajaVista.tsx — /caja
// ------------------------------------------------------------
// Ciclo de la caja del taller:
//   1. ABRIR con el efectivo inicial del cajón.
//   2. Durante el turno: los cobros de facturas entran solos;
//      se pueden registrar ingresos/egresos manuales.
//   3. CERRAR con el arqueo: se cuenta el efectivo y se compara
//      con el esperado (saldo inicial + ingresos − egresos en
//      efectivo). La diferencia queda guardada.
// Abajo, el historial de cajas cerradas con su detalle.
// ============================================================

import { useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  Plus,
  Lock,
  LockOpen,
} from 'lucide-react';
import Button from '@/components/Button/Button';
import CampoDinero from '@/components/CampoDinero/CampoDinero';
import Input from '@/components/Input/Input';
import { MENSAJE_MONTO_INVALIDO, parsearMonto } from '@/lib/dinero';
import Modal from '@/components/Modal/Modal';
import Select from '@/components/Select/Select';
import TextArea from '@/components/TextArea/TextArea';
import StatCard from '@/components/StatCard/StatCard';
import { Badge } from '@/components/Badge/Badge';
import Cargando from '@/components/Cargando/Cargando';
import ErrorCarga from '@/components/ErrorCarga/ErrorCarga';
import ListaVacia from '@/components/ListaVacia/ListaVacia';
import AccesoRestringido from '@/components/AccesoRestringido/AccesoRestringido';
import Paginador from '@/components/Paginador/Paginador';
import useCajaApi from '@/hooks/useCajaApi';
import useMovimientosCaja from '@/hooks/useMovimientosCaja';
import { useSesion } from '@/lib/auth';
import { formatearFechaHora, formatearPesos } from '@/lib/formato';
import { ETIQUETAS_METODO, METODOS_PAGO } from '@/types/facturacion';
import type {
  ICajaDetalle,
  IMovimientoCaja,
  IMovimientoCajaInput,
  MetodoPago,
  TipoMovimientoCaja,
} from '@/interfaces/IFacturacion';

export default function CajaVista() {
  const sesion = useSesion();
  if (sesion?.rol !== 'Admin' && sesion?.rol !== 'Recepcion') {
    return <AccesoRestringido mensaje="La caja es solo para Administración y Recepción." />;
  }
  return <Caja />;
}

function Caja() {
  const {
    actual,
    historial,
    cargandoHistorial,
    errorHistorial,
    irAPaginaHistorial,
    cargando,
    error,
    obtener,
    abrirCaja,
    cerrarCaja,
    registrarMovimiento,
    obtenerCaja,
  } = useCajaApi();

  const [modalMovimiento, setModalMovimiento] = useState(false);
  const [modalCierre, setModalCierre] = useState(false);
  const [detalle, setDetalle] = useState<ICajaDetalle | null>(null);

  if (cargando) return <Cargando />;
  if (error) {
    return <ErrorCarga mensaje="No se pudo cargar la caja." error={error} onReintentar={obtener} />;
  }

  const cerradas = historial?.items ?? [];

  async function verDetalle(id: number) {
    setDetalle(await obtenerCaja(id));
  }

  async function cerrar(monto: number, obs: string | null) {
    const cerrada = await cerrarCaja(monto, obs);
    setModalCierre(false);
    setDetalle(cerrada); // muestra el arqueo recién hecho
  }

  return (
    <div className="mx-auto max-w-6xl">
      {actual ? (
        <>
          {/* Encabezado de la caja abierta */}
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/10 bg-panel p-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-texto">Caja #{actual.resumen.id}</h2>
                <Badge tono="exito">
                  <LockOpen className="size-3" />
                  Abierta
                </Badge>
              </div>
              <p className="mt-1 text-sm text-texto-2">
                Abierta por {actual.resumen.usuarioApertura} el{' '}
                {formatearFechaHora(actual.resumen.fechaApertura)}
              </p>
              {actual.observaciones && (
                <p className="mt-1 text-xs text-texto-2">{actual.observaciones}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variante="secondary" onClick={() => setModalMovimiento(true)}>
                <Plus className="size-4" />
                Movimiento
              </Button>
              <Button variante="danger" onClick={() => setModalCierre(true)}>
                <Lock className="size-4" />
                Cerrar caja
              </Button>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              titulo="Saldo inicial"
              valor={formatearPesos(actual.resumen.saldoInicial)}
              Icono={Wallet}
              tono="primario"
            />
            <StatCard
              titulo="Ingresos"
              valor={formatearPesos(actual.resumen.totalIngresos)}
              Icono={ArrowDownCircle}
              tono="exito"
              detalle="todos los medios"
            />
            <StatCard
              titulo="Egresos"
              valor={formatearPesos(actual.resumen.totalEgresos)}
              Icono={ArrowUpCircle}
              tono="reparacion"
              detalle="todos los medios"
            />
            <StatCard
              titulo="Efectivo en caja"
              valor={formatearPesos(actual.resumen.efectivoEsperado)}
              Icono={Banknote}
              tono="aviso"
              detalle="esperado en el cajón"
            />
          </div>

          {/* La key vuelve a la página 1 cuando entra un movimiento. */}
          <DetalleCaja
            key={`${actual.resumen.id}-${actual.resumen.cantidadMovimientos}`}
            detalle={actual}
          />
        </>
      ) : (
        <AbrirCaja onAbrir={abrirCaja} />
      )}

      {/* Historial */}
      <h3 className="mb-3 mt-8 text-sm font-semibold text-texto">Historial de cajas</h3>
      {cerradas.length === 0 ? (
        <ListaVacia texto="Todavía no hay cajas cerradas." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-panel">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10 text-left text-xs text-texto-2">
              <tr>
                <th className="px-4 py-3 font-medium">Caja</th>
                <th className="px-4 py-3 font-medium">Apertura</th>
                <th className="px-4 py-3 font-medium">Cierre</th>
                <th className="px-4 py-3 text-right font-medium">Ingresos</th>
                <th className="px-4 py-3 text-right font-medium">Egresos</th>
                <th className="px-4 py-3 text-right font-medium">Esperado</th>
                <th className="px-4 py-3 text-right font-medium">Contado</th>
                <th className="px-4 py-3 text-right font-medium">Diferencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {cerradas.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => verDetalle(c.id)}
                  className="cursor-pointer hover:bg-white/[0.03]"
                >
                  <td className="px-4 py-3 font-mono text-primario">#{c.id}</td>
                  <td className="px-4 py-3 text-texto-2">
                    {formatearFechaHora(c.fechaApertura)}
                    <p className="text-xs">{c.usuarioApertura}</p>
                  </td>
                  <td className="px-4 py-3 text-texto-2">
                    {formatearFechaHora(c.fechaCierre)}
                    <p className="text-xs">{c.usuarioCierre}</p>
                  </td>
                  <td className="px-4 py-3 text-right text-exito">
                    {formatearPesos(c.totalIngresos)}
                  </td>
                  <td className="px-4 py-3 text-right text-estado-reparacion">
                    {formatearPesos(c.totalEgresos)}
                  </td>
                  <td className="px-4 py-3 text-right text-texto">
                    {formatearPesos(c.efectivoEsperado)}
                  </td>
                  <td className="px-4 py-3 text-right text-texto">
                    {c.montoContado === null ? '—' : formatearPesos(c.montoContado)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Diferencia valor={c.diferencia} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {errorHistorial && (
        <p className="mt-3 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {errorHistorial}
        </p>
      )}
      {historial && (
        <Paginador
          pagina={historial.pagina}
          totalPaginas={historial.totalPaginas}
          total={historial.total}
          porPagina={historial.porPagina}
          deshabilitado={cargandoHistorial}
          onCambiar={irAPaginaHistorial}
        />
      )}

      {/* Modales */}
      <Modal
        abierto={modalMovimiento}
        onCerrar={() => setModalMovimiento(false)}
        titulo="Registrar movimiento"
      >
        <MovimientoForm
          onGuardar={async (datos) => {
            await registrarMovimiento(datos);
            setModalMovimiento(false);
          }}
          onCancelar={() => setModalMovimiento(false)}
        />
      </Modal>

      <Modal abierto={modalCierre} onCerrar={() => setModalCierre(false)} titulo="Cerrar caja">
        {actual && (
          <CerrarCajaForm
            esperado={actual.resumen.efectivoEsperado}
            onCerrar={cerrar}
            onCancelar={() => setModalCierre(false)}
          />
        )}
      </Modal>

      <Modal
        abierto={detalle !== null}
        onCerrar={() => setDetalle(null)}
        titulo={detalle ? `Caja #${detalle.resumen.id} · Resumen del cierre` : ''}
      >
        {detalle && (
          <div className="max-h-[70vh] overflow-y-auto pr-1">
            <ResumenCierre detalle={detalle} />

            <h4 className="mb-2 text-sm font-semibold text-texto">Arqueo del efectivo</h4>
            <dl className="mb-4 grid grid-cols-2 gap-2 rounded-lg bg-panel-2 p-3 text-sm">
              <dt className="text-texto-2">Saldo inicial</dt>
              <dd className="text-right text-texto">{formatearPesos(detalle.resumen.saldoInicial)}</dd>
              <dt className="text-texto-2">Efectivo esperado</dt>
              <dd className="text-right text-texto">
                {formatearPesos(detalle.resumen.efectivoEsperado)}
              </dd>
              <dt className="text-texto-2">Contado</dt>
              <dd className="text-right text-texto">
                {detalle.resumen.montoContado === null
                  ? '—'
                  : formatearPesos(detalle.resumen.montoContado)}
              </dd>
              <dt className="text-texto-2">Diferencia</dt>
              <dd className="text-right">
                <Diferencia valor={detalle.resumen.diferencia} />
              </dd>
            </dl>
            {detalle.observacionesCierre && (
              <p className="mb-3 text-xs text-texto-2">Cierre: {detalle.observacionesCierre}</p>
            )}
            <DetalleCaja key={detalle.resumen.id} detalle={detalle} compacto />
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------- piezas ----------

function Diferencia({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-texto-2">—</span>;
  if (Math.abs(valor) < 0.01) return <span className="text-exito">Sin diferencia</span>;
  return (
    <span className={valor > 0 ? 'text-aviso' : 'text-error'}>
      {valor > 0 ? 'Sobrante ' : 'Faltante '}
      {formatearPesos(Math.abs(valor))}
    </span>
  );
}

// Cuánto dejó la caja: ingresos − egresos, en total y por medio de
// pago. El saldo inicial no cuenta (ya estaba en el cajón).
function ResumenCierre({ detalle }: { detalle: ICajaDetalle }) {
  const { totalIngresos, totalEgresos } = detalle.resumen;

  return (
    <section className="mb-4">
      <div className="rounded-lg border border-exito/30 bg-exito/10 p-4 text-center">
        <p className="text-xs font-medium uppercase tracking-wide text-texto-2">Total ganado</p>
        <p className="mt-1 text-2xl font-semibold text-texto">
          {formatearPesos(totalIngresos - totalEgresos)}
        </p>
        <p className="mt-1 text-xs text-texto-2">
          Ingresos {formatearPesos(totalIngresos)} · Egresos {formatearPesos(totalEgresos)}
        </p>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
        <table className="w-full text-sm">
          <thead className="border-b border-white/10 text-left text-xs text-texto-2">
            <tr>
              <th className="px-3 py-2 font-medium">Medio de pago</th>
              <th className="px-3 py-2 text-right font-medium">Ingresos</th>
              <th className="px-3 py-2 text-right font-medium">Egresos</th>
              <th className="px-3 py-2 text-right font-medium">Ganado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {detalle.totalesPorMetodo.map((t) => (
              <tr key={t.metodoPago}>
                <td className="px-3 py-2 text-texto">{ETIQUETAS_METODO[t.metodoPago]}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right text-texto-2">
                  {formatearPesos(t.ingresos)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right text-texto-2">
                  {formatearPesos(t.egresos)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-semibold text-texto">
                  {formatearPesos(t.neto)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DetalleCaja({ detalle, compacto = false }: { detalle: ICajaDetalle; compacto?: boolean }) {
  const totales = detalle.totalesPorMetodo.filter((t) => t.ingresos > 0 || t.egresos > 0);

  return (
    <div className={compacto ? 'flex flex-col gap-4' : 'grid grid-cols-1 gap-4 lg:grid-cols-3'}>
      {/* Totales por medio de pago (en el modal van en ResumenCierre) */}
      <div className={compacto ? 'hidden' : 'rounded-xl border border-white/10 bg-panel p-4'}>
        <h4 className="mb-2 text-sm font-semibold text-texto">Por medio de pago</h4>
        {totales.length === 0 ? (
          <p className="text-sm text-texto-2">Sin movimientos todavía.</p>
        ) : (
          <ul className="divide-y divide-white/5 text-sm">
            {totales.map((t) => (
              <li key={t.metodoPago} className="py-2">
                <div className="flex justify-between">
                  <span className="text-texto">{ETIQUETAS_METODO[t.metodoPago]}</span>
                  <span className="font-semibold text-texto">{formatearPesos(t.neto)}</span>
                </div>
                <p className="text-xs text-texto-2">
                  +{formatearPesos(t.ingresos)} · −{formatearPesos(t.egresos)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Movimientos */}
      <div
        className={`rounded-xl border border-white/10 bg-panel p-4 ${compacto ? '' : 'lg:col-span-2'}`}
      >
        <h4 className="mb-2 text-sm font-semibold text-texto">
          Movimientos ({detalle.resumen.cantidadMovimientos})
        </h4>
        <ListaMovimientos cajaId={detalle.resumen.id} />
      </div>
    </div>
  );
}

function ListaMovimientos({ cajaId }: { cajaId: number }) {
  const { datos, cargando, error, irAPagina, reintentar } = useMovimientosCaja(cajaId);

  return (
    <>
      {error && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          <span>{error}</span>
          <Button variante="secondary" tamano="sm" onClick={reintentar}>
            Reintentar
          </Button>
        </div>
      )}
      {datos === null ? (
        !error && <p className="text-sm text-texto-2">Cargando movimientos…</p>
      ) : datos.total === 0 ? (
        <p className="text-sm text-texto-2">Sin movimientos todavía.</p>
      ) : (
        <>
          <ul
            aria-busy={cargando}
            className={`divide-y divide-white/5 text-sm transition-opacity ${cargando ? 'opacity-50' : ''}`}
          >
            {datos.items.map((m) => (
              <FilaMovimiento key={m.id} m={m} />
            ))}
          </ul>
          <Paginador
            pagina={datos.pagina}
            totalPaginas={datos.totalPaginas}
            total={datos.total}
            porPagina={datos.porPagina}
            deshabilitado={cargando}
            onCambiar={irAPagina}
          />
        </>
      )}
    </>
  );
}

function FilaMovimiento({ m }: { m: IMovimientoCaja }) {
  const ingreso = m.tipo === 'Ingreso';
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-texto">
          {m.facturaId ? (
            <Link href={`/facturacion/${m.facturaId}`} className="hover:text-primario hover:underline">
              {m.descripcion}
            </Link>
          ) : (
            m.descripcion
          )}
        </p>
        <p className="text-xs text-texto-2">
          {formatearFechaHora(m.fecha)} · {ETIQUETAS_METODO[m.metodoPago]} · {m.usuarioNombre}
        </p>
      </div>
      <span
        className={`whitespace-nowrap font-semibold ${ingreso ? 'text-exito' : 'text-estado-reparacion'}`}
      >
        {ingreso ? '+' : '−'}
        {formatearPesos(m.monto)}
      </span>
    </li>
  );
}

// ---------- formularios ----------

// Mismo tope que valida el backend.
const MONTO_MAXIMO = 999999999;

function AbrirCaja({
  onAbrir,
}: {
  onAbrir: (saldo: number, obs: string | null) => Promise<void>;
}) {
  const [saldo, setSaldo] = useState('');
  const [obs, setObs] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const monto = saldo.trim() ? parsearMonto(saldo) : 0;
    if (monto === null) {
      setError(MENSAJE_MONTO_INVALIDO);
      return;
    }
    if (monto < 0 || monto > MONTO_MAXIMO) {
      setError('El saldo inicial debe estar entre 0 y 999.999.999.');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await onAbrir(monto, obs.trim() || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir la caja');
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-white/10 bg-panel p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="rounded-lg bg-primario/10 p-2 text-primario ring-1 ring-primario/25">
          <Wallet className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold text-texto">No hay caja abierta</h2>
          <p className="text-xs text-texto-2">Abrila para empezar a cobrar y facturar.</p>
        </div>
      </div>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <CampoDinero
          label="Efectivo inicial en el cajón ($)"
          valor={saldo}
          onChange={setSaldo}
          placeholder="0"
          disabled={enviando}
          autoFocus
        />
        <TextArea
          label="Observaciones"
          maxLength={500}
          valor={obs}
          onChange={setObs}
          placeholder="Opcional…"
          disabled={enviando}
        />
        {error && (
          <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
            {error}
          </p>
        )}
        <Button type="submit" loading={enviando}>
          <LockOpen className="size-4" />
          Abrir caja
        </Button>
      </form>
    </div>
  );
}

function MovimientoForm({
  onGuardar,
  onCancelar,
}: {
  onGuardar: (datos: IMovimientoCajaInput) => Promise<void>;
  onCancelar: () => void;
}) {
  // Los egresos son solo del Admin (el backend lo exige).
  const esAdmin = useSesion()?.rol === 'Admin';
  const [tipo, setTipo] = useState<TipoMovimientoCaja>(esAdmin ? 'Egreso' : 'Ingreso');
  const [metodo, setMetodo] = useState<MetodoPago>('Efectivo');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const importe = parsearMonto(monto);
    if (importe === null) {
      setError(MENSAJE_MONTO_INVALIDO);
      return;
    }
    if (importe <= 0 || importe > MONTO_MAXIMO) {
      setError('El monto debe ser mayor a 0 y como máximo 999.999.999.');
      return;
    }
    if (!descripcion.trim()) {
      setError('Contá en qué consiste el movimiento.');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await onGuardar({
        tipo,
        metodoPago: metodo,
        monto: importe,
        descripcion: descripcion.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Select
          label="Tipo"
          valor={tipo}
          onChange={(v) => setTipo(v as TipoMovimientoCaja)}
          opciones={[
            ...(esAdmin ? [{ valor: 'Egreso', texto: 'Egreso (sale dinero)' }] : []),
            { valor: 'Ingreso', texto: 'Ingreso (entra dinero)' },
          ]}
          disabled={enviando}
        />
        <Select
          label="Medio"
          valor={metodo}
          onChange={(v) => setMetodo(v as MetodoPago)}
          opciones={METODOS_PAGO.map((m) => ({ valor: m, texto: ETIQUETAS_METODO[m] }))}
          disabled={enviando}
        />
      </div>
      <CampoDinero
        label="Monto ($) *"
        valor={monto}
        onChange={setMonto}
        disabled={enviando}
      />
      <Input
        label="Descripción *"
        valor={descripcion}
        onChange={setDescripcion}
        placeholder="Ej.: compra de estaño, retiro para depósito…"
        maxLength={300}
        disabled={enviando}
      />
      {error && (
        <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <Button type="button" variante="ghost" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" loading={enviando}>
          Registrar
        </Button>
      </div>
    </form>
  );
}

function CerrarCajaForm({
  esperado,
  onCerrar,
  onCancelar,
}: {
  esperado: number;
  onCerrar: (monto: number, obs: string | null) => Promise<void>;
  onCancelar: () => void;
}) {
  const [contado, setContado] = useState('');
  const [obs, setObs] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const contadoNum = parsearMonto(contado);
  const diferencia =
    contadoNum === null ? null : Math.round((contadoNum - esperado) * 100) / 100;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!contado.trim()) {
      setError('Ingresá el efectivo que contaste en el cajón.');
      return;
    }
    if (contadoNum === null) {
      setError(MENSAJE_MONTO_INVALIDO);
      return;
    }
    if (contadoNum < 0 || contadoNum > MONTO_MAXIMO) {
      setError('El efectivo contado debe estar entre 0 y 999.999.999.');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await onCerrar(contadoNum, obs.trim() || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cerrar la caja');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <p className="text-sm text-texto-2">
        Contá el efectivo del cajón. Según los movimientos debería haber{' '}
        <strong className="text-texto">{formatearPesos(esperado)}</strong>.
      </p>
      <CampoDinero
        label="Efectivo contado ($) *"
        valor={contado}
        onChange={setContado}
        placeholder="27.500"
        disabled={enviando}
        autoFocus
      />
      {diferencia !== null && (
        <p className="text-sm">
          <Diferencia valor={diferencia} />
        </p>
      )}
      <TextArea
        label="Observaciones del cierre"
        maxLength={500}
        valor={obs}
        onChange={setObs}
        placeholder={diferencia ? 'Explicá la diferencia (opcional)…' : 'Opcional…'}
        disabled={enviando}
      />
      {error && (
        <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <Button type="button" variante="ghost" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" variante="danger" loading={enviando}>
          <Lock className="size-4" />
          Cerrar caja
        </Button>
      </div>
    </form>
  );
}
