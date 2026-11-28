// ============================================================
// app/(app)/facturacion/page.tsx — RUTA /facturacion
// ------------------------------------------------------------
// Página delgada: presupuestos por facturar + facturas emitidas.
// La lógica vive en components/FacturacionVista.
// ============================================================

import FacturacionVista from '@/components/FacturacionVista/FacturacionVista';

export default function FacturacionPage() {
  return <FacturacionVista />;
}
