'use client';

// ============================================================
// components/NoEncontrada/NoEncontrada.tsx — PÁGINA 404
// ------------------------------------------------------------
// Con sesión iniciada se muestra dentro del sistema (sidebar y
// header); sin sesión, con la marca y la vuelta al inicio.
// ============================================================

import Link from 'next/link';
import { SearchX, Wrench } from 'lucide-react';
import AppLayout from '@/app/(app)/layout';
import { useSesion } from '@/lib/auth';

const claseBoton =
  'inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold transition-colors';

function Mensaje({ conSesion }: { conSesion: boolean }) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl border border-white/10 bg-panel p-8 text-center">
      <SearchX className="mx-auto size-10 text-primario" />
      <p className="mt-4 font-mono text-sm text-texto-2">Error 404</p>
      <h1 className="mt-1 text-xl font-semibold text-texto">No encontramos esa página</h1>
      <p className="mt-2 text-sm text-texto-2">
        La dirección no existe o fue movida. Revisá que esté bien escrita.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href={conSesion ? '/dashboard' : '/'}
          className={`${claseBoton} bg-primario text-fondo hover:bg-sky-300`}
        >
          {conSesion ? 'Ir al panel' : 'Ir al inicio'}
        </Link>
        <Link
          href={conSesion ? '/ordenes' : '/tienda'}
          className={`${claseBoton} border border-white/10 bg-panel-2 text-texto hover:text-primario`}
        >
          {conSesion ? 'Ver órdenes' : 'Ver la tienda'}
        </Link>
      </div>
    </div>
  );
}

export default function NoEncontrada() {
  const sesion = useSesion();

  if (sesion) {
    return (
      <AppLayout>
        <Mensaje conSesion />
      </AppLayout>
    );
  }

  return (
    <main className="min-h-screen bg-fondo px-4 py-10">
      <Link href="/" className="mx-auto flex w-fit items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primario text-fondo">
          <Wrench className="size-5" />
        </span>
        <span className="text-lg font-bold tracking-wide text-texto">TECHFIX</span>
      </Link>
      <Mensaje conSesion={false} />
    </main>
  );
}
