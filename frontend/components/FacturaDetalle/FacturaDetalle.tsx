'use client';

// ============================================================
// components/FacturaDetalle/FacturaDetalle.tsx — /facturacion/[id]
// ------------------------------------------------------------
// Comprobante de la factura listo para imprimir (window.print:
// el layout oculta sidebar y header en @media print). Los datos
// del taller salen de Configuración (localStorage).
//
// Admin puede ANULARLA con un motivo: el backend registra en la
// caja abierta los egresos que devuelven el cobro y la orden
// vuelve a quedar pendiente de facturar.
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
import AccesoRestringido from '@/components/AccesoRestringido/AccesoRestringido';
import useFacturasApi from '@/hooks/useFacturasApi';
import { useSesion } from '@/lib/auth';
import { obtenerConfigTaller } from '@/lib/configuracion';
import { formatearFechaHora, formatearPesos } from '@/lib/formato';
import { ETIQUETAS_METODO } from '@/types/facturacion';
import type { IFactura } from '@/interfaces/IFacturacion';

export default function FacturaDetalle({ id }: { id: number }) {
  const sesion = useSesion();
  if (sesion?.rol !== 'Admin' && sesion?.rol !== 'Recepcion') {
    return <AccesoRestringido mensaje="Facturación es solo para Administración y Recepción." />;
  }
  return <Comprobante id={id} esAdmin={sesion.rol === 'Admin'} />;
}

function Comprobante({ id, esAdmin }: { id: number; esAdmin: boolean }) {
  const router = useRouter();
  const { obtenerFactura, anularFactura } = useFacturasApi({ autoCargar: false });
  const [taller] = useState(obtenerConfigTaller);

  const [factura, setFactura] = useState<IFactura | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [errorAnular, setErrorAnular] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    return Promise.resolve()
      .then(() => {
        setCargando(true);
        setError(null);
      })
      .then(() => obtenerFactura(id))
      .then((f) => setFactura(f))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error al cargar'))
      .finally(() => setCargando(false));
  }, [id, obtenerFactura]);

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
      const anulada = await anularFactura(id, motivo.trim());
      setFactura(anulada);
      setAnulando(false);
    } catch (err) {
      setErrorAnular(err instanceof Error ? err.message : 'No se pudo anular');
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <Cargando />;
  if (error || !factura) {
    return (
      <ErrorCarga
        mensaje="No se pudo cargar la factura."
        error={error ?? 'Factura no encontrada'}
        onReintentar={cargar}
      />
    );
  }

  const anulada = factura.estado === 'Anulada';

  return (
    <div className="mx-auto max-w-3xl">
      {/* Acciones (no se imprimen) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => router.push('/facturacion')}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-texto-2 transition-colors hover:text-primario"
        >
          <ArrowLeft className="size-4" />
          Volver a facturación
        </button>
        <div className="flex gap-2">
          <Button variante="secondary" tamano="sm" onClick={() => window.print()}>
            <Printer className="size-4" />
            Imprimir
          </Button>
          {esAdmin && !anulada && (
            <Button variante="danger" tamano="sm" onClick={() => setAnulando(true)}>
              <Ban className="size-4" />
              Anular
            </Button>
          )}
        </div>
      </div>

      {anulada && (
        <div className="mb-4 rounded-xl border border-error/30 bg-error/10 p-4 text-sm">
          <p className="font-semibold text-error">
            Factura ANULADA el {formatearFechaHora(factura.fechaAnulacion)}
          </p>
          <p className="mt-1 text-texto-2">Motivo: {factura.motivoAnulacion}</p>
        </div>
      )}

      {/* Comprobante */}
      <article className="relative overflow-hidden rounded-xl border border-white/10 bg-panel p-6 print:border-black/20 print:bg-white print:text-black">
        {anulada && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-black tracking-widest text-error/15 -rotate-12">
            ANULADA
          </span>
        )}

        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4 print:border-black/20">
          <div>
            <h2 className="text-xl font-bold text-texto print:text-black">
              {taller.nombre || 'TechFix'}
            </h2>
            <div className="mt-1 text-xs text-texto-2 print:text-black/70">
              {taller.direccion && <p>{taller.direccion}</p>}
              {taller.telefono && <p>Tel. {taller.telefono}</p>}
              {taller.email && <p>{taller.email}</p>}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="flex size-12 items-center justify-center rounded-lg border-2 border-primario text-2xl font-bold text-primario print:border-black print:text-black">
              {factura.tipo}
            </span>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">
                Factura
              </p>
              <p className="font-mono text-lg font-semibold text-texto print:text-black">
                {factura.numero}
              </p>
              <p className="text-xs text-texto-2 print:text-black/70">
                {formatearFechaHora(factura.fecha)}
              </p>
            </div>
          </div>
        </header>

        {/* Cliente y orden */}
        <section className="grid grid-cols-1 gap-4 border-b border-white/10 py-4 text-sm sm:grid-cols-2 print:border-black/20">
          <div>
            <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">Cliente</p>
            <p className="font-medium text-texto print:text-black">{factura.clienteNombre}</p>
            <div className="text-xs text-texto-2 print:text-black/70">
              {factura.clienteDocumento && <p>DNI/CUIT: {factura.clienteDocumento}</p>}
              {factura.clienteDireccion && <p>{factura.clienteDireccion}</p>}
              {factura.clienteTelefono && <p>Tel. {factura.clienteTelefono}</p>}
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">Orden</p>
            <Link
              href={`/ordenes/${factura.ordenId}`}
              className="font-mono text-primario hover:underline print:text-black"
            >
              {factura.ordenNumero}
            </Link>
            {factura.equipo && (
              <p className="text-xs text-texto-2 print:text-black/70">{factura.equipo}</p>
            )}
          </div>
        </section>

        {/* Ítems */}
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
            {factura.items.map((i) => (
              <tr key={i.id}>
                <td className="py-2 text-texto print:text-black">
                  {i.descripcion}
                  <span className="ml-2 text-xs text-texto-2 print:text-black/60">
                    {i.tipo === 'Otro' ? '' : i.tipo.toLowerCase()}
                  </span>
                </td>
                <td className="py-2 text-center text-texto-2 print:text-black">{i.cantidad}</td>
                <td className="py-2 text-right text-texto-2 print:text-black">
                  {formatearPesos(i.precioUnitario)}
                </td>
                <td className="py-2 text-right text-texto print:text-black">
                  {formatearPesos(i.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totales y pagos */}
        <section className="mt-4 flex flex-col-reverse gap-4 border-t border-white/10 pt-4 sm:flex-row sm:justify-between print:border-black/20">
          <div className="text-sm">
            <p className="text-xs uppercase tracking-wide text-texto-2 print:text-black/70">
              Forma de pago
            </p>
            {factura.pagos.map((p) => (
              <p key={p.id} className="text-texto print:text-black">
                {ETIQUETAS_METODO[p.metodoPago]}: {formatearPesos(p.monto)}
              </p>
            ))}
            <p className="mt-2 text-xs text-texto-2 print:text-black/60">
              Atendió: {factura.usuarioNombre}
            </p>
          </div>

          <dl className="min-w-56 text-sm">
            <div className="flex justify-between gap-6">
              <dt className="text-texto-2 print:text-black/70">Subtotal</dt>
              <dd className="text-texto print:text-black">{formatearPesos(factura.subtotal)}</dd>
            </div>
            {factura.descuento > 0 && (
              <div className="flex justify-between gap-6">
                <dt className="text-texto-2 print:text-black/70">Descuento</dt>
                <dd className="text-texto print:text-black">−{formatearPesos(factura.descuento)}</dd>
              </div>
            )}
            <div className="mt-1 flex justify-between gap-6 border-t border-white/10 pt-1 text-lg print:border-black/20">
              <dt className="font-semibold text-texto print:text-black">Total</dt>
              <dd className="font-bold text-texto print:text-black">{formatearPesos(factura.total)}</dd>
            </div>
          </dl>
        </section>

        {factura.observaciones && (
          <p className="mt-4 rounded-lg bg-panel-2 p-3 text-xs text-texto-2 print:bg-transparent print:p-0 print:text-black/70">
            {factura.observaciones}
          </p>
        )}

        <p className="mt-6 text-center text-[11px] text-texto-2/70 print:text-black/50">
          Comprobante interno — no válido como factura electrónica AFIP/ARCA.
        </p>
      </article>

      <Modal abierto={anulando} onCerrar={() => setAnulando(false)} titulo="Anular factura">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-texto-2">
            Se anula <span className="font-mono text-texto">{factura.numero}</span> por{' '}
            <strong className="text-texto">{formatearPesos(factura.total)}</strong>. La devolución se
            registra como egreso en la caja abierta y la orden vuelve a quedar para facturar.
          </p>
          <TextArea
            label="Motivo *"
            maxLength={500}
            valor={motivo}
            onChange={setMotivo}
            placeholder="Ej.: error en el importe, el cliente desistió…"
            disabled={enviando}
          />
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
              Anular factura
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
