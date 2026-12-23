# PP2 — Segunda Convocatoria

App móvil de **farmacovigilancia** basada en un **Cuaderno de Recogida de Datos (CRD)** por paciente: un CRD principal y varios registros anidados de **dosis**, **visitas** y **eventos adversos**. Funciona offline-first con **SQLite local** y sincronización manual contra un backend central en **Strapi v5**.

## Estructura

| Ruta | Qué es |
|---|---|
| `App.tsx`, `src/` | App Expo / React Native Paper |
| `src/db/schema.ts` | SQLite local: esquema, 5 CRDs mock, dosis/visitas/eventos de ejemplo |
| `src/db/crdChildren.repo.ts` | CRUD y cola `pending` de hijos del CRD |
| `src/shared/formSchema.ts` (en `backend-strapi/`) | Esquema activo del CRD (40 campos por secciones) |
| `backend-strapi/` | Backend central activo (Strapi 5 + SQLite) |
| `backend/` | Backend Express/Prisma original, conservado como respaldo |
| `backend/prisma/dev.db` | SQLite legacy con 2 capturas; Strapi las convierte a CRD en el primer arranque |

## Modelo de datos

- **Un CRD por paciente**, identificado por un `codigo_inclusion` escrito manualmente (sin generación automática).
- Campos principales por secciones: Identificación, Datos demográficos, Antecedentes y diagnóstico, Datos de identidad (preliminar) y Estado del CRD.
- La **fecha de firma** no se captura manualmente: si el estado del CRD es `Firmado`, se guarda automáticamente con la fecha local del dispositivo.
- **Dosis**, **visitas** y **eventos adversos** se guardan en tablas aparte (`crd_children`) y pueden repetirse por CRD.
- Las visitas pueden ser `Chequeo` o `Nueva dosis`.
- Fechas en formato `DD-MM-AA` con selector propio.
- `sexo`: solo `M` o `F`. `color_piel`: `Mestiza`, `Blanca`, `Negra`.
- `estatura_cm` (80–250) y `peso_kg` (20–300) usan selectores numéricos.
- La **edad** del CRD es un número directo: no hay `fecha_nacimiento` ni edad calculada.
- **No se capturan** presión arterial, frecuencia cardíaca, temperatura ni saturación.
- En esta versión preliminar se muestra toda la identidad del paciente; la separación por roles se revisará después. Esta entrega **no incluye roles**.

## Requisitos

- Node 22 (probado con v22.23.4) y npm.
- Celular con **Expo Go**, en la misma Wi-Fi que la PC.

## Puesta en marcha

### 1. Instalar dependencias

Desde la raíz del repo:

```bash
npm install
cd backend-strapi
npm install
cd ..
```

### 2. Crear los archivos de entorno (PowerShell)

```powershell
Copy-Item .env.example .env
Copy-Item backend-strapi\.env.example backend-strapi\.env
```

Editar el `.env` de la raíz con la **IP LAN real** de la máquina (obtenida con `ipconfig`):

```
EXPO_PUBLIC_API_URL=http://192.168.150.136:1337
```

### 3. Arrancar Strapi

```bash
cd backend-strapi
npm run dev
```

En el arranque deben aparecer estas líneas:

```
[strapi] Esquema activo con 40 campos.
[strapi] Convertidas 2 capturas legacy a CRD.
```

Si la base central está vacía, en vez de la segunda línea aparece:

```
[strapi] Migradas 2 capturas a CRD desde ...\backend\prisma\dev.db.
```

### 4. Arrancar la app (desde la RAÍZ del repo)

```bash
cd ..
npx expo start --clear --lan --port 8082
```

Escanear el QR con Expo Go. Metro usa el puerto **8082**; usa siempre la URL que muestra la terminal. El `--clear` es importante para que Expo tome el `EXPO_PUBLIC_API_URL` nuevo.

### 5. Verificación rápida

Reemplazar `<IP>` por la IP LAN:

- `http://<IP>:1337/api/form-schema/active` → JSON con **40 campos**, cada uno con `section`, `min`/`max` cuando aplica.
- `http://<IP>:1337/api/studies/active` → estudio activo con 6 sitios clínicos.
- `http://<IP>:1337/api/patients` → CRDs del backend.
- `http://<IP>:1337/_health` → HTTP 204 (el navegador puede mostrar "page not found"; es normal porque no hay cuerpo).
- `http://<IP>:1337/admin` → panel de Strapi.
- Desde el celular, probar primero una de esas URLs en el navegador: si carga ahí, Expo Go también conecta.

## Endpoints

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/studies/active` | Estudio activo y sitios clínicos |
| GET | `/api/form-schema/active` | Esquema del CRD (40 campos) |
| GET | `/api/patients` | Listado de CRDs |
| GET | `/api/patients/:codigo` | CRD con sus dosis, visitas y eventos |
| POST | `/api/patients` | Crear CRD |
| PUT | `/api/patients/:codigo` | Editar CRD |
| POST | `/api/patients/:codigo/doses` | Agregar dosis |
| POST | `/api/patients/:codigo/visits` | Agregar visita |
| GET | `/api/adverse-events?paciente=:codigo` | Eventos adversos de un CRD |
| POST | `/api/adverse-events` | Crear evento adverso |
| POST | `/api/sync` | Sincronización por lote (`records`, `doses`, `visits`, `adverseEvents`) |
| GET | `/api/sync/pull` | Descarga de todos los CRDs y registros anidados del servidor |

`POST /api/patient-records/sync` queda como alias de compatibilidad con la versión anterior del contrato.

## Panel admin

En un clone fresco no existe usuario admin. Crear uno:

```bash
cd backend-strapi
npm run strapi -- admin:create-user --email tu@correo.com --password TU_PASSWORD --firstname Nombre --lastname Apellido
```

No versionar credenciales reales. El panel sirve para inspeccionar **Content Manager → Patient Record**, **CRD Child**, **Form Field** y **Form Schema Version**.

## Flujo para demostrar (offline-first)

1. Al abrir la app se cargan **5 CRDs mock desde la SQLite del teléfono** (sembradas en `src/db/schema.ts`) con dosis, visitas y un evento adverso de ejemplo. El esquema se descarga de Strapi; si no hay red, se usa el esquema local ya guardado.
2. **Nuevo CRD**: se completan las secciones y se guarda. El queda en el teléfono con estado **Pendiente**.
3. Dentro del CRD se agregan **dosis**, **visitas** y **eventos adversos** con formularios separados. Cada registro nuevo también queda **Pendiente**.
4. **Ver CRDs**: muestra los CRDs con sus campos principales y el conteo de dosis/visitas/eventos. **Editar** permite modificar el CRD y sus registros; cualquier cambio vuelve a marcarlo **Pendiente** y limpia la fecha de sincronización.
5. **Inicio → Sincronizar**: envía CRDs e hijos pendientes (incluye los que quedaron en error) a `POST /api/sync` y luego descarga los datos actuales del servidor con `GET /api/sync/pull`. Con conexión pasan a **Sincronizado** y aparecen en Strapi; los cambios locales en `pending`/`error` nunca se sobrescriben al descargar. Si falla algún registro, queda en **Error** y se puede reintentar desde el mismo botón.
6. **Inicio → Descargar del servidor**: baja los CRDs, dosis, visitas y eventos adversos de la BD central sin subir cambios locales.
7. Sin Strapi levantado, la app abre igual y muestra los registros locales: la captura nunca depende de la red.

## Datos

- **Local**: SQLite del dispositivo (`expo-sqlite`).
- **Central**: SQLite en `backend-strapi/.tmp/data.db` (se genera automáticamente; no se versiona).
- **Mocks centrales**: `backend/prisma/dev.db` (sí se versiona; solo contiene 2 capturas legacy que se convierten a CRD).
- Las ediciones del esquema desde el panel no sobreviven a un reinicio: `bootstrap` vuelve a sembrar los 40 campos desde `backend-strapi/src/shared/formSchema.ts`.

## Windows: `better-sqlite3`

Si `npm install` no puede descargar el prebuild y no hay Visual Studio C++, seguir el workaround documentado en `backend-strapi/README.md` (instalar con `--ignore-scripts` y copiar el binario `better_sqlite3.node` para el ABI de Node correspondiente).

## Pendiente

- Las rutas están temporalmente con `auth: false` y CORS abierto: falta agregar API token/JWT y cerrar CORS antes de producción.
- No hay auto-sync ni roles en esta entrega.
- La publicación en producción queda pendiente hasta que esté lista la API externa a consumir; tampoco hay APK ni GitHub Releases en este entorno.
- Dudas de negocio para el profe: si `Nueva dosis` crea la dosis automáticamente; catálogos de `intensidad`, `gravedad`, `desenlace`, `imputabilidad/causalidad` y `tipo de evento`; diferencia práctica entre `numero_tratamiento`, `numero_toma` y `numero_dosis`; si los mocks se convierten a CRD de ejemplo o se descartan.
