'use client';

// ============================================================
// components/Autocompletar/Autocompletar.tsx — SELECT CON BÚSQUEDA
// ------------------------------------------------------------
// Campo reutilizable: se escribe lo que se busca y se despliegan
// solo las opciones que coinciden (sin distinguir mayúsculas ni
// tildes; busca en `texto` y en `detalle`). Se elige con click o
// con el teclado: ↑ ↓ para moverse, Enter para elegir, Esc para
// cerrar.
//
// Es controlado como Select: `valor` es el id elegido ('' = nada)
// y `onChange` recibe el nuevo id como string.
//
// `accion` agrega una entrada FIJA al final de la lista (siempre
// visible, haya o no coincidencias), ej. "+ Nuevo cliente…".
//
// Uso:
//   <Autocompletar label="Servicio *" valor={id} onChange={setId}
//     opciones={[{ valor: 1, texto: 'Cambio de pantalla',
//                  detalle: '$25.000' }]} />
//   <Autocompletar label="Cliente *" … accion={{
//     texto: '+ Nuevo cliente…', onSeleccionar: abrirModal }} />
// ============================================================

import { useId, useRef, useState } from 'react';
import { Search, X, Check } from 'lucide-react';

export interface OpcionAutocompletar {
  valor: string | number;
  texto: string;
  /** Texto secundario a la derecha (precio, stock…). También se busca. */
  detalle?: string;
  /** Se muestra pero no se puede elegir (ej. sin stock). */
  deshabilitada?: boolean;
}

interface AutocompletarProps {
  label: string;
  valor: string | number;
  onChange: (nuevo: string) => void;
  opciones: OpcionAutocompletar[];
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  /** Texto cuando nada coincide con la búsqueda. */
  textoSinResultados?: string;
  /** Máximo de resultados visibles a la vez (default 50). */
  maxResultados?: number;
  autoFocus?: boolean;
  /** Entrada fija al final de la lista que dispara una acción. */
  accion?: { texto: string; onSeleccionar: () => void };
}

// "Pantálla" → "pantalla": comparación sin tildes ni mayúsculas.
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export default function Autocompletar({
  label,
  valor,
  onChange,
  opciones,
  placeholder = 'Escribí para buscar…',
  disabled = false,
  error,
  textoSinResultados = 'No hay coincidencias.',
  maxResultados = 50,
  autoFocus = false,
  accion,
}: AutocompletarProps) {
  const idAuto = useId();
  const listaId = `${idAuto}-lista`;
  const contenedorRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);

  const seleccionada = opciones.find((op) => String(op.valor) === String(valor)) ?? null;

  // Mientras se escribe, `busqueda` manda; cerrado, el input
  // muestra el texto de la opción elegida.
  const [busqueda, setBusqueda] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  // Todas las palabras tienen que aparecer (en cualquier orden):
  // "pant sams" encuentra "Pantalla Samsung A54".
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const coincidencias = opciones
    .filter((op) => {
      if (palabras.length === 0) return true;
      const pajar = normalizar(`${op.texto} ${op.detalle ?? ''}`);
      return palabras.every((p) => pajar.includes(p));
    })
    .slice(0, maxResultados);

  // La acción (si hay) ocupa el último índice navegable.
  const indiceAccion = accion ? coincidencias.length : -1;
  const totalItems = coincidencias.length + (accion ? 1 : 0);

  function abrir() {
    if (disabled) return;
    setAbierto(true);
    setBusqueda('');
    const indice = coincidenciasIndice('');
    setActivo(indice);
  }

  // Al abrir, la opción resaltada es la ya elegida (si hay).
  function coincidenciasIndice(texto: string): number {
    if (texto || !seleccionada) return 0;
    const i = opciones.findIndex((op) => op.valor === seleccionada.valor);
    return i >= 0 && i < maxResultados ? i : 0;
  }

  function cerrar() {
    setAbierto(false);
    setBusqueda('');
  }

  function elegir(op: OpcionAutocompletar) {
    if (op.deshabilitada) return;
    onChange(String(op.valor));
    cerrar();
  }

  function ejecutarAccion() {
    cerrar();
    accion?.onSeleccionar();
  }

  function moverActivo(nuevo: number) {
    setActivo(nuevo);
    // Mantener visible la opción resaltada al moverse con el teclado.
    document.getElementById(`${listaId}-${nuevo}`)?.scrollIntoView({ block: 'nearest' });
  }

  function alTeclear(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!abierto && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      abrir();
      return;
    }
    if (!abierto) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moverActivo(Math.max(Math.min(activo + 1, totalItems - 1), 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moverActivo(Math.max(activo - 1, 0));
    } else if (e.key === 'Enter') {
      // Enter elige en vez de enviar el formulario.
      e.preventDefault();
      if (activo === indiceAccion) {
        ejecutarAccion();
        return;
      }
      const op = coincidencias[activo];
      if (op) elegir(op);
    } else if (e.key === 'Escape') {
      // Que el Escape cierre la lista y no el Modal que la contiene.
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      cerrar();
    } else if (e.key === 'Tab') {
      cerrar();
    }
  }

  const textoInput = abierto ? busqueda : (seleccionada?.texto ?? '');

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idAuto} className="text-xs font-medium text-texto-2">
        {label}
      </label>

      <div
        ref={contenedorRef}
        className="relative"
        // Al salir el foco de todo el componente (input + lista) se cierra.
        onBlur={(e) => {
          if (!contenedorRef.current?.contains(e.relatedTarget as Node | null)) cerrar();
        }}
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-texto-2" />
        <input
          id={idAuto}
          type="text"
          role="combobox"
          aria-expanded={abierto}
          aria-controls={listaId}
          aria-autocomplete="list"
          aria-activedescendant={
            abierto && activo < totalItems ? `${listaId}-${activo}` : undefined
          }
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
          value={textoInput}
          placeholder={seleccionada && abierto ? seleccionada.texto : placeholder}
          onFocus={abrir}
          onClick={() => !abierto && abrir()}
          onChange={(e) => {
            setBusqueda(e.target.value);
            setAbierto(true);
            setActivo(0);
          }}
          onKeyDown={alTeclear}
          className={`
            h-10 w-full rounded-lg bg-panel-2 pl-9 pr-9 text-sm text-texto
            border outline-none transition-colors placeholder:text-texto-2/50
            disabled:cursor-not-allowed disabled:opacity-60
            ${error ? 'border-error' : 'border-white/10 focus:border-primario'}
          `.replace(/\s+/g, ' ')}
        />

        {/* Limpiar la selección */}
        {seleccionada && !disabled && (
          <button
            type="button"
            aria-label="Quitar selección"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange('');
              cerrar();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-texto-2 transition-colors hover:text-texto"
          >
            <X className="size-4" />
          </button>
        )}

        {abierto && (
          <ul
            ref={listaRef}
            id={listaId}
            role="listbox"
            className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-white/10 bg-panel-2 py-1 shadow-2xl"
          >
            {coincidencias.length === 0 ? (
              <li className="px-3 py-2 text-sm text-texto-2">{textoSinResultados}</li>
            ) : (
              coincidencias.map((op, i) => {
                const esElegida = seleccionada?.valor === op.valor;
                return (
                  <li
                    key={op.valor}
                    id={`${listaId}-${i}`}
                    role="option"
                    aria-selected={esElegida}
                    aria-disabled={op.deshabilitada}
                    // mousedown + preventDefault: elegir sin perder el foco
                    // (si no, el blur cierra la lista antes del click).
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(op)}
                    onMouseEnter={() => setActivo(i)}
                    className={`
                      flex items-center justify-between gap-3 px-3 py-2 text-sm
                      ${op.deshabilitada ? 'cursor-not-allowed text-texto-2/50' : 'cursor-pointer text-texto'}
                      ${i === activo && !op.deshabilitada ? 'bg-primario/10' : ''}
                    `.replace(/\s+/g, ' ')}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {esElegida ? (
                        <Check className="size-4 shrink-0 text-primario" />
                      ) : (
                        <span className="size-4 shrink-0" />
                      )}
                      <span className="truncate">{op.texto}</span>
                    </span>
                    {op.detalle && (
                      <span className="shrink-0 text-xs text-texto-2">{op.detalle}</span>
                    )}
                  </li>
                );
              })
            )}

            {accion && (
              <li
                id={`${listaId}-${indiceAccion}`}
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={ejecutarAccion}
                onMouseEnter={() => setActivo(indiceAccion)}
                className={`mt-1 cursor-pointer border-t border-white/10 px-3 py-2 text-sm font-medium text-primario ${
                  activo === indiceAccion ? 'bg-primario/10' : ''
                }`}
              >
                <span className="ml-6">{accion.texto}</span>
              </li>
            )}
          </ul>
        )}
      </div>

      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}
