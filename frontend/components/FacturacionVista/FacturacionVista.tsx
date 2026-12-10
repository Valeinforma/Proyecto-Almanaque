'use client';

// ============================================================
// components/FacturacionVista/FacturacionVista.tsx — /facturacion
// ------------------------------------------------------------
// Dos pestañas:
//   · Por facturar → órdenes Listas o Entregadas sin factura
//     vigente. Botón "Facturar".
//   · Facturas     → emitidas y anuladas, con búsqueda y filtro.
// Arriba, el estado de la caja: sin caja abierta no se puede
// facturar (los cobros se registran en ella).
// ============================================================

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Receipt, Wallet, FileText, AlertTriangle } from 'lucide-react';
import Button from '@/components/Button/Button';
import Modal from '@/components/Modal/Modal';
import { Badge, EstadoBadge } from '@/components/Badge/Badge';
import Buscador from '@/components/Buscador/Buscador';
import Cargando from '@/components/Cargando/Cargando';
import ErrorCarga from '@/components/ErrorCarga/ErrorCarga';
import ListaVacia from '@/components/ListaVacia/ListaVacia';
import AccesoRestringido from '@/components/AccesoRestringido/AccesoRestringido';
import FacturaForm from '@/components/FacturaForm/FacturaForm';
import type { OrdenAFacturar } from '@/components/FacturaForm/FacturaForm';
import useFacturasApi from '@/hooks/useFacturasApi';
import useCajaApi from '@/hooks/useCajaApi';
import { useSesion } from '@/lib/auth';
import { formatearFechaHora, formatearFecha, formatearPesos } from '@/lib/formato';
import { ETIQUETAS_METODO } from '@/types/facturacion';
import type { EstadoOrden } from '@/types/estados';
import type { EstadoFactura, IFacturaInput } from '@/interfaces/IFacturacion';

type Pestana = 'pendientes' | 'facturas';

export default function FacturacionVista() {
  const sesion = useSesion();
  const puedeFacturar = sesion?.rol === 'Admin' || sesion?.rol === 'Recepcion';

  if (!puedeFacturar) {
    return <AccesoRestringido mensaje="Facturación es solo para Administración y Recepción." />;
  }
  return <Facturacion />;
}

function Facturacion() {
  const router = useRouter();
  const { facturas, pendientes, cargando, error, obtener, emitirFactura } = useFacturasApi();
  const { actual: caja, cargando: cargandoCaja } = useCajaApi();

  const [pestana, setPestana] = useState<Pestana>('pendientes');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<EstadoFactura | 'Todas'>('Todas');
  const [aFacturar, setAFacturar] = useState<OrdenAFacturar | null>(null);

  if (cargando || cargandoCaja) return <Cargando />;

  if (error) {
    return (
      <ErrorCarga
        mensaje="No se pudo cargar la facturación."
        error={error}
        onReintentar={obtener}
      />
    );
  }

  const termino = busqueda.trim().toLowerCase();

  const pendientesVisibles = pendientes.filter(
    (o) =>
      !termino ||
      o.numeroOrden.toLowerCase().includes(termino) ||
      o.clienteNombre.toLowerCase().includes(termino) ||
      (o.equipo ?? '').toLowerCase().includes(termino)
  );

  const facturasVisibles = facturas.filter(
    (f) =>
      (filtroEstado === 'Todas' || f.estado === filtroEstado) &&
      (!termino ||
        f.numero.toLowerCase().includes(termino) ||
        f.clienteNombre.toLowerCase().includes(termino) ||
        f.ordenNumero.toLowerCase().includes(termino))
  );

  const totalPendiente = pendientes.reduce((acc, o) => acc + o.costo, 0);

  async function emitir(datos: IFacturaInput) {
    const nueva = await emitirFactura(datos);
    setAFacturar(null);
    router.push(`/facturacion/${nueva.id}`);
  }

  return (
    <div className="mx-auto max-w-6xl">
      {/* Estado de la caja */}
      {caja ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-exito/30 bg-exito/10 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-texto">
            <Wallet className="size-4 text-exito" />
            Caja #{caja.resumen.id} abierta · ingresos{' '}
            <strong>{formatearPesos(caja.resumen.totalIngresos)}</strong>
          </p>
          <Link href="/caja" className="text-sm text-exito hover:underline">
            Ver caja →
          </Link>
        </div>
      ) : (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-aviso/30 bg-aviso/10 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-texto">
            <AlertTriangle className="size-4 text-aviso" />
            No hay caja abierta: abrila para poder facturar.
          </p>
          <Link href="/caja">
            <Button tamano="sm">Abrir caja</Button>
          </Link>
        </div>
      )}

      {/* Pestañas + buscador */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-lg border border-white/10 bg-panel p-1">
          <BotonPestana activa={pestana === 'pendientes'} onClick={() => setPestana('pendientes')}>
            <Receipt className="size-4" />
            Por facturar
            <span className="rounded-full bg-white/10 px-1.5 text-xs">{pendientes.length}</span>
          </BotonPestana>
          <BotonPestana activa={pestana === 'facturas'} onClick={() => setPestana('facturas')}>
            <FileText className="size-4" />
            Facturas
            <span className="rounded-full bg-white/10 px-1.5 text-xs">{facturas.length}</span>
          </BotonPestana>
        </div>

        <Buscador
          valor={busqueda}
          onCambio={setBusqueda}
          placeholder={
            pestana === 'pendientes'
              ? 'Buscar por orden, cliente o equipo…'
              : 'Buscar por N° de factura, cliente u orden…'
          }
        />
      </div>

      {pestana === 'pendientes' ? (
        <>
          <p className="mb-3 text-sm text-texto-2">
            Órdenes terminadas sin facturar:{' '}
            <span className="font-semibold text-texto">{formatearPesos(totalPendiente)}</span>
          </p>

          {pendientesVisibles.length === 0 ? (
            <ListaVacia
              texto={
                termino
                  ? `Ninguna orden coincide con "${busqueda}".`
                  : 'No hay órdenes listas o entregadas pendientes de facturar.'
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-panel">
              <table className="w-full text-sm">
                <thead className="border-b border-white/10 text-left text-xs text-texto-2">
                  <tr>
                    <th className="px-4 py-3 font-medium">Orden</th>
                    <th className="px-4 py-3 font-medium">Cliente / equipo</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 font-medium">Ingreso</th>
                    <th className="px-4 py-3 text-right font-medium">Importe</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pendientesVisibles.map((o) => (
                    <tr key={o.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <Link
                          href={`/ordenes/${o.numeroOrden}`}
                          className="font-mono text-primario hover:underline"
                        >
                          {o.numeroOrden}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-texto">{o.clienteNombre}</p>
                        <p className="text-xs text-texto-2">{o.equipo || '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <EstadoBadge estado={o.estado as EstadoOrden} />
                      </td>
                      <td className="px-4 py-3 text-texto-2">{formatearFecha(o.fechaIngreso)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-texto">
                        {formatearPesos(o.costo)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          tamano="sm"
                          disabled={!caja}
                          title={!caja ? 'Abrí la caja para facturar' : undefined}
                          onClick={() => setAFacturar(o)}
                        >
                          <Receipt className="size-4" />
                          Facturar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mb-3 flex gap-2">
            {(['Todas', 'Emitida', 'Anulada'] as const).map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setFiltroEstado(e)}
                className={`cursor-pointer rounded-full border px-3 py-1 text-xs transition-colors ${
                  filtroEstado === e
                    ? 'border-primario/40 bg-primario/10 text-primario'
                    : 'border-white/10 text-texto-2 hover:text-texto'
                }`}
              >
                {e === 'Todas' ? 'Todas' : e === 'Emitida' ? 'Emitidas' : 'Anuladas'}
              </button>
            ))}
          </div>

          {facturasVisibles.length === 0 ? (
            <ListaVacia
              texto={
                termino ? `Ninguna factura coincide con "${busqueda}".` : 'Todavía no hay facturas.'
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-panel">
              <table className="w-full text-sm">
                <thead className="border-b border-white/10 text-left text-xs text-texto-2">
                  <tr>
                    <th className="px-4 py-3 font-medium">Factura</th>
                    <th className="px-4 py-3 font-medium">Fecha</th>
                    <th className="px-4 py-3 font-medium">Cliente</th>
                    <th className="px-4 py-3 font-medium">Orden</th>
                    <th className="px-4 py-3 font-medium">Pago</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {facturasVisibles.map((f) => (
                    <tr
                      key={f.id}
                      onClick={() => router.push(`/facturacion/${f.id}`)}
                      className="cursor-pointer hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3">
                        <Link
                          href={`/facturacion/${f.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-primario hover:underline"
                        >
                          {f.numero}
                        </Link>
                        <span className="ml-2 text-xs text-texto-2">({f.tipo})</span>
                      </td>
                      <td className="px-4 py-3 text-texto-2">{formatearFechaHora(f.fecha)}</td>
                      <td className="px-4 py-3 text-texto">{f.clienteNombre}</td>
                      <td className="px-4 py-3 font-mono text-xs text-texto-2">{f.ordenNumero}</td>
                      <td className="px-4 py-3 text-xs text-texto-2">
                        {f.pagos.map((p) => ETIQUETAS_METODO[p.metodoPago]).join(' + ')}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold ${
                          f.estado === 'Anulada' ? 'text-texto-2 line-through' : 'text-texto'
                        }`}
                      >
                        {formatearPesos(f.total)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tono={f.estado === 'Emitida' ? 'exito' : 'error'}>{f.estado}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <Modal
        abierto={aFacturar !== null}
        onCerrar={() => setAFacturar(null)}
        titulo="Facturar orden"
      >
        {aFacturar && (
          <FacturaForm
            orden={aFacturar}
            onEmitir={emitir}
            onCancelar={() => setAFacturar(null)}
          />
        )}
      </Modal>
    </div>
  );
}

function BotonPestana({
  activa,
  onClick,
  children,
}: {
  activa: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors ${
        activa ? 'bg-primario/10 font-medium text-primario' : 'text-texto-2 hover:text-texto'
      }`}
    >
      {children}
    </button>
  );
}
