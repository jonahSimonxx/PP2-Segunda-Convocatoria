# Backend Strapi — PP2

Backend central de la app de captura de pacientes. Mantiene el mismo contrato HTTP que el backend Express anterior, por lo que el frontend no necesita cambios.

## Endpoints usados por la app

- `GET /api/form-schema/active` → arreglo de campos con `{ name, type, label?, required?, options?, format?, sourceField? }`.
- `POST /api/patient-records/sync` → body `{ records: [...] }`, responde `{ syncedIds: string[], failed: Array<{ id, error }> }`.

Strapi también expone su panel admin en `http://localhost:1337/admin` y su health check interno en `http://localhost:1337/_health`.

## Arranque

```bash
npm install
npm run dev
```

El esquema activo se siembra automáticamente en `bootstrap`. Si existe `backend/prisma/dev.db` del backend anterior, las capturas se migran una sola vez al iniciar.

Para indicar otra base legacy:

```bash
LEGACY_PRISMA_DB=ruta\a\dev.db npm run dev
```

## Base de datos

SQLite en `.tmp/data.db` (configurable con `DATABASE_FILENAME`). Para producción se recomienda migrar a Postgres.

## Nota para Windows (better-sqlite3)

`better-sqlite3` necesita un binario nativo. Si `npm install` no puede descargar el prebuild y no hay Visual Studio C++, la instalación falla en `node-gyp`. En ese caso:

1. Instalar con `npm install --ignore-scripts --prefer-offline`.
2. Descargar el prebuild desde los releases de `better-sqlite3` para tu ABI (`node -p "process.versions.modules"`, p. ej. `127` para Node 22), plataforma y arquitectura.
3. Extraer `build/Release/better_sqlite3.node` dentro de `node_modules/better-sqlite3/`.

El frontend usa `EXPO_PUBLIC_API_URL` en el `.env` de la raíz. El backend Express anterior se dejó en `backend/` como respaldo; el puerto de Strapi es `1337`.

## Seguridad pendiente

Estas rutas están marcadas como `auth: false` para no romper el flujo actual de la app. El siguiente paso es agregar API token o login/roles de Strapi y cerrar CORS.
