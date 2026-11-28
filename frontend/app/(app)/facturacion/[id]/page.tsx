'use client';

// ============================================================
// app/(app)/facturacion/[id]/page.tsx — COMPROBANTE DE FACTURA
// ============================================================

import { useParams } from 'next/navigation';
import FacturaDetalle from '@/components/FacturaDetalle/FacturaDetalle';

export default function FacturaPage() {
  const params = useParams<{ id: string }>();
  return <FacturaDetalle id={Number(params.id)} />;
}
