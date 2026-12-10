'use client';

// ============================================================
// lib/configuracion.ts — DATOS DEL TALLER
// ------------------------------------------------------------
// Nombre, teléfono, email y dirección que se imprimen en
// facturas y remitos. Viven en la base (GET/PUT
// /api/configuracion): son los mismos para todos los usuarios.
// Leer: cualquier rol. Guardar: solo Admin.
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export interface ConfigTaller {
  nombre: string;
  telefono: string;
  email: string;
  direccion: string;
}

export const CONFIG_VACIA: ConfigTaller = {
  nombre: '',
  telefono: '',
  email: '',
  direccion: '',
};

// La API manda null en los campos vacíos; los inputs quieren ''.
type ConfigApi = { [K in keyof ConfigTaller]: string | null };

function desdeApi(c: ConfigApi): ConfigTaller {
  return {
    nombre: c.nombre ?? '',
    telefono: c.telefono ?? '',
    email: c.email ?? '',
    direccion: c.direccion ?? '',
  };
}

export async function obtenerConfigTaller(): Promise<ConfigTaller> {
  return desdeApi(await api.get<ConfigApi>('/configuracion'));
}

export async function guardarConfigTaller(config: ConfigTaller): Promise<ConfigTaller> {
  return desdeApi(await api.put<ConfigApi>('/configuracion', config));
}

// Para los comprobantes: si la lectura falla se imprime el
// encabezado por defecto en vez de romper la pantalla.
export function useConfigTaller(): ConfigTaller {
  const [config, setConfig] = useState<ConfigTaller>(CONFIG_VACIA);

  useEffect(() => {
    let vigente = true;
    obtenerConfigTaller()
      .then((c) => vigente && setConfig(c))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  return config;
}
