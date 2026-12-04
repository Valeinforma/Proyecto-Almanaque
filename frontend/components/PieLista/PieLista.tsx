'use client';

// Pie de una lista paginada: error al cambiar de página y paginador.

import Button from '@/components/Button/Button';
import Paginador from '@/components/Paginador/Paginador';
import type { ListaPaginada } from '@/hooks/useListaPaginada';

export default function PieLista<T>({ lista }: { lista: ListaPaginada<T> }) {
  const { datos, error, actualizando, irAPagina, recargar } = lista;
  if (!datos) return null;

  return (
    <>
      {error && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          <span>{error}</span>
          <Button variante="secondary" tamano="sm" onClick={recargar}>
            Reintentar
          </Button>
        </div>
      )}
      <Paginador
        pagina={datos.pagina}
        totalPaginas={datos.totalPaginas}
        total={datos.total}
        porPagina={datos.porPagina}
        deshabilitado={actualizando}
        onCambiar={irAPagina}
      />
    </>
  );
}
