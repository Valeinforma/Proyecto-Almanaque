'use client';

// ============================================================
// components/forms/RepuestoForm.tsx — FORMULARIO DE REPUESTOS
// ------------------------------------------------------------
// Igual que ServicioForm + el campo `stock` (entero >= 0).
//
// OJO con el stock inicial al EDITAR: el backend acepta el
// número que mandemos y lo pone tal cual (no lo "suma"). Es el
// valor de verdad del inventario — cuidado al cambiarlo.
//
// Uso:
//   <RepuestoForm onGuardar={crear} onCancelar={volver} />
//   <RepuestoForm inicial={repuesto} ... />
// ============================================================

import { useEffect, useState } from 'react';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import TextArea from '@/components/TextArea/TextArea';
import CampoDinero from '@/components/CampoDinero/CampoDinero';
import CampoImagen from '@/components/CampoImagen/CampoImagen';
import { MENSAJE_MONTO_INVALIDO, montoATexto, parsearMonto } from '@/lib/dinero';
import { api, subirImagen } from '@/lib/api';
import type { IRepuesto, IRepuestoInput } from '@/interfaces/IRepuesto';

interface RepuestoFormProps {
  inicial?: IRepuesto;
  onGuardar: (datos: IRepuestoInput) => Promise<void>;
  onCancelar: () => void;
}

export default function RepuestoForm({ inicial, onGuardar, onCancelar }: RepuestoFormProps) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '');
  const [marca, setMarca] = useState(inicial?.marca ?? '');
  const [marcas, setMarcas] = useState<string[]>([]);
  const [precio, setPrecio] = useState(inicial ? montoATexto(inicial.precio) : '');
  const [stock, setStock] = useState(inicial ? String(inicial.stock) : '0');
  const [activo, setActivo] = useState(inicial?.activo ?? true);

  // Foto: archivo nuevo pendiente de subir + URL ya guardada.
  const [archivo, setArchivo] = useState<File | null>(null);
  const [imagenUrl, setImagenUrl] = useState<string | null>(inicial?.imagenUrl ?? null);

  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [errorBackend, setErrorBackend] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Sugerencias: marcas ya cargadas en otros repuestos.
  useEffect(() => {
    let vigente = true;
    api.get<string[]>('/repuestos/marcas').then((l) => vigente && setMarcas(l)).catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  async function alEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    // ---------- validación ----------
    const precioNum = parsearMonto(precio);
    const stockNum = Number(stock);

    if (!nombre.trim()) {
      setErrorLocal('El nombre es obligatorio.');
      return;
    }
    if (precioNum === null) {
      setErrorLocal(precio.trim() ? MENSAJE_MONTO_INVALIDO : 'El precio es obligatorio.');
      return;
    }
    if (precioNum <= 0 || precioNum > 99999999) {
      setErrorLocal('El precio debe ser mayor a 0 y menor a 100.000.000.');
      return;
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      setErrorLocal('El stock debe ser un número entero mayor o igual a 0.');
      return;
    }
    // Todo lo activo puede aparecer en la tienda: tiene que tener foto.
    if (activo && !archivo && !imagenUrl) {
      setErrorLocal('La foto es obligatoria para los repuestos activos (se muestran en la tienda).');
      return;
    }

    setErrorLocal(null);
    setErrorBackend(null);
    setEnviando(true);

    // ---------- foto (subida previa al guardado) ----------
    let urlFinal = imagenUrl;
    if (archivo) {
      try {
        urlFinal = await subirImagen('repuestos', archivo);
        setImagenUrl(urlFinal);
        setArchivo(null);
      } catch (err) {
        setErrorBackend(err instanceof Error ? err.message : 'No se pudo subir la imagen');
        setEnviando(false);
        return;
      }
    }

    const datos: IRepuestoInput = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      marca: marca.trim() || null,
      precio: precioNum,
      stock: stockNum,
      activo,
      imagenUrl: urlFinal,
    };

    try {
      await onGuardar(datos);
    } catch (err) {
      setErrorBackend(err instanceof Error ? err.message : 'Error al guardar');
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={alEnviar} className="flex flex-col gap-4">
      <Input
        label="Nombre *"
        maxLength={150}
        valor={nombre}
        onChange={setNombre}
        placeholder="Batería Lenovo"
        disabled={enviando}
      />

      <Input
        label="Marca"
        maxLength={100}
        valor={marca}
        onChange={setMarca}
        placeholder="Samsung, Apple, Genérico…"
        list="repuesto-marcas"
        autoComplete="off"
        disabled={enviando}
      />
      <datalist id="repuesto-marcas">
        {marcas.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <TextArea
        label="Descripción"
        maxLength={1000}
        valor={descripcion}
        onChange={setDescripcion}
        placeholder="Modelo compatible, características…"
        disabled={enviando}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoDinero
          label="Precio *"
          valor={precio}
          onChange={setPrecio}
          placeholder="25.000"
          disabled={enviando}
        />
        <Input
          type="number"
          label="Stock *"
          max={1000000}
          valor={stock}
          onChange={setStock}
          placeholder="10"
          min={0}
          disabled={enviando}
        />
      </div>

      <CampoImagen
        label="Foto del repuesto *"
        urlActual={imagenUrl}
        onCambio={setArchivo}
        onQuitarGuardada={() => setImagenUrl(null)}
        disabled={enviando}
      />

      <label className="flex cursor-pointer items-center gap-2 text-sm text-texto-2">
        <input
          type="checkbox"
          checked={activo}
          onChange={(e) => setActivo(e.target.checked)}
          disabled={enviando}
          className="size-4 accent-[#38bdf8]"
        />
        Activo (se puede agregar a órdenes)
      </label>

      {errorBackend && (
        <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
          {errorBackend}
        </p>
      )}
      {errorLocal && (
        <p className="rounded-lg border border-aviso/30 bg-aviso/10 px-3 py-2 text-sm text-aviso">
          {errorLocal}
        </p>
      )}

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variante="ghost" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" loading={enviando}>
          {inicial ? 'Guardar cambios' : 'Crear repuesto'}
        </Button>
      </div>
    </form>
  );
}
