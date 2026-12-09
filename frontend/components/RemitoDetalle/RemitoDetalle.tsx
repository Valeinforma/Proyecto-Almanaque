'use client';

// ============================================================
// components/RemitoDetalle/RemitoDetalle.tsx — /remitos/[id]
// ------------------------------------------------------------
// Comprobante de entrega listo para imprimir (window.print: el
// layout oculta sidebar y header en @media print). No es una
// factura. Admin puede anularlo con un motivo.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Printer, Ban } from 'lucide-react';
import Button from '@/components/Button/Button';
import Modal from '@/components/Modal/Modal';
import TextArea from '@/components/TextArea/TextArea';
import Cargando from '@/components/Cargando/Cargando';
import ErrorCarga from '@/components/ErrorCarga/ErrorCarga';
import { api } from '@/lib/api';
import { useSesion } from '@/lib/auth';
import { obtenerConfigTaller } from '@/lib/configuracion';
import { formatearFechaHora, formatearPesos } from '@/lib/formato';
import type { IRemito } from '@/interfaces/IRemito';

export default function RemitoDetalle({ id }: { id: number }) {
  const sesion = useSesion();
  const router = useRouter();
  const esAdmin = sesion?.rol === 'Admin';
  const [taller] = useState(obtenerConfigTaller);

  const [remito, setRemito] = useState<IRemito | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [errorAnular, setErrorAnular] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    return api
      .get<IRemito>(`/remitos/${id}`)
      .then((r) => {
        setRemito(r);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error al cargar'))
      .finally(() => setCargando(false));
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function confirmarAnulacion() {
    if (!motivo.trim()) {
      setErrorAnular('Indicá el motivo de la anulación.');
      return;
    }
    setEnviando(true);
    setErrorAnular(null);
    try {
      setRemito(await api.post<IRemito>(`/remitos/${id}/anular`, { motivo: motivo.trim() }));
      setAnulando(false);
    } catch (err) {
      setErrorAnular(err instanceof Error ? err.message : 'No se pudo anular');
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <Cargando />;
  if (error || !remito) {
    return (
      <ErrorCarga
        mensaje="No se pudo cargar el remito."
        error={error ?? 'Remito no encontrado'}
        onReintentar={cargar}
      />
    );
  }

  const anulado = remito.estado === 'Anulado';

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => router.push('/remitos')}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-texto-2 transition-colors hover:text-primario"
        >
          <ArrowLeft className="size-4" />
          Volver a remitos
        </button>
        <div className="flex gap-2">
          <Button variante="secondary" tamano="sm" onClick={() => window.print()}>
            <Printer className="size-4" />
            Imprimir
          </Button>
          {esAdmin && !anulado && (
            <Button variante="danger" tamano="sm" onClick={() => setAnulando(true)}>
              <Ban className="size-4" />
              Anular
            </Button>
          )}
        </div>
      </div>

      {anulado && (
        <div className="mb-4 rounded-xl border border-error/30 bg-error/10 p-4 text-sm">
          <p className="font-semibold text-error">
            Remito ANULADO el {formatearFechaHora(remito.fechaAnulacion)}
          </p>
          <p className="mt-1 text-texto-2">Motivo: {remito.motivoAnulacion}</p>
        </div>
      )}

      <article className="relative overflow-hidden rounded-xl border border-white/10 bg-panel p-6 print:border-black/20 print:bg-white print:text-black">
        {anulado && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-black tracking-widest text-error/15 -rotate-12">
            ANULADO
          </span>
        )}

        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4 print:border-black/20">
          <div>
            <h2 className="text-xl font-bold text-texto print:text-black">{taller.nombre || 'TechFix'}</h2>
            <div className="mt-1 text-xs text-texto-2 print:text-black/70">
              {taller.direccion && <p>{taller.direccion}</p>}
              {taller.telefono && <p>Tel. {taller.telefono}</p>}
              {taller.email && <p>{taller.email}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">Remito</p>
            <p className="font-mono text-lg font-semibold text-texto print:text-black">{remito.numero}</p>
            <p className="text-xs text-texto-2 print:text-black/70">{formatearFechaHora(remito.fecha)}</p>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-4 border-b border-white/10 py-4 text-sm sm:grid-cols-2 print:border-black/20">
          <div>
            <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">Cliente</p>
            <p className="font-medium text-texto print:text-black">{remito.clienteNombre}</p>
            <div className="text-xs text-texto-2 print:text-black/70">
              {remito.clienteDocumento && <p>DNI/CUIT: {remito.clienteDocumento}</p>}
              {remito.clienteDireccion && <p>{remito.clienteDireccion}</p>}
              {remito.clienteTelefono && <p>Tel. {remito.clienteTelefono}</p>}
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">Orden</p>
            <Link
              href={`/ordenes/${remito.ordenId}`}
              className="font-mono text-primario hover:underline print:text-black"
            >
              {remito.ordenNumero}
            </Link>
            {remito.equipo && <p className="text-xs text-texto-2 print:text-black/70">{remito.equipo}</p>}
            {remito.equipoImei && (
              <p className="font-mono text-xs text-texto-2 print:text-black/70">IMEI {remito.equipoImei}</p>
            )}
          </div>
        </section>

        <table className="mt-4 w-full text-sm">
          <thead className="text-left text-xs text-texto-2 print:text-black/70">
            <tr>
              <th className="pb-2 font-medium">Descripción</th>
              <th className="pb-2 text-center font-medium">Cant.</th>
              <th className="pb-2 text-right font-medium">P. unit.</th>
              <th className="pb-2 text-right font-medium">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 print:divide-black/10">
            {remito.items.map((i) => (
              <tr key={i.id}>
                <td className="py-2 text-texto print:text-black">
                  {i.descripcion}
                  <span className="ml-2 text-xs text-texto-2 print:text-black/60">
                    {i.tipo === 'Otro' ? '' : i.tipo.toLowerCase()}
                  </span>
                </td>
                <td className="py-2 text-center text-texto-2 print:text-black">{i.cantidad}</td>
                <td className="py-2 text-right text-texto-2 print:text-black">{formatearPesos(i.precioUnitario)}</td>
                <td className="py-2 text-right text-texto print:text-black">{formatearPesos(i.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-between border-t border-white/10 pt-4 text-sm print:border-black/20">
          <p className="text-xs text-texto-2 print:text-black/60">Emitió: {remito.usuarioNombre}</p>
          <p className="text-lg font-bold text-texto print:text-black">
            Total {formatearPesos(remito.total)}
          </p>
        </div>

        {remito.observaciones && (
          <p className="mt-4 rounded-lg bg-panel-2 p-3 text-xs text-texto-2 print:bg-transparent print:p-0 print:text-black/70">
            {remito.observaciones}
          </p>
        )}

        <div className="mt-10 grid grid-cols-2 gap-10 text-center text-xs text-texto-2 print:text-black/70">
          <p className="border-t border-white/20 pt-1 print:border-black/40">Firma y aclaración (recibe)</p>
          <p className="border-t border-white/20 pt-1 print:border-black/40">Firma (entrega)</p>
        </div>

        <p className="mt-6 text-center text-[11px] text-texto-2/70 print:text-black/50">
          Comprobante de entrega — no es una factura ni tiene validez fiscal.
        </p>
      </article>

      <Modal abierto={anulando} onCerrar={() => setAnulando(false)} titulo="Anular remito">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-texto-2">
            Se anula <span className="font-mono text-texto">{remito.numero}</span>. La orden queda libre
            para emitir otro remito.
          </p>
          <TextArea label="Motivo *" maxLength={500} valor={motivo} onChange={setMotivo} disabled={enviando} />
          {errorAnular && (
            <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
              {errorAnular}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button variante="ghost" onClick={() => setAnulando(false)} disabled={enviando}>
              Volver
            </Button>
            <Button variante="danger" onClick={confirmarAnulacion} loading={enviando}>
              Anular remito
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
