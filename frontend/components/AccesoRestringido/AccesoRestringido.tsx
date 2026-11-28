// ============================================================
// components/AccesoRestringido/AccesoRestringido.tsx
// ------------------------------------------------------------
// Aviso para módulos que el rol actual no puede usar. Es solo
// comodidad visual: la autorización real la hace el backend.
// ============================================================

import { ShieldAlert } from 'lucide-react';

interface AccesoRestringidoProps {
  mensaje: string;
}

export default function AccesoRestringido({ mensaje }: AccesoRestringidoProps) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-aviso/30 bg-aviso/10 p-6 text-center">
      <ShieldAlert className="mx-auto size-8 text-aviso" />
      <p className="mt-3 text-sm font-medium text-texto">{mensaje}</p>
      <p className="mt-1 text-xs text-texto-2">Pedile acceso a un administrador.</p>
    </div>
  );
}
