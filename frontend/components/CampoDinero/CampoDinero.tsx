'use client';

// ============================================================
// components/CampoDinero/CampoDinero.tsx
// ------------------------------------------------------------
// Campo para montos en formato argentino. Es de texto (no
// type="number") y muestra debajo cómo se va a interpretar lo
// escrito, así "27.500" nunca se confunde con "27,50".
// El valor sigue siendo un string: se convierte con
// parsearMonto() de lib/dinero.
// ============================================================

import type { ComponentProps } from 'react';
import Input from '@/components/Input/Input';
import { MENSAJE_MONTO_INVALIDO, parsearMonto } from '@/lib/dinero';
import { formatearPesos } from '@/lib/formato';

type CampoDineroProps = Omit<ComponentProps<typeof Input>, 'type' | 'inputMode'> & {
  // Admite el signo menos (ajuste de precios).
  permitirNegativo?: boolean;
  // false cuando el número no son pesos (ej. un porcentaje).
  enPesos?: boolean;
};

export default function CampoDinero({
  permitirNegativo = false,
  enPesos = true,
  valor = '',
  error,
  ...resto
}: CampoDineroProps) {
  const numero = parsearMonto(valor);
  const vacio = valor.trim() === '';
  const invalido = !vacio && (numero === null || (!permitirNegativo && numero < 0));

  return (
    <div className="flex flex-col gap-1">
      <Input
        {...resto}
        type="text"
        // El teclado "decimal" del celular no tiene signo menos.
        inputMode={permitirNegativo ? 'text' : 'decimal'}
        autoComplete="off"
        maxLength={15}
        valor={valor}
        error={error ?? (invalido ? MENSAJE_MONTO_INVALIDO : undefined)}
      />
      {enPesos && !invalido && numero !== null && (
        <p className="text-xs text-texto-2">= {formatearPesos(numero)}</p>
      )}
    </div>
  );
}
