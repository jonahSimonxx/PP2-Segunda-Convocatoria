export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS form_schema_versions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source      TEXT NOT NULL DEFAULT 'mock' CHECK (source IN ('mock', 'api')),
  synced_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  raw_payload TEXT NOT NULL,
  notes       TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_form_schema_versions_one_active
  ON form_schema_versions (is_active)
  WHERE is_active = 1;

CREATE TABLE IF NOT EXISTS form_fields (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  schema_version_id INTEGER NOT NULL,
  name              TEXT NOT NULL,
  type              TEXT NOT NULL CHECK (type IN ('string', 'number', 'date', 'select', 'calculated')),
  label             TEXT,
  required          INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0, 1)),
  sort_order        INTEGER NOT NULL DEFAULT 0,
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  validation        TEXT NOT NULL DEFAULT '{}',
  extra             TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (schema_version_id) REFERENCES form_schema_versions(id) ON DELETE CASCADE,
  UNIQUE (schema_version_id, name),
  CHECK (trim(name) <> '')
);

CREATE INDEX IF NOT EXISTS ix_form_fields_schema_order
  ON form_fields (schema_version_id, sort_order, id);

CREATE TABLE IF NOT EXISTS patient_records (
  id                TEXT PRIMARY KEY,
  schema_version_id INTEGER,
  data              TEXT NOT NULL DEFAULT '{}',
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

CREATE TABLE IF NOT EXISTS crd_children (
  id          TEXT PRIMARY KEY,
  record_id   TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('dose', 'visit', 'adverse-event')),
  data        TEXT NOT NULL DEFAULT '{}',
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'error')),
  sync_error  TEXT,
  synced_at   TEXT,
  captured_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (record_id) REFERENCES patient_records(id) ON DELETE CASCADE,
  CHECK (json_valid(data))
);

CREATE INDEX IF NOT EXISTS ix_crd_children_record
  ON crd_children (record_id, kind, captured_at);
CREATE INDEX IF NOT EXISTS ix_crd_children_sync_status
  ON crd_children (sync_status, created_at DESC);

CREATE TABLE IF NOT EXISTS sync_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  direction   TEXT NOT NULL CHECK (direction IN ('pull_schema', 'push_records')),
  status      TEXT NOT NULL CHECK (status IN ('ok', 'error', 'partial')),
  started_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  finished_at TEXT,
  details     TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS ix_sync_runs_started_at
  ON sync_runs (started_at DESC);

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-crd-001', '{"codigo_inclusion":"HSA-001","iniciales":"MG","sitio":"HSA","fecha_inclusion":"05-12-25","edad":41,"sexo":"F","color_piel":"Mestiza","peso_kg":62,"estatura_cm":165,"app":"Hipertensión arterial","diagnostico":"Trombosis venosa profunda","tratamiento_concomitante":"Enalapril 10 mg","consentimiento_firmado":"Sí","nombre":"María González Pérez","documento":"12345678901","telefono":"55512345","direccion":"Calle 12 #45","estado_crd":"Firmado","firmado_por":"Dra. Luisa Ruiz","firmado_en":"05-12-25"}', 'pending');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-crd-002', '{"codigo_inclusion":"INACV001","iniciales":"JCM","sitio":"INACV","fecha_inclusion":"04-12-25","edad":56,"sexo":"M","color_piel":"Blanca","peso_kg":80,"estatura_cm":178,"app":"Diabetes tipo 2","diagnostico":"Profilaxis de tromboembolismo","tratamiento_concomitante":"Metformina 500 mg","consentimiento_firmado":"Sí","nombre":"Juan Carlos Martínez","documento":"98765432109","telefono":"55598765","direccion":"Avenida 8 #12","estado_crd":"Firmado","firmado_por":"Dr. Ángel Torres","firmado_en":"04-12-25"}', 'synced');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-crd-003', '{"codigo_inclusion":"HSA-002","iniciales":"ABR","sitio":"HSA","fecha_inclusion":"03-12-25","edad":34,"sexo":"F","color_piel":"Negra","peso_kg":55,"estatura_cm":158,"app":"Asma bronquial","diagnostico":"Embolismo pulmonar","tratamiento_concomitante":"Salbutamol","consentimiento_firmado":"Sí","nombre":"Ana Belén Rodríguez","documento":"45678912345","telefono":"55522211","direccion":"Calle 7 #98","estado_crd":"Borrador","firmado_por":"","firmado_en":""}', 'pending');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-crd-004', '{"codigo_inclusion":"HFP-001","iniciales":"PAS","sitio":"HFP","fecha_inclusion":"02-12-25","edad":66,"sexo":"M","color_piel":"Mestiza","peso_kg":74,"estatura_cm":172,"app":"Artritis reumatoide","diagnostico":"Profilaxis postoperatoria","tratamiento_concomitante":"Ibuprofeno","consentimiento_firmado":"Sí","nombre":"Pedro Antonio Sánchez","documento":"11223344556","telefono":"55544433","direccion":"Avenida 5 #33","estado_crd":"Firmado","firmado_por":"Dra. Marta Díaz","firmado_en":"02-12-25"}', 'synced');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-crd-005', '{"codigo_inclusion":"IPK-001","iniciales":"LFD","sitio":"IPK","fecha_inclusion":"01-12-25","edad":25,"sexo":"F","color_piel":"Blanca","peso_kg":58,"estatura_cm":160,"app":"Ninguno","diagnostico":"Trombosis venosa profunda","tratamiento_concomitante":"Ninguno","consentimiento_firmado":"No","nombre":"Lucía Fernández Díaz","documento":"55443322119","telefono":"55577788","direccion":"Calle 3 #21","estado_crd":"Borrador","firmado_por":"","firmado_en":""}', 'pending');

INSERT OR IGNORE INTO crd_children (id, record_id, kind, data, sync_status)
VALUES ('seed-dose-001', 'seed-crd-001', 'dose', '{"numero_tratamiento":1,"numero_toma":1,"dosis_diaria":"60 mg/día","numero_dosis":1,"dosis_recibida_mg":60,"numero_lote":"ES 250003","via_administracion":"Subcutánea","fecha_administracion":"05-12-25"}', 'pending');

INSERT OR IGNORE INTO crd_children (id, record_id, kind, data, sync_status)
VALUES ('seed-dose-002', 'seed-crd-001', 'dose', '{"numero_tratamiento":1,"numero_toma":2,"dosis_diaria":"60 mg/día","numero_dosis":2,"dosis_recibida_mg":60,"numero_lote":"ES 250003","via_administracion":"Subcutánea","fecha_administracion":"06-12-25"}', 'pending');

INSERT OR IGNORE INTO crd_children (id, record_id, kind, data, sync_status)
VALUES ('seed-visit-001', 'seed-crd-001', 'visit', '{"numero_visita":1,"tipo_visita":"Chequeo","fecha_visita":"06-12-25","observaciones_visita":"Sin eventos adversos reportados."}', 'pending');

INSERT OR IGNORE INTO crd_children (id, record_id, kind, data, sync_status)
VALUES ('seed-dose-003', 'seed-crd-002', 'dose', '{"numero_tratamiento":1,"numero_toma":1,"dosis_diaria":"60 mg/día","numero_dosis":1,"dosis_recibida_mg":60,"numero_lote":"ES 250004","via_administracion":"Intravenosa","fecha_administracion":"04-12-25"}', 'synced');

INSERT OR IGNORE INTO crd_children (id, record_id, kind, data, sync_status)
VALUES ('seed-visit-002', 'seed-crd-002', 'visit', '{"numero_visita":1,"tipo_visita":"Nueva dosis","fecha_visita":"04-12-25","observaciones_visita":"Inicio de tratamiento."}', 'synced');

INSERT OR IGNORE INTO crd_children (id, record_id, kind, data, sync_status)
VALUES ('seed-ea-001', 'seed-crd-001', 'adverse-event', '{"fecha_evento":"06-12-25","tipo_ea":"Hematoma en sitio de inyección","organo_sistema":"Sangre y sistema linfático","duracion_ea":"3 días","intensidad_ea":"Leve","gravedad_ea":"No grave","suspension_tratamiento":"No","desenlace_ea":"Vivo","causa_ea":"Posible"}', 'pending');

CREATE TRIGGER IF NOT EXISTS trg_patient_records_updated_at
AFTER UPDATE ON patient_records
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE patient_records
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = OLD.id;
END;

CREATE TRIGGER IF NOT EXISTS trg_crd_children_updated_at
AFTER UPDATE ON crd_children
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE crd_children
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = OLD.id;
END;
`;
