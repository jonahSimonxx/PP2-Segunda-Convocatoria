-- PP2 Segunda Convocatoria
-- Estructura de datos PostgreSQL
-- Objetivo: modelar el esquema de formulario dinámico (name/type) y las capturas de pacientes
-- lo más cercano posible a la API descrita por el tutor.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Tipos controlados (ajustar cuando se conozca el contrato real de la API)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'field_type') THEN
    CREATE TYPE field_type AS ENUM (
      'string',
      'number',
      'boolean',
      'date',
      'datetime',
      'select',
      'calculated',
      'text'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sync_status') THEN
    CREATE TYPE sync_status AS ENUM ('pending', 'synced', 'error');
  END IF;
END $$;

-- Versiones/sincronizaciones del esquema de formulario.
-- raw_payload guarda la respuesta/mock original para trazabilidad.
CREATE TABLE IF NOT EXISTS form_schema_versions (
  id          BIGSERIAL PRIMARY KEY,
  source      TEXT NOT NULL DEFAULT 'mock' CHECK (source IN ('mock', 'api')),
  synced_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  raw_payload JSONB NOT NULL, -- ej: [{"name":"edad","type":"number"}, ...]
  notes       TEXT
);

-- Solo una versión activa a la vez.
CREATE UNIQUE INDEX IF NOT EXISTS ux_form_schema_versions_one_active
  ON form_schema_versions (is_active)
  WHERE is_active = TRUE;

-- Campos del formulario. Refleja el contrato esperado de la API: name + type.
CREATE TABLE IF NOT EXISTS form_fields (
  id                BIGSERIAL PRIMARY KEY,
  schema_version_id BIGINT NOT NULL REFERENCES form_schema_versions(id) ON DELETE CASCADE,

  -- Contrato API esperado
  name              TEXT NOT NULL,       -- ej: "edad", "address"
  type              field_type NOT NULL, -- ej: number, string

  -- Metadatos opcionales para UI/validación (compatibles con extensiones futuras de API)
  label             TEXT,
  required          BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  validation        JSONB NOT NULL DEFAULT '{}'::jsonb, -- min/max/regex/options/etc.
  extra             JSONB NOT NULL DEFAULT '{}'::jsonb, -- atributos extra si la API crece

  CONSTRAINT uq_form_fields_schema_name UNIQUE (schema_version_id, name),
  CONSTRAINT ck_form_fields_name_not_blank CHECK (btrim(name) <> '')
);

CREATE INDEX IF NOT EXISTS ix_form_fields_schema_order
  ON form_fields (schema_version_id, sort_order, id);

-- Capturas de pacientes.
-- data es JSONB porque los campos son dinámicos según el esquema sincronizado.
CREATE TABLE IF NOT EXISTS patient_records (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_version_id BIGINT REFERENCES form_schema_versions(id) ON DELETE SET NULL,

  data              JSONB NOT NULL DEFAULT '{}'::jsonb, -- ej: {"edad":35,"address":"..."}
  sync_status       sync_status NOT NULL DEFAULT 'pending',
  sync_error        TEXT,
  synced_at         TIMESTAMPTZ,

  captured_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT ck_patient_records_data_object CHECK (jsonb_typeof(data) = 'object')
);

CREATE INDEX IF NOT EXISTS ix_patient_records_sync_status
  ON patient_records (sync_status, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_patient_records_schema_version
  ON patient_records (schema_version_id);

CREATE INDEX IF NOT EXISTS ix_patient_records_data_gin
  ON patient_records USING GIN (data);

-- Historial de sincronizaciones (útil para auditoría/debug).
CREATE TABLE IF NOT EXISTS sync_runs (
  id          BIGSERIAL PRIMARY KEY,
  direction   TEXT NOT NULL CHECK (direction IN ('pull_schema', 'push_records')),
  status      TEXT NOT NULL CHECK (status IN ('ok', 'error', 'partial')),
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  details     JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS ix_sync_runs_started_at
  ON sync_runs (started_at DESC);

-- updated_at automático para patient_records.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_patient_records_updated_at ON patient_records;
CREATE TRIGGER trg_patient_records_updated_at
BEFORE UPDATE ON patient_records
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

COMMIT;
