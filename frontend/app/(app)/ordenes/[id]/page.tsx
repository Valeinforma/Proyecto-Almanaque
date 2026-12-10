'use client';

// ============================================================
// app/(app)/ordenes/[id]/page.tsx — RUTA /ordenes/{número}
// ------------------------------------------------------------
// Acepta el número visible (/ordenes/ORD-000044) y también el
// id interno (/ordenes/71) para no romper enlaces viejos.
// Página delgada (patrón del repo de referencia): SOLO toma el
// segmento de la ruta y compone el Provider del detalle + su vista.
// La lógica vive en components/OrdenDetalleContext,
// components/OrdenDetalleVista y hooks/useOrdenDetalleApi.
// ============================================================

import { useParams } from 'next/navigation';
import { OrdenDetalleProvider } from '@/components/OrdenDetalleContext/OrdenDetalleContext';
import OrdenDetalleVista from '@/components/OrdenDetalleVista/OrdenDetalleVista';

export default function OrdenDetallePage() {
  const params = useParams<{ id: string }>();

  return (
    <OrdenDetalleProvider referencia={params.id}>
      <OrdenDetalleVista />
    </OrdenDetalleProvider>
  );
}
