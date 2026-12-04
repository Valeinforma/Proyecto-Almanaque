'use client';

// ============================================================
// app/(app)/repuestos/nuevo/page.tsx — CREAR REPUESTO
// (ROOM_MAP §2: /repuestos/nuevo)
// ------------------------------------------------------------
// Mismo patrón que /servicios/nuevo. El stock inicial se
// define acá; después lo maneja el backend (descuenta al
// agregar a órdenes, restaura al quitar).
// ============================================================

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import AccesoRestringido from '@/components/AccesoRestringido/AccesoRestringido';
import { tieneRol, useSesion } from '@/lib/auth';
import RepuestoForm from '@/components/RepuestoForm/RepuestoForm';
import useRepuestosApi from '@/hooks/useRepuestosApi';
import type { IRepuestoInput } from '@/interfaces/IRepuesto';

export default function NuevoRepuestoPage() {
  const router = useRouter();
  useSesion(); // re-render si cambia el rol

  const { agregarRepuesto } = useRepuestosApi({ autoCargar: false });

  async function crear(datos: IRepuestoInput) {
    await agregarRepuesto(datos);
    router.push('/repuestos');
  }

  if (!tieneRol('Admin', 'Tecnico')) {
    return <AccesoRestringido mensaje="El alta de repuestos es solo para Administradores y Técnicos." />;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <button
        type="button"
        onClick={() => router.push('/repuestos')}
        className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-sm text-texto-2 transition-colors hover:text-primario"
      >
        <ArrowLeft className="size-4" />
        Volver a repuestos
      </button>

      <div className="rounded-xl border border-white/10 bg-panel p-6">
        <h2 className="text-lg font-semibold text-texto">Nuevo repuesto</h2>
        <p className="mb-5 mt-1 text-sm text-texto-2">
          El stock inicial se descuenta solo cuando el repuesto entra en una
          orden.
        </p>

        <RepuestoForm onGuardar={crear} onCancelar={() => router.push('/repuestos')} />
      </div>
    </div>
  );
}
