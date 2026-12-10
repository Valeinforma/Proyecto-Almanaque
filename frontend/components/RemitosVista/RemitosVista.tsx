'use client';

// ============================================================
// components/RemitosVista/RemitosVista.tsx — /remitos
// ------------------------------------------------------------
// Dos pestañas: "Sin remito" (órdenes remitibles, botón Emitir) y
// "Remitos" (emitidos y anulados). El remito no factura ni toca
// la caja: es solo el comprobante de entrega.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Truck } from 'lucide-react';
import Button from '@/components/Button/Button';
import Modal from '@/components/Modal/Modal';
import Input from '@/components/Input/Input';
import TextArea from '@/components/TextArea/TextArea';
import { Badge, EstadoBadge } from '@/components/Badge/Badge';
import Buscador from '@/components/Buscador/Buscador';
import Cargando from '@/components/Cargando/Cargando';
import ErrorCarga from '@/components/ErrorCarga/ErrorCarga';
import ListaVacia from '@/components/ListaVacia/ListaVacia';
import { api } from '@/lib/api';
import { formatearFecha, formatearFechaHora, formatearPesos } from '@/lib/formato';
import type { EstadoOrden } from '@/types/estados';
import type { IOrdenRemitible, IRemito } from '@/interfaces/IRemito';

type Pestana = 'pendientes' | 'remitos';

export default function RemitosVista() {
  const router = useRouter();
  const [remitos, setRemitos] = useState<IRemito[]>([]);
  const [pendientes, setPendientes] = useState<IOrdenRemitible[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pestana, setPestana] = useState<Pestana>('pendientes');
  const [busqueda, setBusqueda] = useState('');
  const [aEmitir, setAEmitir] = useState<IOrdenRemitible | null>(null);
  const [documento, setDocumento] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [errorEmitir, setErrorEmitir] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    return Promise.all([
      api.get<IRemito[]>('/remitos'),
      api.get<IOrdenRemitible[]>('/remitos/pendientes'),
    ])
      .then(([r, p]) => {
        setRemitos(r);
        setPendientes(p);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error al cargar'))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (cargando) return <Cargando />;
  if (error) {
    return <ErrorCarga mensaje="No se pudieron cargar los remitos." error={error} onReintentar={cargar} />;
  }

  const t = busqueda.trim().toLowerCase();
  const pendientesVisibles = pendientes.filter(
    (o) =>
      !t ||
      o.numeroOrden.toLowerCase().includes(t) ||
      o.cliente.toLowerCase().includes(t) ||
      o.equipo.toLowerCase().includes(t)
  );
  const remitosVisibles = remitos.filter(
    (r) =>
      !t ||
      r.numero.toLowerCase().includes(t) ||
      r.clienteNombre.toLowerCase().includes(t) ||
      r.ordenNumero.toLowerCase().includes(t)
  );

  function abrirEmision(o: IOrdenRemitible) {
    setAEmitir(o);
    setDocumento('');
    setObservaciones('');
    setErrorEmitir(null);
  }

  async function emitir() {
    if (!aEmitir) return;
    setEnviando(true);
    setErrorEmitir(null);
    try {
      const nuevo = await api.post<IRemito>('/remitos', {
        ordenId: aEmitir.id,
        clienteDocumento: documento.trim() || null,
        observaciones: observaciones.trim() || null,
      });
      setAEmitir(null);
      router.push(`/remitos/${nuevo.id}`);
    } catch (err) {
      setErrorEmitir(err instanceof Error ? err.message : 'No se pudo emitir el remito');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {(['pendientes', 'remitos'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPestana(p)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                pestana === p
                  ? 'border-primario bg-primario/15 text-primario'
                  : 'border-white/10 text-texto-2 hover:text-texto'
              }`}
            >
              {p === 'pendientes' ? `Sin remito (${pendientes.length})` : `Remitos (${remitos.length})`}
            </button>
          ))}
        </div>
        <Buscador valor={busqueda} onCambio={setBusqueda} placeholder="Buscar orden, cliente o remito…" />
      </div>

      {pestana === 'pendientes' ? (
        pendientesVisibles.length === 0 ? (
          <ListaVacia texto="No hay órdenes listas o entregadas sin remito." />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pendientesVisibles.map((o) => (
              <div key={o.id} className="rounded-xl border border-white/10 bg-panel p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/ordenes/${o.numeroOrden}`} className="font-mono text-sm font-semibold text-primario hover:underline">
                    {o.numeroOrden}
                  </Link>
                  <EstadoBadge estado={o.estado as EstadoOrden} />
                </div>
                <p className="mt-1 text-sm text-texto">{o.cliente}</p>
                <p className="text-xs text-texto-2">{o.equipo || 'Equipo sin datos'}</p>
                <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2">
                  <span className="text-xs text-texto-2">
                    {formatearFecha(o.fechaIngreso)} · {o.lineas} línea(s)
                    {o.costo > 0 && ` · ${formatearPesos(o.costo)}`}
                  </span>
                  <Button tamano="sm" onClick={() => abrirEmision(o)}>
                    <Truck className="size-4" />
                    Emitir remito
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : remitosVisibles.length === 0 ? (
        <ListaVacia texto="Todavía no hay remitos emitidos." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-panel">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-texto-2">
              <tr>
                <th className="p-3 font-medium">Remito</th>
                <th className="p-3 font-medium">Fecha</th>
                <th className="p-3 font-medium">Cliente</th>
                <th className="p-3 font-medium">Orden</th>
                <th className="p-3 text-right font-medium">Total</th>
                <th className="p-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {remitosVisibles.map((r) => (
                <tr key={r.id} className="hover:bg-white/5">
                  <td className="p-3">
                    <Link href={`/remitos/${r.id}`} className="font-mono text-primario hover:underline">
                      {r.numero}
                    </Link>
                  </td>
                  <td className="p-3 text-texto-2">{formatearFechaHora(r.fecha)}</td>
                  <td className="p-3 text-texto">{r.clienteNombre}</td>
                  <td className="p-3 font-mono text-texto-2">{r.ordenNumero}</td>
                  <td className="p-3 text-right text-texto">{formatearPesos(r.total)}</td>
                  <td className="p-3">
                    <Badge tono={r.estado === 'Emitido' ? 'exito' : 'error'}>{r.estado}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal abierto={aEmitir !== null} onCerrar={() => setAEmitir(null)} titulo="Emitir remito">
        {aEmitir && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-texto-2">
              Remito de <span className="font-mono text-texto">{aEmitir.numeroOrden}</span> para{' '}
              <strong className="text-texto">{aEmitir.cliente}</strong>. No factura ni registra
              movimientos en la caja.
            </p>
            <Input
              label="DNI / CUIT (opcional)"
              maxLength={30}
              valor={documento}
              onChange={setDocumento}
              disabled={enviando}
            />
            <TextArea
              label="Observaciones"
              maxLength={1000}
              valor={observaciones}
              onChange={setObservaciones}
              disabled={enviando}
            />
            {errorEmitir && (
              <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
                {errorEmitir}
              </p>
            )}
            <div className="flex justify-end gap-3">
              <Button variante="ghost" onClick={() => setAEmitir(null)} disabled={enviando}>
                Cancelar
              </Button>
              <Button onClick={emitir} loading={enviando}>
                Emitir remito
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
