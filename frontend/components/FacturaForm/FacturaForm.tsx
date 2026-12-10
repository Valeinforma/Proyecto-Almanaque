'use client';

// ============================================================
// components/FacturaForm/FacturaForm.tsx — EMITIR FACTURA
// ------------------------------------------------------------
// Factura el presupuesto de una orden. El backend copia las
// líneas de la orden como ítems; acá se eligen el tipo de
// comprobante, un descuento opcional y los PAGOS: uno o varios
// medios (efectivo + transferencia, etc.) que deben sumar
// exactamente el total. Cada pago entra como ingreso a la caja
// abierta.
//
// Para efectivo se muestra el vuelto si "paga con" supera el
// monto (solo informativo, no se guarda).
// ============================================================

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/Button/Button';
import CampoDinero from '@/components/CampoDinero/CampoDinero';
import Input from '@/components/Input/Input';
import Select from '@/components/Select/Select';
import TextArea from '@/components/TextArea/TextArea';
import { MENSAJE_MONTO_INVALIDO, montoATexto, parsearMonto } from '@/lib/dinero';
import { formatearPesos } from '@/lib/formato';
import { ETIQUETAS_METODO, METODOS_PAGO, TIPOS_FACTURA } from '@/types/facturacion';
import type { IFacturaInput, MetodoPago, TipoFactura } from '@/interfaces/IFacturacion';

export interface OrdenAFacturar {
  id: number;
  numeroOrden: string;
  clienteNombre: string;
  equipo?: string | null;
  costo: number;
}

interface FilaPago {
  clave: number;
  metodoPago: MetodoPago;
  monto: string;
}

interface FacturaFormProps {
  orden: OrdenAFacturar;
  onEmitir: (datos: IFacturaInput) => Promise<void>;
  onCancelar: () => void;
}

const redondear = (n: number) => Math.round(n * 100) / 100;
// Para los totales en vivo: lo que todavía no es un monto cuenta como 0.
const aNumero = (texto: string) => parsearMonto(texto) ?? 0;

export default function FacturaForm({ orden, onEmitir, onCancelar }: FacturaFormProps) {
  const [tipo, setTipo] = useState<TipoFactura>('C');
  const [documento, setDocumento] = useState('');
  const [descuento, setDescuento] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [pagos, setPagos] = useState<FilaPago[]>([
    { clave: 1, metodoPago: 'Efectivo', monto: montoATexto(orden.costo) },
  ]);
  const [pagaCon, setPagaCon] = useState('');

  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [errorBackend, setErrorBackend] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const descuentoNum = aNumero(descuento);
  const total = redondear(orden.costo - descuentoNum);
  const pagado = redondear(pagos.reduce((acc, p) => acc + aNumero(p.monto), 0));
  const restante = redondear(total - pagado);

  const efectivo = pagos
    .filter((p) => p.metodoPago === 'Efectivo')
    .reduce((acc, p) => acc + aNumero(p.monto), 0);
  const vuelto = redondear(aNumero(pagaCon) - efectivo);

  // Si hay un solo pago, sigue al total (al cambiar el descuento).
  function alCambiarDescuento(valor: string) {
    setDescuento(valor);
    if (pagos.length === 1) {
      const nuevoTotal = redondear(orden.costo - aNumero(valor));
      setPagos([{ ...pagos[0], monto: montoATexto(Math.max(nuevoTotal, 0)) }]);
    }
  }

  function cambiarPago(clave: number, cambios: Partial<FilaPago>) {
    setPagos((prev) => prev.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)));
  }

  function agregarPago() {
    // El medio nuevo arranca con lo que falta pagar.
    const usados = new Set(pagos.map((p) => p.metodoPago));
    const libre = METODOS_PAGO.find((m) => !usados.has(m)) ?? 'Transferencia';
    setPagos((prev) => [
      ...prev,
      {
        clave: Math.max(...prev.map((p) => p.clave)) + 1,
        metodoPago: libre,
        monto: restante > 0 ? montoATexto(restante) : '',
      },
    ]);
  }

  function quitarPago(clave: number) {
    setPagos((prev) => prev.filter((p) => p.clave !== clave));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    if (
      (descuento.trim() && parsearMonto(descuento) === null) ||
      pagos.some((p) => p.monto.trim() && parsearMonto(p.monto) === null)
    ) {
      setErrorLocal(MENSAJE_MONTO_INVALIDO);
      return;
    }
    if (descuentoNum < 0 || descuentoNum > orden.costo) {
      setErrorLocal('El descuento tiene que estar entre 0 y el subtotal.');
      return;
    }
    if (pagos.some((p) => !(aNumero(p.monto) > 0))) {
      setErrorLocal('Cada medio de pago necesita un monto mayor a 0.');
      return;
    }
    if (Math.abs(restante) > 0.01) {
      setErrorLocal(
        restante > 0
          ? `Faltan ${formatearPesos(restante)} para cubrir el total.`
          : `Los pagos superan el total por ${formatearPesos(-restante)}.`
      );
      return;
    }

    setErrorLocal(null);
    setErrorBackend(null);
    setEnviando(true);
    try {
      await onEmitir({
        ordenId: orden.id,
        tipo,
        descuento: descuentoNum,
        clienteDocumento: documento.trim() || null,
        observaciones: observaciones.trim() || null,
        pagos: pagos.map((p) => ({ metodoPago: p.metodoPago, monto: aNumero(p.monto) })),
      });
    } catch (err) {
      setErrorBackend(err instanceof Error ? err.message : 'Error al facturar');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex max-h-[75vh] flex-col gap-4 overflow-y-auto pr-1">
      {/* Resumen de la orden */}
      <div className="rounded-lg bg-panel-2 p-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-mono text-primario">{orden.numeroOrden}</span>
          <span className="font-semibold text-texto">{formatearPesos(orden.costo)}</span>
        </div>
        <p className="mt-1 text-texto-2">
          {orden.clienteNombre}
          {orden.equipo ? ` · ${orden.equipo}` : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          label="Comprobante"
          valor={tipo}
          onChange={(v) => setTipo(v as TipoFactura)}
          opciones={TIPOS_FACTURA}
          disabled={enviando}
        />
        <Input
          label="DNI / CUIT del cliente"
          valor={documento}
          onChange={setDocumento}
          placeholder="Opcional"
          maxLength={30}
          disabled={enviando}
        />
      </div>

      <CampoDinero
        label="Descuento ($)"
        valor={descuento}
        onChange={alCambiarDescuento}
        placeholder="0"
        disabled={enviando}
      />

      {/* Pagos */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-texto-2">Medios de pago *</span>
          <Button
            type="button"
            tamano="sm"
            variante="ghost"
            onClick={agregarPago}
            disabled={enviando || pagos.length >= METODOS_PAGO.length}
          >
            <Plus className="size-4" />
            Agregar medio
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          {pagos.map((p) => (
            <div key={p.clave} className="flex items-end gap-2">
              <div className="flex-1">
                <Select
                  label="Medio"
                  valor={p.metodoPago}
                  onChange={(v) => cambiarPago(p.clave, { metodoPago: v as MetodoPago })}
                  opciones={METODOS_PAGO.map((m) => ({ valor: m, texto: ETIQUETAS_METODO[m] }))}
                  disabled={enviando}
                />
              </div>
              <div className="w-36">
                <CampoDinero
                  label="Monto"
                  valor={p.monto}
                  onChange={(v) => cambiarPago(p.clave, { monto: v })}
                  disabled={enviando}
                />
              </div>
              {pagos.length > 1 && (
                <button
                  type="button"
                  title="Quitar medio de pago"
                  onClick={() => quitarPago(p.clave)}
                  disabled={enviando}
                  className="mb-1 cursor-pointer rounded-lg p-2 text-texto-2 transition-colors hover:bg-error/10 hover:text-error"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Efectivo: cálculo de vuelto (informativo) */}
      {efectivo > 0 && (
        <div className="grid grid-cols-2 items-end gap-4">
          <CampoDinero
            label="Paga con (efectivo)"
            valor={pagaCon}
            onChange={setPagaCon}
            placeholder="Opcional"
            disabled={enviando}
          />
          <p className="pb-2.5 text-sm text-texto-2">
            Vuelto:{' '}
            <span className={vuelto >= 0 ? 'font-semibold text-exito' : 'text-error'}>
              {pagaCon ? formatearPesos(Math.max(vuelto, 0)) : '—'}
            </span>
          </p>
        </div>
      )}

      <TextArea
        label="Observaciones"
        maxLength={1000}
        valor={observaciones}
        onChange={setObservaciones}
        placeholder="Se imprimen en la factura (opcional)…"
        disabled={enviando}
      />

      {/* Totales */}
      <dl className="rounded-lg border border-white/10 p-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-texto-2">Subtotal</dt>
          <dd className="text-texto">{formatearPesos(orden.costo)}</dd>
        </div>
        {descuentoNum > 0 && (
          <div className="flex justify-between">
            <dt className="text-texto-2">Descuento</dt>
            <dd className="text-texto">−{formatearPesos(descuentoNum)}</dd>
          </div>
        )}
        <div className="mt-1 flex justify-between border-t border-white/10 pt-1 text-base">
          <dt className="font-medium text-texto">Total</dt>
          <dd className="font-semibold text-texto">{formatearPesos(total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-texto-2">Pagado</dt>
          <dd className={Math.abs(restante) <= 0.01 ? 'text-exito' : 'text-aviso'}>
            {formatearPesos(pagado)}
            {Math.abs(restante) > 0.01 &&
              (restante > 0
                ? ` (faltan ${formatearPesos(restante)})`
                : ` (sobran ${formatearPesos(-restante)})`)}
          </dd>
        </div>
      </dl>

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

      <div className="flex justify-end gap-3">
        <Button type="button" variante="ghost" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" loading={enviando}>
          Emitir factura
        </Button>
      </div>
    </form>
  );
}
