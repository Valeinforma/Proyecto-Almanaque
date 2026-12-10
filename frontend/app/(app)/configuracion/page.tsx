'use client';

// ============================================================
// app/(app)/configuracion/page.tsx — CONFIGURACIÓN (Parte 8)
// (ROOM_MAP §3: menú /configuracion)
// ------------------------------------------------------------
// Tres bloques, con alcances HONESTOS sobre lo que el backend
// sí y no soporta hoy:
//
// 1. DATOS DEL TALLER — GET/PUT /api/configuracion
//    (lib/configuracion.ts). Compartidos por todos los
//    usuarios; se imprimen en facturas y remitos.
//
// 2. MI CONTRASEÑA — PUT /api/auth/password (pide la actual).
//    La ven TODOS los roles; Técnico y Recepción solo ven este
//    bloque (los datos del taller y el sistema son del Admin).
//
// 3. SISTEMA — ping al health del backend (GET /, en la raíz,
//    NO bajo /api), datos de la sesión y del stack.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { Building, KeyRound, Server, RefreshCw } from 'lucide-react';
import Button from '@/components/Button/Button';
import Input from '@/components/Input/Input';
import { API_URL } from '@/lib/api';
import { cambiarMiPassword, tieneRol, useSesion } from '@/lib/auth';
import { CONFIG_VACIA, guardarConfigTaller, obtenerConfigTaller } from '@/lib/configuracion';
import { emailValido, MENSAJE_EMAIL, MENSAJE_TELEFONO, telefonoValido } from '@/lib/validaciones';
import type { ConfigTaller } from '@/lib/configuracion';

// Estado del health check del backend.
type EstadoApi = 'probando' | 'ok' | 'error';

export default function ConfiguracionPage() {
  const sesion = useSesion();
  const esAdmin = tieneRol('Admin');

  // ========================================================
  // 1) Datos del taller
  // ========================================================
  const [taller, setTaller] = useState<ConfigTaller>(CONFIG_VACIA);
  const [tallerGuardado, setTallerGuardado] = useState(false);

  const [tallerError, setTallerError] = useState<string | null>(null);
  const [tallerCargando, setTallerCargando] = useState(true);
  const [tallerEnviando, setTallerEnviando] = useState(false);
  // Si la lectura falló no se permite guardar: pisaría los datos con vacíos.
  const [tallerLeido, setTallerLeido] = useState(false);

  useEffect(() => {
    obtenerConfigTaller()
      .then((config) => {
        setTaller(config);
        setTallerLeido(true);
      })
      .catch((err) =>
        setTallerError(err instanceof Error ? err.message : 'No se pudieron leer los datos')
      )
      .finally(() => setTallerCargando(false));
  }, []);

  const cambiarTaller =
    (campo: keyof ConfigTaller) => (valor: string) => {
      setTaller((c) => ({ ...c, [campo]: valor }));
      setTallerGuardado(false); // cualquier cambio invalida el ✓
    };

  async function guardarTaller(e: React.FormEvent) {
    e.preventDefault();
    if (tallerEnviando) return;

    if (!taller.nombre.trim()) {
      setTallerError('El nombre del taller es obligatorio.');
      return;
    }
    if (!telefonoValido(taller.telefono)) {
      setTallerError(MENSAJE_TELEFONO);
      return;
    }
    if (!emailValido(taller.email)) {
      setTallerError(MENSAJE_EMAIL);
      return;
    }

    setTallerError(null);
    setTallerEnviando(true);
    try {
      setTaller(await guardarConfigTaller(taller));
      setTallerGuardado(true);
    } catch (err) {
      setTallerError(err instanceof Error ? err.message : 'No se pudieron guardar los datos');
    } finally {
      setTallerEnviando(false);
    }
  }

  // ========================================================
  // 2) Mi contraseña
  // ========================================================
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [passOk, setPassOk] = useState(false);
  const [passEnviando, setPassEnviando] = useState(false);

  async function cambiarPassword(e: React.FormEvent) {
    e.preventDefault();
    if (passEnviando || !sesion) return;

    // ---------- validación ----------
    if (!actual) {
      setPassError('Ingresá tu contraseña actual.');
      return;
    }
    if (nueva.length < 6) {
      setPassError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (nueva !== repetir) {
      setPassError('Las contraseñas no coinciden.');
      return;
    }

    setPassError(null);
    setPassOk(false);
    setPassEnviando(true);

    try {
      await cambiarMiPassword(actual, nueva);
      setPassOk(true);
      setActual('');
      setNueva('');
      setRepetir('');
    } catch (err) {
      setPassError(err instanceof Error ? err.message : 'Error al cambiar la contraseña');
    } finally {
      setPassEnviando(false);
    }
  }

  // ========================================================
  // 3) Sistema: ping al health + sesión + stack
  // ========================================================
  const [estadoApi, setEstadoApi] = useState<EstadoApi>('probando');
  const [servicioApi, setServicioApi] = useState<string | null>(null);

  // El health vive en la RAÍZ del backend (Program.cs:
  // MapGet("/")), por eso usamos fetch directo con API_URL y
  // no api.get (que siempre pone /api por delante).
  // OJO: NO tocamos estado en el cuerpo de esta función —
  // el effect la llama y el linter (react-hooks/set-state-in-effect)
  // rastrearía el setState. Los .then() sí están permitidos.
  // El health vive en la RAÍZ del backend (Program.cs: MapGet("/")).
  // Con API_URL vacía (modo proxy, el default) usamos /api/salud, que
  // el server de Next reenvía a esa raíz. Si NEXT_PUBLIC_API_URL está
  // definida, el navegador llama directo al backend.
  const verificarApi = useCallback(() => {
    const urlSalud = API_URL ? `${API_URL}/` : '/api/salud';
    fetch(urlSalud)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ servicio: string; estado: string }>;
      })
      .then((datos) => {
        setServicioApi(datos.servicio);
        setEstadoApi(datos.estado === 'OK' ? 'ok' : 'error');
      })
      .catch(() => {
        setServicioApi(null);
        setEstadoApi('error');
      });
  }, []);

  useEffect(() => {
    verificarApi();
  }, [verificarApi]);

  // Re-verificar desde el botón (handler de evento: setState
  // directo permitido) — vuelve a la animación de "probando".
  function reverificar() {
    setEstadoApi('probando');
    verificarApi();
  }

  // ========================================================
  // Render
  // ========================================================
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-lg font-semibold text-texto">
        {esAdmin ? 'Configuración' : 'Mi cuenta'}
      </h1>
      <p className="mb-5 text-sm text-texto-2">
        {esAdmin
          ? 'Preferencias del sistema y datos de la instancia.'
          : `${sesion?.nombre ?? ''} · ${sesion?.rol ?? ''} · ${sesion?.email ?? ''}`}
      </p>

      {/* ---------- 1) Datos del taller (solo Admin) ---------- */}
      {esAdmin && (
      <section className="rounded-xl border border-white/10 bg-panel p-5">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-texto">
          <Building className="size-4 text-primario" />
          Datos del taller
        </h2>
        <p className="mb-4 text-xs text-texto-2">
          Se imprimen en las facturas y los remitos.
        </p>

        <form onSubmit={guardarTaller} noValidate className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nombre del taller *"
              maxLength={100}
              disabled={tallerCargando}
              valor={taller.nombre}
              onChange={cambiarTaller('nombre')}
              placeholder="TechFix Manager"
            />
            <Input
              label="Teléfono"
              type="tel"
              maxLength={30}
              disabled={tallerCargando}
              valor={taller.telefono}
              onChange={cambiarTaller('telefono')}
              placeholder="11 5555-5555"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              type="email"
              label="Email de contacto"
              maxLength={150}
              disabled={tallerCargando}
              valor={taller.email}
              onChange={cambiarTaller('email')}
              placeholder="contacto@techfix.com"
            />
            <Input
              label="Dirección"
              maxLength={255}
              disabled={tallerCargando}
              valor={taller.direccion}
              onChange={cambiarTaller('direccion')}
              placeholder="Av. Corrientes 1234, CABA"
            />
          </div>

          {tallerError && (
            <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
              {tallerError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            {tallerGuardado && (
              <span className="text-xs text-exito">Guardado ✓</span>
            )}
            <Button type="submit" loading={tallerEnviando} disabled={!tallerLeido}>
              Guardar datos
            </Button>
          </div>
        </form>
      </section>
      )}

      {/* ---------- 2) Mi contraseña (todos los roles) ---------- */}
      <section className={`${esAdmin ? 'mt-4 ' : ''}rounded-xl border border-white/10 bg-panel p-5`}>
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-texto">
            <KeyRound className="size-4 text-primario" />
            Cambiar mi contraseña
          </h2>

          <p className="mb-4 text-xs text-texto-2">
            Para cambiarla hace falta tu contraseña actual. Si entrás solo con
            Google, tu cuenta no tiene una contraseña propia para cambiar.
          </p>

          <form onSubmit={cambiarPassword} className="flex flex-col gap-4">
            <Input
              type="password"
              label="Contraseña actual *"
              valor={actual}
              onChange={setActual}
              autoComplete="current-password"
              disabled={passEnviando}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                type="password"
                label="Nueva contraseña *"
                valor={nueva}
                onChange={setNueva}
                placeholder="Mínimo 6 caracteres"
                autoComplete="new-password"
                disabled={passEnviando}
              />
              <Input
                type="password"
                label="Repetir contraseña *"
                valor={repetir}
                onChange={setRepetir}
                autoComplete="new-password"
                disabled={passEnviando}
              />
            </div>

            {passError && (
              <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">
                {passError}
              </p>
            )}
            {passOk && (
              <p className="rounded-lg border border-exito/30 bg-exito/10 px-3 py-2 text-sm text-exito">
                Contraseña actualizada. No hace falta volver a iniciar sesión.
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" loading={passEnviando}>
                Actualizar contraseña
              </Button>
            </div>
          </form>
      </section>

      {/* ---------- 3) Sistema (solo Admin) ---------- */}
      {esAdmin && (
      <section className="mt-4 rounded-xl border border-white/10 bg-panel p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-texto">
          <Server className="size-4 text-primario" />
          Sistema
        </h2>

        <div className="flex flex-col gap-3 text-sm">
          {/* Health del backend */}
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-texto-2">
              <span
                className={`size-2.5 rounded-full ${
                  estadoApi === 'ok'
                    ? 'bg-exito'
                    : estadoApi === 'error'
                      ? 'bg-error'
                      : 'animate-pulse bg-aviso'
                }`}
              />
              API {estadoApi === 'ok' ? 'conectada' : estadoApi === 'error' ? 'no responde' : 'verificando…'}
            </span>
            <span className="truncate text-xs text-texto-2">
              {servicioApi ?? (API_URL || 'proxy /api → API_URL')}
            </span>
            <Button
              type="button"
              variante="ghost"
              tamano="sm"
              onClick={reverificar}
              disabled={estadoApi === 'probando'}
            >
              <RefreshCw className="size-4" />
              Verificar
            </Button>
          </div>

          {/* Sesión actual */}
          <div className="flex justify-between gap-3 border-t border-white/5 pt-3">
            <span className="text-texto-2">Sesión actual</span>
            <span className="truncate text-right text-texto">
              {sesion?.nombre} · {sesion?.rol}{' '}
              <span className="text-texto-2">({sesion?.email})</span>
            </span>
          </div>

          {/* Stack */}
          <div className="flex justify-between gap-3 border-t border-white/5 pt-3">
            <span className="text-texto-2">Stack</span>
            <span className="text-right text-texto">
              Next.js 16 · React 19 · .NET 10 · PostgreSQL 18
            </span>
          </div>

          <div className="flex justify-between gap-3 border-t border-white/5 pt-3">
            <span className="text-texto-2">Rutas del frontend</span>
            <span className="text-right text-texto">17 pantallas (Parte 1-8)</span>
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
