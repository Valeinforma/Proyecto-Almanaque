# AGENTS.md

## Repository Structure

TechFix Manager — workspace con la API del backend, el frontend Next.js y la configuración de Supabase.

- `Backend/` — ASP.NET Core 10 Web API + EF Core (Npgsql/PostgreSQL), controllers, auth por headers
- `frontend/` — Next.js 16 (App Router, TypeScript, Tailwind 4), cliente del sistema y vitrina pública
- `supabase/` — configuración del CLI y migraciones de infraestructura (bucket de Storage para imágenes)
- `firebase.json` / `.firebaserc` — configuración de Firebase Auth como código (proveedor Google); se aplica con `npx firebase-tools deploy --only auth`
- `docs/` — documentación del proyecto: `ROOM_MAP_TechFix_Manager.txt`, `SDD_TechFix_Manager.txt`, `TDD_TechFix_Manager.txt`, `GUIA_SISTEMA_TechFix_Manager.md`, `ARQUITECTURA_FRONTEND.html`
- `.vscode/mcp.json` — MCP servers (el server `postgres` apunta a `techfix_db`)

## Backend (Backend/)

### Commands

```bash
cd Backend
dotnet run          # starts on http://localhost:5137
dotnet build        # compile only
dotnet ef migrations add <Nombre>   # crear migración
dotnet ef database update           # aplicar migraciones
dotnet ef migrations list           # ver migraciones aplicadas/pendientes
```

Seed de datos (PostgreSQL, re-ejecutable):

```powershell
& "D:\PostgresSQL\18\bin\psql.exe" -h localhost -p 5432 -U postgres -d techfix_db -f seed.sql
```

Swagger UI disponible en `/swagger` (siempre: local y producción; sin candado "Authorize" mientras `Auth:Habilitada=false`).

### Architecture

- **Controllers** (12): `AuthController`, `ClientesController`, `EquiposController`, `OrdenesController`, `ServiciosController`, `RepuestosController`, `UsuariosController`, `DashboardController`, `CatalogoPublicoController`, `ArchivoController`, `FacturasController`, `CajaController`
- `Models/` — 15 archivos: `Usuario`, `Cliente`, `Equipo`, `OrdenServicio`, `Servicio`, `Repuesto`, `OrdenDetalle`, `OrdenRepuestoDetalle`, `PasswordResetToken`, `EstadoOrden` (enum), `Roles` (constantes), `Caja`, `MovimientoCaja`, `Factura` (+ `FacturaItem`, `FacturaPago`), `FacturacionEnums` (`MetodoPago`, `TipoMovimientoCaja`, `EstadoCaja`, `TipoFactura`, `EstadoFactura`, `TipoItemFactura`)
- `Dtos/` — 9 archivos: Auth, Cliente, Equipo, Orden, Catalogo, Usuario, Dashboard, Factura, Caja
- `Services/` — `AuthService` (login + BCrypt + tokens de recuperación), `FirebaseAuthService` (verificación de ID tokens de Google), `EmailSender`/`ResendEmailSender` (envío del link de recuperación), `HeaderAuthenticationHandler` (autenticación por header), `SupabaseStorageService` (subida de imágenes), `CajaCalculos` (arqueo / caja abierta, compartido por Caja y Facturas)
- `Data/AppDbContext.cs` — 14 DbSets, precisiones decimales y relaciones
- `Migrations/` — esquema generado por EF Core
- `Program.cs` — DI, CORS, esquema de autenticación HeaderAuth, Swagger, HttpClient de Supabase/Firebase/Resend

### Database

- PostgreSQL 18 en `D:\PostgresSQL\18` (servicio Windows `postgresql-x64-18`)
- Base de datos: `techfix_db`, usuario `postgres`, password `postgres`, puerto 5432
- Cliente psql: `D:\PostgresSQL\18\bin\psql.exe`
- **NO tocar la base `electronicstore`**: pertenece a otro proyecto (`D:\Po\Proyecto-ale\ElectronicStore`)
- Esquema: solo vía EF Core, NO hay migraciones manuales. En local se aplican con `dotnet ef database update`; en Render el backend aplica las pendientes automáticamente al arrancar (`Program.cs`), porque no hay acceso al CLI dentro del contenedor
- Datos: `Backend/seed.sql`, re-ejecutable (TRUNCATE + INSERT + setval de secuencias)

### Auth (sin JWT)

- `POST /api/auth/login` con `{ "email": "...", "password": "..." }` → devuelve `{ id, nombre, email, rol }` (NO emite token)
- `POST /api/auth/registro` con `{ "nombre": "...", "email": "...", "password": "..." }` (público) → crea usuario con rol **Recepcion** (el rol nunca se acepta del cliente) y devuelve el mismo shape que el login. Email repetido → 409 `{ mensaje }`
- Peticiones protegidas: header `X-Usuario-Id: <id>`
- El backend valida el usuario en la DB (existe y activo) y aplica **su rol desde la DB**; el rol nunca se toma del header
- **Bandera `Auth:Habilitada`** (en `Backend/appsettings.json`, default `false`): con `false` la API queda **abierta** — cualquier petición sin header se autentica como admin (rol Admin), así todos los endpoints (lectura y escritura) responden sin sesión; con header presente se respeta el usuario real (sigue permitiendo probar roles, ej. `X-Usuario-Id: 2` → técnico). Para reactivar la seguridad: variable de entorno `Auth__Habilitada=true` en Render (o cambiar el valor en appsettings) + redeploy; el candadito "Authorize" de Swagger vuelve automáticamente al detectar la bandera en `true`.
- Roles: `Admin`, `Tecnico`, `Recepcion`
- Usuarios seed: `admin@techfix.com`/`admin123` (Admin), `tecnico@techfix.com`/`tecnico123` (Tecnico), `recepcion@techfix.com`/`recepcion123` (Recepcion)
- Contraseñas: hash BCrypt (nunca texto plano en la DB)
- **Login con Google (Firebase)**: el frontend abre el popup con `signInWithPopup`, obtiene el ID token y lo manda a `POST /api/auth/google`. El backend lo verifica con `FirebaseAuthService` contra Identity Toolkit usando `Firebase:ApiKey` (API key web pública, sin service account), exige `emailVerified` y proveedor `google.com`, y busca/crea el usuario en la DB. Si el email no existe se crea con rol **Recepcion** (igual que `/registro`); si existe pero está inactivo → 403. La sesión devuelta es el mismo `{ id, nombre, email, rol }`. Proyecto Firebase: **`techfix-manager-4730`** (Google habilitado). La config del proveedor vive en `firebase.json`; para reaplicarla: `npx firebase-tools deploy --only auth`.
- **Recuperar contraseña**: `POST /api/auth/recuperar` genera un token de un solo uso (expira en 1 h, se guarda solo su SHA-256 en `password_reset_tokens`) y manda el link `${Email:FrontendUrl}/restablecer?token=...` por email. Responde **siempre** el mismo mensaje genérico (no filtra qué emails existen). `POST /api/auth/restablecer` canjea el token por una contraseña nueva (BCrypt) y lo marca usado. Proveedor: si `Email:Smtp:User` está cargado se usa **SMTP de Gmail** (`SmtpEmailSender`, MailKit, `smtp.gmail.com:587` STARTTLS, con contraseña de aplicación de Google); si no, Resend (`ResendEmailSender`). Sin ningún proveedor configurado (desarrollo) el link se escribe en el log del backend.

### API groups (`/api/*`)

| Grupo | Rutas | Roles con acceso |
|-------|-------|------------------|
| Auth | POST `/api/auth/login` (público), POST `/api/auth/registro` (público), POST `/api/auth/google` (público, ID token de Firebase), POST `/api/auth/recuperar` (público), POST `/api/auth/restablecer` (público), GET `/api/auth/me` | cualquiera autenticado |
| Clientes | GET/POST/PUT/DELETE `/api/clientes` | Admin, Tecnico, Recepcion |
| Equipos | GET/POST/PUT/DELETE `/api/equipos` | Admin, Tecnico, Recepcion |
| Órdenes | GET/POST/PUT/DELETE `/api/ordenes`, PUT `/api/ordenes/{id}/estado`, GET `/api/ordenes/tecnicos` (técnicos activos asignables) | Admin, Tecnico, Recepcion |
| Facturas | GET `/api/facturas` (filtros `estado`, `search`, `desde`, `hasta`), GET `/api/facturas/{id}`, GET `/api/facturas/pendientes` (órdenes presupuestadas sin factura), POST `/api/facturas`, POST `/api/facturas/{id}/anular` (solo Admin) | Admin, Recepcion |
| Caja | GET `/api/caja/actual` (204 si no hay abierta), GET `/api/caja` (historial), GET `/api/caja/{id}`, POST `/api/caja/abrir`, POST `/api/caja/cerrar` (arqueo), POST `/api/caja/movimientos` (ingreso/egreso manual) | Admin, Recepcion |
| Servicios | GET `/api/servicios` (todos), POST/PUT/DELETE | escritura: Admin, Tecnico |
| Repuestos | GET/POST/PUT/DELETE `/api/repuestos` | Admin, Tecnico |
| Usuarios | GET/POST/PUT/DELETE `/api/usuarios` | Admin |
| Dashboard | GET `/api/dashboard/resumen` | cualquiera autenticado |
| Catálogo público | GET `/api/publico/catalogo` | **público** (sin sesión): servicios activos + repuestos activos con stock, mínimos campos (vitrina de la landing `/`), incluye `imagenUrl` |
| Archivos (imágenes) | POST `/api/archivo/imagen?carpeta=repuestos\|servicios` (multipart, campo `archivo`, JPG/PNG/WEBP/GIF ≤5MB) → `{ url }` | carpeta `repuestos`: Admin, Tecnico · carpeta `servicios`: solo Admin. Sube a Supabase Storage (bucket `StorageFix` público, carpeta `imagenes/`) desde el backend con la service key; el front solo recibe la URL pública. `repuestos`/`servicios` guardan la URL en `imagen_url` |

### Estados de orden

`Recibido → EnDiagnostico → Presupuestado → EnReparacion → Listo → Entregado`

`Cancelado` se puede marcar desde Recibido, EnDiagnostico, Presupuestado o EnReparacion. `PUT /api/ordenes/{id}/estado` valida las transiciones permitidas y devuelve 400 si no corresponde.

### Reglas de negocio

- El **Costo** de la orden se calcula automáticamente como suma de detalles (servicios + repuestos); si no hay detalles, puede setearse manualmente en el PUT de la orden
- El **stock** de repuestos se descuenta al agregarlos a una orden y se restaura al quitarlos o borrar la orden
- `NumeroOrden` se autogenera consecutivo con formato `ORD-000001`
- Los enums se envían/reciben como texto JSON (ej. `"Presupuestado"`), gracias a `JsonStringEnumConverter`
- El **responsable** de una orden (`usuarioId`) tiene que ser un usuario activo con rol **Tecnico** (400 si no)
- `FechaEstimada` es un día: el backend la normaliza a las 12:00 UTC (Npgsql solo acepta `DateTime` UTC en `timestamptz`; el `<input type="date">` manda `"2026-12-05"` sin zona)
- El PUT de la orden reescribe la cabecera (problema, fecha estimada, observaciones): el front la reenvía al agregar/quitar líneas

### Facturación y caja

- Se facturan órdenes con presupuesto: estado `Presupuestado`, `EnReparacion`, `Listo` o `Entregado`, con `Costo > 0`. Una sola factura **Emitida** por orden (índice único filtrado); anulada, se puede volver a facturar
- La factura copia (snapshot) las líneas de la orden como ítems y los datos del cliente. Número consecutivo `FAC-000001`, tipo `A`/`B`/`C` (default `C`), descuento opcional
- Pagos: uno o varios medios (`Efectivo`, `Transferencia`, `TarjetaDebito`, `TarjetaCredito`, `MercadoPago`); la suma tiene que dar el total (±0,01)
- Hace falta una **caja abierta** para facturar: cada pago entra como movimiento `Ingreso` de esa caja. Anular (Admin, con motivo) registra los `Egreso` inversos en la caja abierta
- Orden facturada: no se pueden cambiar sus líneas/costo ni eliminarla (400); una orden con facturas (aunque anuladas) no se elimina
- Caja: una sola abierta a la vez (índice único filtrado). Efectivo esperado = saldo inicial + ingresos − egresos en **efectivo**; al cerrar se guarda el contado y la diferencia (sobrante/faltante)

## Frontend (frontend/)

Next.js 16.3.6 (App Router, Turbopack) + React 19 + TypeScript + Tailwind CSS 4. Gestor de paquetes: **pnpm**.

### Commands

```bash
cd frontend
pnpm install        # dependencias
pnpm dev            # http://localhost:3000
pnpm build          # build de producción (incluye type-check)
pnpm lint           # ESLint (debe quedar sin errores)
pnpm smoke          # smoke test de la capa de datos contra la API real
```

`pnpm smoke` necesita el backend corriendo en `http://localhost:5137` (si no se define
`NEXT_PUBLIC_API_URL`, el script usa ese fallback).

### Architecture

- `app/(app)/` — pantallas protegidas: dashboard, órdenes, clientes, equipos, servicios, repuestos, usuarios, configuración, facturación (`/facturacion`, comprobante imprimible en `/facturacion/[id]`) y caja (`/caja`)
- `app/(publico)/` — landing `/` y tienda `/tienda` (catálogo sin sesión)
- `app/login`, `app/registro` — autenticación pública
- `app/api/[...ruta]/route.ts` — **proxy** que reenvía `/api/*` al backend usando `API_URL` (variable solo del servidor; por defecto `http://localhost:5137`)
- `app/api/salud/route.ts` — ping al health del backend para la pantalla de Configuración
- `components/` — UI por feature (formularios, tablas, modales, `CampoImagen`, etc.). `Autocompletar` es el select reutilizable con búsqueda (escribir → desplegar coincidencias, sin tildes/mayúsculas, navegable con teclado)
- `lib/api.ts` — cliente HTTP central: agrega `X-Usuario-Id`, parsea `{ mensaje }` y borra la sesión ante 401
- `lib/auth.ts` — login/logout y sesión en `localStorage` (`techfix_sesion`)
- `interfaces/`, `types/`, `hooks/` — contratos y hooks compartidos

### Environment

- Local: `.env.local` sin `NEXT_PUBLIC_API_URL` → el navegador llama rutas relativas `/api/...` y el proxy de Next las reenvía a `API_URL` (por defecto `http://localhost:5137`). No hay CORS.
- Opcional (modo directo): definir `NEXT_PUBLIC_API_URL` hace que el navegador llame al backend sin proxy; requiere CORS en el backend.
- Producción (Render): definir `API_URL` en el servidor del frontend apuntando a la URL pública del backend, sin `/api` ni barra final.
- **Firebase (Google)**: las claves web del proyecto `techfix-manager-4730` son públicas (viajan al navegador) y están como valor por defecto en `frontend/lib/firebase.ts` y `Backend/appsettings.json`, así que Google funciona en local y en Render sin configurar nada. Se pueden sobrescribir con `NEXT_PUBLIC_FIREBASE_*` (frontend) y `Firebase__ApiKey` (backend). En Firebase → Authentication → Settings → Dominios autorizados están `localhost` y `proyecto-almanaque.onrender.com`.
- **Backend (Google + email)**: `Firebase:ApiKey` (la misma API key web), `Email:ApiKey` (Resend), `Email:From` (remitente verificado) y `Email:FrontendUrl` (URL pública del frontend para armar el link de recuperación). En producción se pasan como variables de entorno (`Firebase__ApiKey`, `Email__ApiKey`, etc.). El servicio `techfix-backend` de Render ya tiene `Email__ApiKey` y `Email__From=TechFix <onboarding@resend.dev>` cargados (verificados con un envío real: `POST /api/auth/recuperar` → `POST https://api.resend.com/emails` 200 → correo recibido con el link a `/restablecer`). `onboarding@resend.dev` solo entrega al dueño de la cuenta de Resend; para escribir a otros destinatarios hay que verificar un dominio propio en el dashboard de Resend (el key actual es de solo envío y no permite gestionar dominios). **Por eso la recuperación usa SMTP de Gmail**: en Render cargar `Email__Smtp__User` (cuenta Gmail), `Email__Smtp__Password` (contraseña de aplicación de 16 caracteres; requiere verificación en 2 pasos en la cuenta) y opcionalmente `Email__From=TechFix <cuenta@gmail.com>` (Gmail siempre envía desde la cuenta autenticada; de `From` solo se toma el nombre). Con `Email__Smtp__User` cargado, Resend deja de usarse.
- **Imágenes del catálogo**: todo servicio/repuesto **activo** tiene que tener `imagenUrl` (400 si no; regla en `Services/ImagenesCatalogo.cs`). Una imagen solo se borra del bucket cuando ningún otro servicio/repuesto usa la misma URL. La tienda cae a `public/placeholder-producto.svg` (componente `ImagenProducto`) si una URL falta o no carga.

### Gotchas

- CORS del backend permite `http://localhost:5173` (Vite), `http://localhost:3000`, `http://localhost:3001` (puerto estable local) y `https://proyecto-almanaque.onrender.com`
- Sin migraciones de datos desde MySQL: los datos viejos se reemplazaron con `seed.sql`
- El backend corre en HTTP en desarrollo; no hay HTTPS local configurado para el front
- No hay CI/CD ni framework de tests formal; la validación es `pnpm build` + `pnpm lint` + `pnpm smoke`

### Code style

- TypeScript/JS/JSON/HTML/CSS: 2-space indentation, single quotes, semicolons, ES5 trailing commas.
- C#: 4-space indentation.
- All files: LF line endings, trim trailing whitespace, insert final newline.

## Dev Environment

- **Resend MCP**: configurado en `.opencode/opencode.json` (versionable, sin secretos). El token se lee de `~/.config/opencode/resend.key` (fuera del repo, 36 bytes, sin salto de línea) mediante `{file:~/.config/opencode/resend.key}`; el process env no funciona porque OpenCode conserva el environment block con el que arrancó. Se conecta con `oauth: false` + header `Authorization: Bearer ...`. El key actual es de **solo envío**: sirve para `Email__ApiKey` del backend, pero las tools de administración (dominios, usage) devuelven `restricted_api_key`. Para enviar correos hay que pasar `from` explícitamente (ej. `TechFix <onboarding@resend.dev>`).
- Backend: `http://localhost:5137` (HTTP)
- Swagger **siempre activo** (local y producción): `http://localhost:5137/swagger` (local) y `https://techfix-backend-z431.onrender.com/swagger` (producción). Con `Auth:Habilitada=false` (default) **no tiene candado "Authorize"** y "Try it out" funciona sin header; si se cambia a `true`, Swagger registra el scheme `HeaderAuth` y el candado pide el header `X-Usuario-Id` (ej. `1` = admin).
- Frontend: `http://localhost:3000`
- PostgreSQL: `localhost:5432`, usuario `postgres`, password `postgres`, base `techfix_db`
- Supabase Storage: bucket público `StorageFix` (imágenes del catálogo)

### Producción (Render)

- **Backend (API)**: `https://techfix-backend-z431.onrender.com` — el servicio se llama `techfix-backend`, pero el hostname real lleva el sufijo `-z431` (no estaba escrito en este repo; el único registro era el `render.yaml` de `D:\Po\Reparacioones`). **No probar `techfix-backend.onrender.com`** (sin sufijo): cuelga y no es el servicio real.
  - Health check: `GET /` → `200 {"servicio":"API TechFix Manager","estado":"OK"}`
  - Desde la terminal: `Invoke-WebRequest https://techfix-backend-z431.onrender.com/ -UseBasicParsing`
- **Frontend**: `https://proyecto-almanaque.onrender.com`
  - `GET /api/salud` → hace ping server-side a `${API_URL}/` del backend y devuelve su estado (lo usa la pantalla de Configuración).
- Ambos servicios están en plan gratuito: se duermen tras ~15 min sin tráfico. El primer request tarda 30–60 s y puede dar **503** (despertando) o timeout → **reintentar** antes de darlos por caídos. Un hostname inexistente en Render responde **404** al instante (sirve para distinguir "no existe" de "dormido/caído").

## Build / tooling notes

- `Backend/Backend.csproj` define `AllowMissingPrunePackageData=true` para evitar `NETSDK1226` con el SDK 10.0.401 local.
- El backend se publica con `Backend/Dockerfile` (imagen `sdk:10.0` → `aspnet:10.0`, escucha en el puerto 10000).
