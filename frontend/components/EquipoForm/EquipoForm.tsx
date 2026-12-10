'use client';

// ============================================================
// components/forms/EquipoForm.tsx — FORMULARIO DE EQUIPOS
// ------------------------------------------------------------
// Mismo patrón que ClienteForm (Parte 3): controlado + validación
// local + errores del backend, sin fetch propio.
//
// Diferencia: el equipo PERTENECE a un cliente → lleva un Select
// con el listado de clientes que le pasa el padre.
//
// Uso:
//   <EquipoForm clientes={lista} onGuardar={crear} ... />
//   <EquipoForm clientes={lista} inicial={equipo} ... />
//   <EquipoForm clientes={lista} clienteIdInicial={id} ... />
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import Select from '@/components/Select/Select';
import { TIPOS_EQUIPO } from '@/types/equipos';
import Autocompletar from '@/components/Autocompletar/Autocompletar';
import type { ICliente } from '@/interfaces/ICliente';
import type { IEquipo, IEquipoInput } from '@/interfaces/IEquipo';

interface EquipoFormProps {
  clientes: ICliente[]; // listado para el Select (lo carga el padre)
  inicial?: IEquipo; // presente → modo edición
  /**
   * Cliente preseleccionado en el ALTA (sin `inicial`). Lo usa el
   * modal "Nuevo equipo" de /ordenes/nueva para no obligar a
   * volver a elegir al dueño que ya está en la orden.
   */
  clienteIdInicial?: number;
  onGuardar: (datos: IEquipoInput) => Promise<void>;
  onCancelar: () => void;
}

function estadoInicial(inicial?: IEquipo, clienteIdInicial?: number) {
  // Edición manda; si no hay `inicial`, el dueño viene por prop.
  const clienteId = inicial
    ? String(inicial.clienteId)
    : clienteIdInicial
      ? String(clienteIdInicial)
      : '';

  return {
    clienteId,
    // Un tipo viejo fuera de la lista queda vacío: hay que elegir uno.
    tipo: TIPOS_EQUIPO.find((t) => t.toLowerCase() === inicial?.tipo?.toLowerCase()) ?? '',
    marca: inicial?.marca ?? '',
    modelo: inicial?.modelo ?? '',
    imei: inicial?.imei ?? '',
    descripcion: inicial?.descripcion ?? '',
  };
}

export default function EquipoForm({
  clientes,
  inicial,
  clienteIdInicial,
  onGuardar,
  onCancelar,
}: EquipoFormProps) {
  const [campos, setCampos] = useState(() => estadoInicial(inicial, clienteIdInicial));
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [errorBackend, setErrorBackend] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Sugerencias: marcas ya cargadas y, al elegir marca, sus modelos.
  const [marcas, setMarcas] = useState<string[]>([]);
  const [modelos, setModelos] = useState<string[]>([]);

  useEffect(() => {
    let vigente = true;
    api.get<string[]>('/equipos/marcas').then((l) => vigente && setMarcas(l)).catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  const marcaActual = campos.marca.trim();
  useEffect(() => {
    let vigente = true;
    const espera = setTimeout(() => {
      api
        .get<string[]>(`/equipos/modelos?marca=${encodeURIComponent(marcaActual)}`)
        .then((l) => vigente && setModelos(l))
        .catch(() => vigente && setModelos([]));
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [marcaActual]);

  const cambiar = (campo: keyof typeof campos) => (valor: string) =>
    setCampos((c) => ({ ...c, [campo]: valor }));

  async function alEnviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;

    // ---------- validación ----------
    if (!campos.clienteId) {
      setErrorLocal('Elegí el cliente dueño del equipo.');
      return;
    }
    if (!campos.tipo || !campos.marca.trim() || !campos.modelo.trim()) {
      setErrorLocal('Completá el tipo, la marca y el modelo del equipo.');
      return;
    }
    const imeiLimpio = campos.imei.replace(/[\s-]/g, '');
    if (imeiLimpio && !/^\d{15}$/.test(imeiLimpio)) {
      setErrorLocal('El IMEI debe tener 15 dígitos.');
      return;
    }

    setErrorLocal(null);
    setErrorBackend(null);
    setEnviando(true);

    const datos: IEquipoInput = {
      clienteId: Number(campos.clienteId),
      tipo: campos.tipo,
      marca: campos.marca.trim(),
      modelo: campos.modelo.trim(),
      imei: campos.imei.replace(/[\s-]/g, '') || null,
      descripcion: campos.descripcion.trim() || null,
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
      {/* Dueño: obligatorio — primero porque da contexto al resto */}
      <Autocompletar
        label="Cliente *"
        valor={campos.clienteId}
        onChange={cambiar('clienteId')}
        placeholder="Buscá por nombre o teléfono…"
        textoSinResultados="Ningún cliente coincide."
        opciones={clientes.map((c) => ({
          valor: c.id,
          texto: `${c.nombre} ${c.apellido}`,
          detalle: c.telefono ?? undefined,
        }))}
        disabled={enviando}
      />

      {/* Datos del equipo en grilla */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Select
          label="Tipo *"
          valor={campos.tipo}
          onChange={cambiar('tipo')}
          placeholder="Elegí…"
          opciones={TIPOS_EQUIPO.map((t) => ({ valor: t, texto: t }))}
          disabled={enviando}
        />
        <Input
          label="Marca *"
          maxLength={100}
          valor={campos.marca}
          onChange={cambiar('marca')}
          placeholder="Lenovo"
          list="equipo-marcas"
          autoComplete="off"
          disabled={enviando}
        />
        <Input
          label="Modelo *"
          maxLength={100}
          valor={campos.modelo}
          onChange={cambiar('modelo')}
          placeholder="IdeaPad 3"
          list="equipo-modelos"
          autoComplete="off"
          disabled={enviando}
        />
        <datalist id="equipo-marcas">
          {marcas.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <datalist id="equipo-modelos">
          {modelos.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>

      <Input
        label="IMEI"
        maxLength={20}
        inputMode="numeric"
        valor={campos.imei}
        onChange={cambiar('imei')}
        placeholder="356938035643809 (15 dígitos)"
        disabled={enviando}
      />

      <Input
        label="Descripción"
        maxLength={1000}
        valor={campos.descripcion}
        onChange={cambiar('descripcion')}
        placeholder="Detalle visual, accesorios que trae, falla inicial…"
        disabled={enviando}
      />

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
          {inicial ? 'Guardar cambios' : 'Crear equipo'}
        </Button>
      </div>
    </form>
  );
}
