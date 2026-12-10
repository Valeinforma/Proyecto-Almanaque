// ============================================================
// lib/dinero.ts — MONTOS EN FORMATO ARGENTINO
// ------------------------------------------------------------
// Único lugar donde un texto tipeado se convierte en número.
// Criterio es-AR: el punto separa miles y la coma, decimales.
//   "27.500" → 27500      "27500"     → 27500
//   "27,50"  → 27.5       "27.500,75" → 27500.75
// Lo ambiguo ("27.50") NO se adivina: es inválido y la pantalla
// pide corregirlo. (Con <input type="number"> el navegador leía
// "27.500" como 27,5.)
// ============================================================

// Miles bien agrupados (de a 3) o sin puntos; hasta 2 decimales.
const FORMATO = /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/;

export const MENSAJE_MONTO_INVALIDO =
  'Escribí el monto con punto para miles y coma para decimales (ej.: 27.500,75).';

// Devuelve null si el texto está vacío o no respeta el formato.
export function parsearMonto(texto: string): number | null {
  const limpio = texto.replace(/[\s$]/g, '');
  if (!FORMATO.test(limpio)) return null;
  return Number(limpio.replace(/\./g, '').replace(',', '.'));
}

// Para precargar un campo: 27500.75 → "27.500,75".
export function montoATexto(valor: number): string {
  return new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 2,
    useGrouping: true,
  }).format(valor);
}
