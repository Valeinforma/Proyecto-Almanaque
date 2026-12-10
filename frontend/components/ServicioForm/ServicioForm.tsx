'use client';

// ============================================================
// components/forms/ServicioForm.tsx — FORMULARIO DE SERVICIOS
// ------------------------------------------------------------
// Mismo patrón que ClienteForm/EquipoForm: controlado, validación
// local, errores del backend, sin fetch propio.
//
// Campos (CatalogoDtos.ServicioCreateDto):
//   nombre * · precio * · descripcion · activo
// `activo` = si está desactivado, el backend lo excluye de las
// órdenes (y de la lista `?activo=true`), pero sigue existiendo
// en las órdenes viejas.
//
// Uso:
//   <ServicioForm onGuardar={crear} onCancelar={volver} />
//   <ServicioForm inicial={servicio} ... />
// ============================================================

import { useState } from 'react';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import TextArea from '@/components/TextArea/TextArea';
import CampoDinero from '@/components/CampoDinero/CampoDinero';
import CampoImagen from '@/components/CampoImagen/CampoImagen';
import { MENSAJE_MONTO_INVALIDO, montoATexto, parsearMonto } from '@/lib/dinero';
import { subirImagen } from '@/lib/api';
import { useSesion } from '@/lib/auth';
import type { IServicio, IServicioInput } from '@/interfaces/IServicio';

interface ServicioFormProps {
  inicial?: IServicio;
  onGuardar: (datos: IServicioInput) => Promise<void>;
  onCancelar: () => void;
}

export default function ServicioForm({ inicial, onGuardar, onCancelar }: ServicioFormProps) {
  const sesion = useSesion();
  // Regla de negocio: las fotos de SERVICIOS las sube solo Admin.
  // (Técnicos gestionan servicios, pero la foto de catálogo de
  // servicios es exclusiva del administrador.)
  const puedeSubirFoto = sesion?.rol === 'Admin';

  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '');
  const [precio, setPrecio] = useState(inicial ? montoATexto(inicial.precio) : '');
  // Sin foto un servicio no puede estar activo (se muestra en la tienda).
  // Quien no sube fotos (Técnico) y no tiene una foto ya cargada no puede
  // activarlo: queda inactivo y el checkbox bloqueado, con el motivo a la vista.
  const sinFotoPosible = !puedeSubirFoto && !inicial?.imagenUrl;
  const [activoElegido, setActivoElegido] = useState(inicial?.activo ?? true);
  const activo = sinFotoPosible ? false : activoElegido;

  // Foto: archivo nuevo pendiente de subir + URL ya guardada.
  const [archivo, setArchivo] = useState<File | null>(null);
  const [imagenUrl, setImagenUrl] = useState<string | null>(inicial?.imagenUrl ?? null);

  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [errorBackend, setErrorBackend] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    // ---------- validación ----------
    const precioNum = parsearMonto(precio);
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
    // Todo lo activo aparece en la tienda: tiene que tener foto.
    const tieneFoto = puedeSubirFoto ? Boolean(archivo || imagenUrl) : Boolean(inicial?.imagenUrl);
    if (activo && !tieneFoto) {
      setErrorLocal(
        puedeSubirFoto
          ? 'La foto es obligatoria para los servicios activos (se muestran en la tienda).'
          : 'Sin foto el servicio no puede estar activo: desmarcá «Activo» y pedile a un Administrador que cargue la foto.'
      );
      return;
    }

    setErrorLocal(null);
    setErrorBackend(null);
    setEnviando(true);

    // ---------- foto (solo Admin; subida previa al guardado) ----------
    let urlFinal = inicial?.imagenUrl ?? null;
    if (puedeSubirFoto) {
      urlFinal = imagenUrl;
      if (archivo) {
        try {
          urlFinal = await subirImagen('servicios', archivo);
          setImagenUrl(urlFinal);
          setArchivo(null);
        } catch (err) {
          setErrorBackend(err instanceof Error ? err.message : 'No se pudo subir la imagen');
          setEnviando(false);
          return;
        }
      }
    }

    const datos: IServicioInput = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      precio: precioNum,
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
        placeholder="Cambio de pantalla"
        disabled={enviando}
      />

      <TextArea
        label="Descripción"
        maxLength={1000}
        valor={descripcion}
        onChange={setDescripcion}
        placeholder="Qué incluye el servicio…"
        disabled={enviando}
      />

      <CampoDinero
        label="Precio *"
        valor={precio}
        onChange={setPrecio}
        placeholder="15.000"
        disabled={enviando}
      />

      {/* Foto de catálogo: visible solo para Admin (regla de rol). */}
      {puedeSubirFoto && (
        <CampoImagen
          label="Foto del servicio *"
          urlActual={imagenUrl}
          onCambio={setArchivo}
          onQuitarGuardada={() => setImagenUrl(null)}
          disabled={enviando}
        />
      )}

      {/* Checkbox simple: estado del ítem en el catálogo */}
      <label className="flex cursor-pointer items-center gap-2 text-sm text-texto-2">
        <input
          type="checkbox"
          checked={activo}
          onChange={(e) => setActivoElegido(e.target.checked)}
          disabled={enviando || sinFotoPosible}
          className="size-4 accent-[#38bdf8]"
        />
        Activo (disponible para nuevas órdenes)
      </label>
      {sinFotoPosible && (
        <p className="-mt-2 text-xs text-texto-2">
          Se guarda como inactivo: la foto la carga un Administrador, y recién entonces se puede activar.
        </p>
      )}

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
          {inicial ? 'Guardar cambios' : 'Crear servicio'}
        </Button>
      </div>
    </form>
  );
}
