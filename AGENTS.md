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

Swagger UI disponible en `/swagger` (siempre: local y producción; el candado "Authorize" pide el token de `/api/auth/login`).

### Architecture

- **Controllers** (15): `ConfiguracionController`, `RemitosController`, `PreciosController`, `AuthController`, `ClientesController`, `EquiposController`, `OrdenesController`, `ServiciosController`, `RepuestosController`, `UsuariosController`, `DashboardController`, `CatalogoPublicoController`, `ArchivoController`, `FacturasController`, `CajaController`
- `Models/` — `ConfiguracionTaller` (una sola fila) más: `Usuario`, `Cliente`, `Equipo`, `OrdenServicio`, `Servicio`, `Repuesto`, `OrdenDetalle`, `OrdenRepuestoDetalle`, `EstadoOrden` (enum), `Roles` (constantes), `Caja`, `MovimientoCaja`, `Factura` (+ `FacturaItem`, `FacturaPago`), `FacturacionEnums` (`MetodoPago`, `TipoMovimientoCaja`, `EstadoCaja`, `TipoFactura`, `EstadoFactura`, `TipoItemFactura`)
- `Dtos/` — 9 archivos: Auth, Cliente, Equipo, Orden, Catalogo, Usuario, Dashboard, Factura, Caja
- `Services/` — `AuthService` (login + registro + BCrypt), `FirebaseAuthService` (verificación de ID tokens de Google), `ImagenesCatalogo` (imagen obligatoria y borrado seguro de fotos), `TokenService` + `TokenAuthenticationHandler` (sesión por token firmado), `CuentasIniciales`, `Numeracion`, `SupabaseStorageService` (subida de imágenes), `CajaCalculos` (arqueo / caja abierta, compartido por Caja y Facturas), `Validaciones` (trim, email y teléfono; usarlo en todo ABM nuevo)
- `Data/AppDbContext.cs` — DbSets, precisiones decimales y relaciones
- `Migrations/` — esquema generado por EF Core
- `Program.cs` — DI, CORS, esquema de autenticación Bearer, Swagger, HttpClient de Supabase/Firebase

### Database

- PostgreSQL 18 en `D:\PostgresSQL\18` (servicio Windows `postgresql-x64-18`)
- Base de datos: `techfix_db`, usuario `postgres`, password `postgres`, puerto 5432
- Cliente psql: `D:\PostgresSQL\18\bin\psql.exe`
- **NO tocar la base `electronicstore`**: pertenece a otro proyecto (`D:\Po\Proyecto-ale\ElectronicStore`)
- Esquema: solo vía EF Core, NO hay migraciones manuales. En local se aplican con `dotnet ef database update`; en Render el backend aplica las pendientes automáticamente al arrancar (`Program.cs`), porque no hay acceso al CLI dentro del contenedor
- Datos: `Backend/seed.sql`, re-ejecutable (TRUNCATE + INSERT + setval de secuencias)

### Auth (token firmado)

- `POST /api/auth/login` con `{ "email": "...", "password": "..." }` → devuelve `{ id, nombre, email, rol, token }`
- `POST /api/auth/registro` con `{ "nombre": "...", "email": "...", "password": "..." }` (público) → crea usuario **Recepcion inactivo** (el rol nunca se acepta del cliente) y responde 202 `{ mensaje }`, sin token: un Admin lo activa en Usuarios. Email repetido → 409 `{ mensaje }`
- Peticiones protegidas: header `Authorization: Bearer <token>`. El token lo firma `Services/TokenService.cs` (HMAC-SHA256, vence a las `Auth:HorasSesion` horas, default 12)
- `TokenAuthenticationHandler` valida firma y vencimiento, exige usuario existente y activo y aplica **su rol desde la DB**. Una credencial inválida se rechaza siempre
- **Variables**: `Auth__Secreto` (clave de firma, 32+ caracteres; sin ella se genera una temporal y las sesiones se cierran en cada reinicio), `Auth__PasswordAdmin` (8+ caracteres; reemplaza al arrancar la contraseña de ejemplo del admin) y `Auth__Habilitada` (default `true`; solo con `false` explícito los pedidos sin credenciales entran como admin, para demos locales)
- Roles: `Admin`, `Tecnico`, `Recepcion`
- **Fuerza bruta**: 5 logins fallidos con el mismo email → 429 durante 5 minutos (`Services/LimiteIntentos`, en memoria)
- Siempre queda al menos un Admin activo (no se puede bajar de rol ni desactivar al último)
- **Token en `localStorage`** (decisión asumida): el frontend y la API son servicios separados y el token viaja en `Authorization`. El riesgo es XSS; se mitiga con el escape de React y la CSP de `frontend/next.config.ts`. Pasar a cookie HttpOnly implicaría mover la sesión al proxy y sumar protección CSRF
- **Cabeceras de seguridad**: web en `frontend/next.config.ts` (CSP, X-Frame-Options, HSTS, etc.; al sumar un servicio externo hay que agregarlo a la CSP), API en `Program.cs`
- Usuarios seed: `admin@techfix.com`/`admin123` (Admin), `tecnico@techfix.com`/`tecnico123` (Tecnico), `recepcion@techfix.com`/`recepcion123` (Recepcion)
- Contraseñas: hash BCrypt (nunca texto plano en la DB)
- **Login con Google (Firebase)**: el frontend abre el popup con `signInWithPopup`, obtiene el ID token y lo manda a `POST /api/auth/google`. El backend lo verifica con `FirebaseAuthService` contra Identity Toolkit usando `Firebase:ApiKey` (API key web pública, sin service account), exige `emailVerified` y proveedor `google.com`, y busca/crea el usuario en la DB. Si el email no existe se crea con rol **Recepcion** inactivo (igual que `/registro`); una cuenta inactiva → 403. La sesión devuelta es el mismo `{ id, nombre, email, rol }`. Proyecto Firebase: **`techfix-manager-4730`** (Google habilitado). La config del proveedor vive en `firebase.json`; para reaplicarla: `npx firebase-tools deploy --only auth`.
- **Sin "olvidé mi contraseña"**: la función se quitó (la tabla `password_reset_tokens` se borró con la migración `QuitarRecuperacionPassword`) porque Render free bloquea SMTP y Resend sin dominio propio solo entrega al dueño de la cuenta. Las contraseñas las cambia un Admin desde Usuarios, y cada usuario la suya desde Configuración (`PUT /api/auth/password`; los que entran solo con Google no tienen una propia).

### API groups (`/api/*`)

| Grupo | Rutas | Roles con acceso |
|-------|-------|------------------|
| Auth | POST `/api/auth/login` (público), POST `/api/auth/registro` (público), POST `/api/auth/google` (público, ID token de Firebase), GET `/api/auth/me`, PUT `/api/auth/password` (cada usuario cambia la suya, pide la actual) | cualquiera autenticado |
| Clientes | GET/POST/PUT/DELETE `/api/clientes` | Admin, Tecnico, Recepcion |
| Equipos | GET/POST/PUT/DELETE `/api/equipos`, GET `/api/equipos/marcas`, GET `/api/equipos/modelos?marca=` (sugerencias; `tipo` de lista fija, `marca` y `modelo` obligatorios; el IMEI es opcional, 15 dígitos) | Admin, Tecnico, Recepcion |
| Órdenes | GET/POST/PUT/DELETE `/api/ordenes`, PUT `/api/ordenes/{id}/estado`, GET `/api/ordenes/tecnicos` (técnicos activos asignables), GET `/api/ordenes/numero/{ORD-000001}` | Admin, Tecnico, Recepcion (Recepcion no puede agregar, quitar ni cambiar repuestos: 403) |
| Facturas | GET `/api/facturas` (filtros `estado`, `search`, `desde`, `hasta`), GET `/api/facturas/{id}`, GET `/api/facturas/pendientes` (órdenes Listas o Entregadas sin factura), POST `/api/facturas`, POST `/api/facturas/{id}/anular` (solo Admin) | Admin, Recepcion |
| Caja | GET `/api/caja/actual` (204 si no hay abierta), GET `/api/caja` (historial paginado: `estado`, `desde`, `hasta`, `pagina`, `porPagina`), GET `/api/caja/{id}` (resumen), GET `/api/caja/{id}/movimientos` (paginado, de a 8), POST `/api/caja/abrir`, POST `/api/caja/cerrar` (arqueo), POST `/api/caja/movimientos` (ingreso/egreso manual; **egreso solo Admin**) | Admin, Recepcion |
| Remitos | GET `/api/remitos` (filtros `estado`, `search`, `desde`, `hasta`, `pagina`), GET `/api/remitos/{id}`, GET `/api/remitos/pendientes`, POST `/api/remitos` (comprobante de entrega: sin pagos ni caja), POST `/api/remitos/{id}/anular` (solo Admin) | Admin, Tecnico, Recepcion |
| Configuración | GET `/api/configuracion` (datos del taller para comprobantes), PUT | leer: cualquier autenticado · escribir: Admin |
| Precios | POST `/api/precios/ajuste/vista-previa` y POST `/api/precios/ajuste` (ajuste masivo por % o monto, filtro por marca de repuesto) | Admin |
| Servicios | GET `/api/servicios` (todos; con `pagina` devuelve una página), POST/PUT/DELETE | escritura: Admin, Tecnico |
| Repuestos | GET/POST/PUT/DELETE `/api/repuestos` (filtro `marca`; campo `marca`), GET `/api/repuestos/marcas` | Admin, Tecnico |
| Usuarios | GET/POST/PUT/DELETE `/api/usuarios` | Admin |
| Dashboard | GET `/api/dashboard/resumen` | cualquiera autenticado (`ingresosEstimados` viene `null` para Tecnico) |
| Catálogo público | GET `/api/publico/catalogo` | **público** (sin sesión): servicios y repuestos activos, mínimos campos (vitrina de la landing `/`), incluye `imagenUrl`; los repuestos informan `disponible` (nunca la cantidad en stock) |
| Archivos (imágenes) | POST `/api/archivo/imagen?carpeta=repuestos\|servicios` (multipart, campo `archivo`, JPG/PNG/WEBP/GIF ≤5MB) → `{ url }` | carpeta `repuestos`: Admin, Tecnico · carpeta `servicios`: solo Admin. Sube a Supabase Storage (bucket `StorageFix` público, carpeta `imagenes/`) desde el backend con la service key; el front solo recibe la URL pública. `repuestos`/`servicios` guardan la URL en `imagen_url` |

**Paginación**: los GET de `clientes`, `equipos`, `servicios`, `repuestos` y `usuarios` aceptan `search`, `pagina` y `porPagina` (8 por defecto) y devuelven `{ items, total, pagina, porPagina, totalPaginas }`; sin `pagina` devuelven la lista completa (la usan los desplegables). En el front las pestañas usan `hooks/useListaPaginada` + `components/PieLista`.

### Estados de orden

`Recibido → EnDiagnostico → Presupuestado → EnReparacion → Listo → Entregado`

`Cancelado` se puede marcar desde Recibido, EnDiagnostico, Presupuestado o EnReparacion. `PUT /api/ordenes/{id}/estado` valida las transiciones permitidas y devuelve 400 si no corresponde.

### Reglas de negocio

- El **Costo** de la orden se calcula automáticamente como suma de detalles (servicios + repuestos); si no hay detalles, puede setearse manualmente en el PUT de la orden
- El **stock** de repuestos se descuenta al agregarlos a una orden y se restaura al quitarlos, cancelar la orden o borrarla (borrar una cancelada no lo suma de nuevo; sus líneas quedan como historial)
- Una orden `Entregado` o `Cancelado` está cerrada: el PUT la rechaza (400) y el front la muestra de solo lectura
- `NumeroOrden` se autogenera consecutivo con formato `ORD-000001`. El front enlaza `/ordenes/ORD-000001` (`/ordenes/{id}` sigue funcionando)
- El IMEI es opcional pero único (índice filtrado `ix_equipos_imei`; repetido → 409)
- Email: formato validado en el servidor y guardado en minúsculas (los clientes pueden compartirlo). Teléfono: dígitos, espacios y guiones, 7–15 dígitos; se guarda solo con dígitos. Textos con trim; vacío → `null`
- Clientes: el email no se repite (409). Servicios: el nombre no se repite (409). Precio de servicios y repuestos mayor a 0
- Equipos: tipo de la lista de `EquiposController` (copia en `frontend/types/equipos.ts`), marca y modelo obligatorios
- Órdenes: problema reportado obligatorio y fecha estimada no anterior a hoy (UTC-3). Al editar solo se rechaza borrar el problema o cambiar la fecha a una pasada
- Importes en JSON: número con hasta 2 decimales; se rechazan textos y `27.500` (`Services/MontoJsonConverter`)
- Los enums de los DTOs de entrada van anulables con `[Required]`: si faltan no deben caer al primer valor
- Los enums se envían/reciben como texto JSON (ej. `"Presupuestado"`), gracias a `JsonStringEnumConverter`
- El **responsable** de una orden (`usuarioId`) tiene que ser un usuario activo con rol **Tecnico** (400 si no)
- `FechaEstimada` es un día: el backend la normaliza a las 12:00 UTC (Npgsql solo acepta `DateTime` UTC en `timestamptz`; el `<input type="date">` manda `"2026-12-05"` sin zona)
- El PUT de la orden reescribe la cabecera (problema, fecha estimada, observaciones): el front la reenvía al agregar/quitar líneas

### Facturación y caja

- Solo se facturan órdenes en estado `Listo` o `Entregado`, con `Costo > 0` (los remitos exigen los mismos estados). Una sola factura **Emitida** por orden (índice único filtrado); anulada, se puede volver a facturar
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
pnpm test           # parseo de montos es-AR (no necesita la API)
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
- `lib/api.ts` — cliente HTTP central: agrega `Authorization: Bearer`, parsea `{ mensaje }` y borra la sesión ante 401. El layout protegido revalida la sesión con `/api/auth/me` en cada navegación
- **Montos**: siempre `components/CampoDinero` + `parsearMonto()` de `lib/dinero.ts` (punto = miles, coma = decimal). No usar `<input type="number">` para dinero
- `lib/auth.ts` — login/logout y sesión en `localStorage` (`techfix_sesion`)
- `interfaces/`, `types/`, `hooks/` — contratos y hooks compartidos

### Environment

- Local: `.env.local` sin `NEXT_PUBLIC_API_URL` → el navegador llama rutas relativas `/api/...` y el proxy de Next las reenvía a `API_URL` (por defecto `http://localhost:5137`). No hay CORS.
- Opcional (modo directo): definir `NEXT_PUBLIC_API_URL` hace que el navegador llame al backend sin proxy; requiere CORS en el backend.
- Producción (Render): definir `API_URL` en el servidor del frontend apuntando a la URL pública del backend, sin `/api` ni barra final.
- **Firebase (Google)**: las claves web del proyecto `techfix-manager-4730` son públicas (viajan al navegador) y están como valor por defecto en `frontend/lib/firebase.ts` y `Backend/appsettings.json`, así que Google funciona en local y en Render sin configurar nada. Se pueden sobrescribir con `NEXT_PUBLIC_FIREBASE_*` (frontend) y `Firebase__ApiKey` (backend). En Firebase → Authentication → Settings → Dominios autorizados están `localhost`, `sistema-reparaciones.onrender.com` y (mientras siga vivo el servicio viejo) `proyecto-almanaque.onrender.com`.
- **Backend (Google)**: `Firebase:ApiKey` (la misma API key web); en producción `Firebase__ApiKey`. Las variables `Email__*` que puedan quedar en Render ya no se usan.
- **Imágenes del catálogo**: todo servicio/repuesto **activo** tiene que tener `imagenUrl` (400 si no; regla en `Services/ImagenesCatalogo.cs`). Una imagen solo se borra del bucket cuando ningún otro servicio/repuesto usa la misma URL. La tienda cae a `public/placeholder-producto.svg` (componente `ImagenProducto`) si una URL falta o no carga.

### Gotchas

- CORS del backend permite `http://localhost:5173` (Vite), `http://localhost:3000`, `http://localhost:3001` (puerto estable local), `https://sistema-reparaciones.onrender.com` y `https://proyecto-almanaque.onrender.com` (el servicio viejo, mientras no se borre)
- Sin migraciones de datos desde MySQL: los datos viejos se reemplazaron con `seed.sql`
- El backend corre en HTTP en desarrollo; no hay HTTPS local configurado para el front
- No hay CI/CD ni framework de tests formal; la validación es `pnpm test` + `pnpm build` + `pnpm lint` + `pnpm smoke`

### Code style

- TypeScript/JS/JSON/HTML/CSS: 2-space indentation, single quotes, semicolons, ES5 trailing commas.
- C#: 4-space indentation.
- All files: LF line endings, trim trailing whitespace, insert final newline.

## Dev Environment

- **Resend MCP**: configurado en `.opencode/opencode.json` (token en `~/.config/opencode/resend.key`). El backend ya no envía emails, así que solo queda como herramienta opcional de desarrollo.
- Backend: `http://localhost:5137` (HTTP)
- Swagger **siempre activo** (local y producción): `http://localhost:5137/swagger` (local) y `https://techfix-backend-z431.onrender.com/swagger` (producción). Para probar endpoints protegidos: hacer login y pegar el `token` en "Authorize".
- Frontend: `http://localhost:3000`
- PostgreSQL: `localhost:5432`, usuario `postgres`, password `postgres`, base `techfix_db`
- Supabase Storage: bucket público `StorageFix` (imágenes del catálogo)

### Producción (Render)

- **Backend (API)**: `https://techfix-backend-z431.onrender.com` — el servicio se llama `techfix-backend`, pero el hostname real lleva el sufijo `-z431` (no estaba escrito en este repo; el único registro era el `render.yaml` de `D:\Po\Reparacioones`). **No probar `techfix-backend.onrender.com`** (sin sufijo): cuelga y no es el servicio real.
  - Health check: `GET /` → `200 {"servicio":"API TechFix Manager","estado":"OK"}`
  - Desde la terminal: `Invoke-WebRequest https://techfix-backend-z431.onrender.com/ -UseBasicParsing`
- **Frontend**: `https://sistema-reparaciones.onrender.com` — el servicio se crea desde el `render.yaml` de la raíz (Blueprint). **Renombrar un servicio en Render no cambia su subdominio** (el slug se fija al crear el servicio y no se libera nunca), así que para cambiar de URL hay que crear un servicio nuevo. Mientras no se borre, el anterior sigue vivo en `https://proyecto-almanaque.onrender.com`.
  - `GET /api/salud` → hace ping server-side a `${API_URL}/` del backend y devuelve su estado (lo usa la pantalla de Configuración).
- Ambos servicios están en plan gratuito: se duermen tras ~15 min sin tráfico. El primer request tarda 30–60 s y puede dar **503** (despertando) o timeout → **reintentar** antes de darlos por caídos. Un hostname inexistente en Render responde **404** al instante (sirve para distinguir "no existe" de "dormido/caído").

## Build / tooling notes

- `Backend/Backend.csproj` define `AllowMissingPrunePackageData=true` para evitar `NETSDK1226` con el SDK 10.0.401 local.
- El backend se publica con `Backend/Dockerfile` (imagen `sdk:10.0` → `aspnet:10.0`, escucha en el puerto 10000).
