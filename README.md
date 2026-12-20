# PP2 — Segunda Convocatoria

App móvil de captura de pacientes con **SQLite local offline-first** y backend central en **Strapi v5**.

## Estructura

| Ruta | Qué es |
|---|---|
| `App.tsx`, `src/` | App Expo / React Native Paper |
| `backend-strapi/` | Backend central activo (Strapi 5 + SQLite) |
| `backend/` | Backend Express/Prisma original, conservado como respaldo |
| `backend/prisma/dev.db` | SQLite con 2 capturas mock; Strapi las importa en el primer arranque |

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
[strapi] Esquema activo con 19 campos.
[strapi] Migradas 2 capturas desde ...\backend\prisma\dev.db.
```

### 4. Arrancar la app (desde la RAÍZ del repo)

```bash
cd ..
npx expo start --clear --lan
```

Escanear el QR con Expo Go. Metro usa el puerto **8081**; usa siempre la URL que muestra la terminal. El `--clear` es importante para que Expo tome el `EXPO_PUBLIC_API_URL` nuevo.

### 5. Verificación rápida

Reemplazar `<IP>` por la IP LAN:

- `http://<IP>:1337/api/form-schema/active` → JSON con **19 campos**.
- `http://<IP>:1337/_health` → HTTP 204 (el navegador puede mostrar "page not found"; es normal porque no hay cuerpo).
- `http://<IP>:1337/admin` → panel de Strapi.
- Desde el celular, probar primero la URL del esquema en el navegador: si carga ahí, Expo Go también conecta.

## Panel admin

En un clone fresco no existe usuario admin. Crear uno:

```bash
cd backend-strapi
npm run strapi -- admin:create-user --email tu@correo.com --password TU_PASSWORD --firstname Nombre --lastname Apellido
```

No versionar credenciales reales. El panel sirve para inspeccionar **Content Manager → Patient Record** y **Form Field**.

## Flujo para demostrar (offline-first)

1. Al abrir la app se cargan **5 capturas mock desde la SQLite del teléfono** (sembradas en `src/db/schema.ts`) y el esquema se descarga de Strapi. Si no hay red, se usa el esquema local ya guardado.
2. **Nueva captura**: al guardar, el registro queda en el teléfono con estado **Pendiente**.
3. **Capturas → Editar**: al modificar un registro, vuelve a quedar **Pendiente** (y se limpia su fecha de sincronización).
4. **Inicio → Sincronizar capturas**: envía los pendientes a `POST /api/patient-records/sync`. Con conexión pasan a **Sincronizado** y aparecen en Strapi (Content Manager → Patient Record). Si falla algún registro, queda en **Error** y se puede reintentar.
5. Sin Strapi levantado, la app abre igual y muestra los registros locales: la captura nunca depende de la red.

## Datos

- **Local**: SQLite del dispositivo (`expo-sqlite`).
- **Central**: SQLite en `backend-strapi/.tmp/data.db` (se genera automáticamente; no se versiona).
- **Mocks centrales**: `backend/prisma/dev.db` (sí se versiona; solo contiene capturas de prueba).
- Las ediciones del esquema desde el panel no sobreviven a un reinicio: `bootstrap` vuelve a sembrar los 19 campos desde `src/shared/formSchema.ts`.

## Windows: `better-sqlite3`

Si `npm install` no puede descargar el prebuild y no hay Visual Studio C++, seguir el workaround documentado en `backend-strapi/README.md` (instalar con `--ignore-scripts` y copiar el binario `better_sqlite3.node` para el ABI de Node correspondiente).

## Pendiente

Las rutas `/api/form-schema/active` y `/api/patient-records/sync` están temporalmente con `auth: false` y CORS abierto. Falta agregar API token/JWT y cerrar CORS antes de producción.
