'use client';

// ============================================================
// components/PreciosVista/PreciosVista.tsx — /precios (solo Admin)
// ------------------------------------------------------------
// Ajuste masivo de precios de repuestos y/o servicios: % o monto
// fijo (negativo = baja), filtro por marca y vista previa antes de
// aplicar. Aplicar es todo o nada en el backend.
// ============================================================

import { useEffect, useState } from 'react';
import Button from '@/components/Button/Button';
import CampoDinero from '@/components/CampoDinero/CampoDinero';
import { MENSAJE_MONTO_INVALIDO, parsearMonto } from '@/lib/dinero';
import AccesoRestringido from '@/components/AccesoRestringido/AccesoRestringido';
import { api } from '@/lib/api';
import { useSesion } from '@/lib/auth';
import { formatearPesos } from '@/lib/formato';
import type {
  IAjustePrecios,
  IAjusteVistaPrevia,
  ModoAjuste,
  ObjetivoAjuste,
} from '@/interfaces/IPrecios';

const selectClase =
  'h-10 w-full rounded-lg border border-white/10 bg-panel-2 px-3 text-sm text-texto outline-none focus:border-primario';

export default function PreciosVista() {
  const sesion = useSesion();
  if (sesion?.rol !== 'Admin') {
    return <AccesoRestringido mensaje="El ajuste masivo de precios es solo para Administradores." />;
  }
  return <Ajuste />;
}

function Ajuste() {
  const [objetivo, setObjetivo] = useState<ObjetivoAjuste>('Repuestos');
  const [modo, setModo] = useState<ModoAjuste>('Porcentaje');
  const [valor, setValor] = useState('');
  const [marca, setMarca] = useState('');
  const [soloActivos, setSoloActivos] = useState(true);
  const [redondear, setRedondear] = useState(true);
  const [marcas, setMarcas] = useState<string[]>([]);

  const [previa, setPrevia] = useState<IAjusteVistaPrevia | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  useEffect(() => {
    api.get<string[]>('/repuestos/marcas').then(setMarcas).catch(() => {});
  }, []);

  function armar(): IAjustePrecios | null {
    const n = parsearMonto(valor);
    if (valor.trim() && n === null) {
      setError(MENSAJE_MONTO_INVALIDO);
      return null;
    }
    if (!n) {
      setError('Ingresá un valor distinto de 0 (negativo para bajar precios).');
      return null;
    }
    return {
      objetivo,
      modo,
      valor: n,
      marca: marca || null,
      soloActivos,
      redondearEntero: redondear,
    };
  }

  async function verPrevia() {
    const datos = armar();
    if (!datos) return;
    setError(null);
    setExito(null);
    setTrabajando(true);
    try {
      setPrevia(await api.post<IAjusteVistaPrevia>('/precios/ajuste/vista-previa', datos));
    } catch (e) {
      setPrevia(null);
      setError(e instanceof Error ? e.message : 'No se pudo calcular la vista previa');
    } finally {
      setTrabajando(false);
    }
  }

  async function aplicar() {
    const datos = armar();
    if (!datos || !previa) return;
    if (!window.confirm(`¿Actualizar ${previa.total} precios? Esta acción modifica el catálogo.`)) return;
    setError(null);
    setTrabajando(true);
    try {
      const r = await api.post<{ mensaje: string }>('/precios/ajuste', datos);
      setExito(r.mensaje);
      setPrevia(null);
      setValor('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo aplicar el ajuste');
    } finally {
      setTrabajando(false);
    }
  }

  // Cualquier cambio de parámetros invalida la vista previa.
  const cambiar = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPrevia(null);
    setExito(null);
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="rounded-xl border border-white/10 bg-panel p-5">
        <h2 className="mb-4 text-base font-semibold text-texto">Ajuste masivo de precios</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-texto-2">
            Qué ajustar
            <select
              className={selectClase}
              value={objetivo}
              onChange={(e) => cambiar(setObjetivo)(e.target.value as ObjetivoAjuste)}
            >
              <option value="Repuestos">Repuestos</option>
              <option value="Servicios">Servicios</option>
              <option value="Ambos">Repuestos y servicios</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-medium text-texto-2">
            Tipo de ajuste
            <select
              className={selectClase}
              value={modo}
              onChange={(e) => cambiar(setModo)(e.target.value as ModoAjuste)}
            >
              <option value="Porcentaje">Porcentaje (%)</option>
              <option value="MontoFijo">Monto fijo ($)</option>
            </select>
          </label>

          <CampoDinero
            label={modo === 'Porcentaje' ? 'Porcentaje (ej. 10 o -5)' : 'Monto (ej. 1.500 o -200)'}
            valor={valor}
            onChange={cambiar(setValor)}
            permitirNegativo
            enPesos={modo === 'MontoFijo'}
          />

          <label className="flex flex-col gap-1.5 text-xs font-medium text-texto-2">
            Marca (solo repuestos)
            <select
              className={selectClase}
              value={marca}
              onChange={(e) => cambiar(setMarca)(e.target.value)}
            >
              <option value="">Todas</option>
              {marcas.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-5 text-sm text-texto-2">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={soloActivos}
              onChange={(e) => cambiar(setSoloActivos)(e.target.checked)}
              className="size-4 accent-[#38bdf8]"
            />
            Solo activos
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={redondear}
              onChange={(e) => cambiar(setRedondear)(e.target.checked)}
              className="size-4 accent-[#38bdf8]"
            />
            Redondear al peso
          </label>
        </div>
        {marca && objetivo !== 'Repuestos' && (
          <p className="mt-3 text-xs text-aviso">
            Los servicios no tienen marca: con una marca elegida solo se ajustan repuestos.
          </p>
        )}

        <div className="mt-5 flex gap-3">
          <Button variante="secondary" onClick={verPrevia} loading={trabajando && !previa}>
            Ver vista previa
          </Button>
          <Button
            onClick={aplicar}
            disabled={!previa || previa.total === 0 || previa.invalidas > 0 || trabajando}
          >
            Aplicar ajuste
          </Button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>
        )}
        {exito && (
          <p className="mt-4 rounded-lg border border-exito/30 bg-exito/10 px-3 py-2 text-sm text-exito">{exito}</p>
        )}
      </div>

      {previa && (
        <div className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-panel">
          <p className="p-3 text-sm text-texto-2">
            {previa.total} ítem(s) afectados
            {previa.invalidas > 0 && (
              <span className="ml-2 text-error">
                · {previa.invalidas} quedarían con precio ≤ 0 o fuera de rango (no se puede aplicar)
              </span>
            )}
          </p>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-texto-2">
              <tr>
                <th className="p-3 font-medium">Tipo</th>
                <th className="p-3 font-medium">Nombre</th>
                <th className="p-3 font-medium">Marca</th>
                <th className="p-3 text-right font-medium">Actual</th>
                <th className="p-3 text-right font-medium">Nuevo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {previa.filas.map((f) => (
                <tr key={`${f.tipo}-${f.id}`}>
                  <td className="p-3 text-texto-2">{f.tipo}</td>
                  <td className="p-3 text-texto">{f.nombre}</td>
                  <td className="p-3 text-texto-2">{f.marca ?? '—'}</td>
                  <td className="p-3 text-right text-texto-2">{formatearPesos(f.precioActual)}</td>
                  <td
                    className={`p-3 text-right font-semibold ${f.precioNuevo <= 0 ? 'text-error' : 'text-primario'}`}
                  >
                    {formatearPesos(f.precioNuevo)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
