'use client';

// ============================================================
// components/ModalCambioEstado/ModalCambioEstado.tsx — CAMBIO DE ESTADO
// ------------------------------------------------------------
// Formulario del modal de cambio de estado, con nota.
// La nota se guarda en el campo que corresponde al destino
// (diagnóstico / solución / observaciones) — lo decide
// OrdenDetalleContext en `aplicarCambio` (observaciones se suma
// al texto previo, no lo pisa).
//
// Cancelar exige un motivo (queda en observaciones). Para el
// resto la nota es opcional y el placeholder guía qué escribir.
//
// El backend REVALIDA la transición (400 si es inválida): la
// UI solo ofrece los botones válidos, pero nunca "miente".
// ============================================================

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Button from '@/components/Button/Button';
import TextArea from '@/components/TextArea/TextArea';
import { EstadoBadge } from '@/components/Badge/Badge';
import { DESCRIPCION_ESTADO } from '@/types/estados';
import type { EstadoOrden } from '@/types/estados';

interface ModalCambioEstadoProps {
  destino: EstadoOrden;
  actual: EstadoOrden;
  onGuardar: (nota: string) => Promise<void>;
  onCancelar: () => void;
}

// Etiqueta y ayuda de la nota según el estado destino.
const NOTA_POR_DESTINO: Partial<Record<EstadoOrden, { etiqueta: string; placeholder: string }>> = {
  EnDiagnostico: {
    etiqueta: 'Diagnóstico inicial (opcional)',
    placeholder: 'Ej.: no enciende, se revisa fuente y placa…',
  },
  Presupuestado: {
    etiqueta: 'Nota del presupuesto (opcional)',
    placeholder: 'Ej.: presupuesto informado al cliente por WhatsApp…',
  },
  EnReparacion: {
    etiqueta: 'Nota de aprobación (opcional)',
    placeholder: 'Ej.: el cliente aprobó el presupuesto por teléfono…',
  },
  Listo: {
    etiqueta: 'Solución aplicada (opcional)',
    placeholder: 'Ej.: se reemplazó la pantalla y se probó el táctil…',
  },
  Entregado: {
    etiqueta: 'Nota de entrega (opcional)',
    placeholder: 'Ej.: retiró el titular, se probó el equipo en mostrador…',
  },
  Cancelado: {
    etiqueta: 'Motivo de la cancelación *',
    placeholder: 'Ej.: el cliente no aprobó el presupuesto…',
  },
};

export default function ModalCambioEstado({
  destino,
  actual,
  onGuardar,
  onCancelar,
}: ModalCambioEstadoProps) {
  const cancelar = destino === 'Cancelado';
  const nota = NOTA_POR_DESTINO[destino] ?? {
    etiqueta: 'Observaciones (opcional)',
    placeholder: '',
  };

  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (cancelar && !texto.trim()) {
      setError('Indicá el motivo de la cancelación.');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await onGuardar(texto);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cambiar estado');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      {/* Mini-stepper: actual → destino */}
      <div className="flex items-center justify-center gap-3 rounded-lg bg-panel-2 p-3">
        <EstadoBadge estado={actual} />
        <ArrowRight className="size-4 text-texto-2" />
        <EstadoBadge estado={destino} />
      </div>

      <p className="text-sm text-texto-2">
        {DESCRIPCION_ESTADO[destino]}
        {cancelar && ' Los repuestos cargados vuelven al stock. Esta acción no se puede deshacer.'}
      </p>

      <div>
        <TextArea
          label={nota.etiqueta}
          maxLength={2000}
          valor={texto}
          onChange={setTexto}
          placeholder={nota.placeholder}
          disabled={enviando}
        />
      </div>

      {error && (
        <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}

      <div className="mt-1 flex justify-end gap-3">
        <Button type="button" variante="ghost" onClick={onCancelar} disabled={enviando}>
          Volver
        </Button>
        <Button type="submit" loading={enviando} variante={cancelar ? 'danger' : 'primary'}>
          {cancelar ? 'Cancelar orden' : 'Confirmar cambio'}
        </Button>
      </div>
    </form>
  );
}
