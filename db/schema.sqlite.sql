-- PP2 Segunda Convocatoria
-- Estructura de datos SQLite (almacenamiento local móvil)
-- Adaptada desde el modelo PostgreSQL, manteniendo cercanía con la API del tutor:
-- campos con name y type.

PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

-- Versiones/sincronizaciones del esquema de formulario
CREATE TABLE IF NOT EXISTS form_schema_versions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source      TEXT NOT NULL DEFAULT 'mock' CHECK (source IN ('mock', 'api')),
  synced_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  raw_payload TEXT NOT NULL, -- JSON original: [{"name":"edad","type":"number"}, ...]
  notes       TEXT
);

-- Solo una versión activa
CREATE UNIQUE INDEX IF NOT EXISTS ux_form_schema_versions_one_active
  ON form_schema_versions (is_active)
  WHERE is_active = 1;

-- Campos del formulario (contrato esperado de API: name + type)
CREATE TABLE IF NOT EXISTS form_fields (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  schema_version_id INTEGER NOT NULL,
  name              TEXT NOT NULL, -- API: name
  type              TEXT NOT NULL CHECK (type IN ('string', 'number', 'boolean', 'date', 'datetime', 'select', 'calculated', 'text')), -- API: type
  label             TEXT,
  required          INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0, 1)),
  sort_order        INTEGER NOT NULL DEFAULT 0,
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  validation        TEXT NOT NULL DEFAULT '{}', -- JSON
  extra             TEXT NOT NULL DEFAULT '{}', -- JSON para atributos futuros de la API

  FOREIGN KEY (schema_version_id) REFERENCES form_schema_versions(id) ON DELETE CASCADE,
  UNIQUE (schema_version_id, name),
  CHECK (trim(name) <> '')
);

CREATE INDEX IF NOT EXISTS ix_form_fields_schema_order
  ON form_fields (schema_version_id, sort_order, id);

-- Capturas de pacientes
CREATE TABLE IF NOT EXISTS patient_records (
  id                TEXT PRIMARY KEY, -- UUID generado por la app
  schema_version_id INTEGER,
  data              TEXT NOT NULL DEFAULT '{}', -- JSON dinámico según campos
  sync_status       TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'error')),
  sync_error        TEXT,
  synced_at         TEXT,
  captured_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),

  FOREIGN KEY (schema_version_id) REFERENCES form_schema_versions(id) ON DELETE SET NULL,
  CHECK (json_valid(data))
);

CREATE INDEX IF NOT EXISTS ix_patient_records_sync_status
  ON patient_records (sync_status, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_patient_records_schema_version
  ON patient_records (schema_version_id);

-- Historial de sincronizaciones
CREATE TABLE IF NOT EXISTS sync_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  direction   TEXT NOT NULL CHECK (direction IN ('pull_schema', 'push_records')),
  status      TEXT NOT NULL CHECK (status IN ('ok', 'error', 'partial')),
  started_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  finished_at TEXT,
  details     TEXT NOT NULL DEFAULT '{}' -- JSON
);

CREATE INDEX IF NOT EXISTS ix_sync_runs_started_at
  ON sync_runs (started_at DESC);

-- updated_at automático
CREATE TRIGGER IF NOT EXISTS trg_patient_records_updated_at
AFTER UPDATE ON patient_records
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE patient_records
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = OLD.id;
END;

COMMIT;
