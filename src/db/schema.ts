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
VALUES ('seed-patient-001', '{"nombre_completo":"Maria Gonzalez Perez","carnet_identidad":"12345678901","fecha_nacimiento":"15-03-85","edad":41,"sexo":"F","telefono":"55512345","direccion":"Calle 12 #45","estatura_cm":165,"peso_kg":62,"grupo_sanguineo":"O+","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Hipertension","tratamiento_activo":"Enalapril 10 mg","alergias":"Penicilina","antecedentes":"Ninguno","motivo_consulta":"Control","observaciones":"","fecha_consulta":"05-12-26"}', 'pending');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-patient-002', '{"nombre_completo":"Juan Carlos Martinez","carnet_identidad":"98765432109","fecha_nacimiento":"22-07-70","edad":56,"sexo":"M","telefono":"55598765","direccion":"Avenida 8 #12","estatura_cm":178,"peso_kg":80,"grupo_sanguineo":"A+","medico_familia":"Dra. Ana Torres","consultorio":"CMF Norte","enfermedades":"Diabetes tipo 2","tratamiento_activo":"Metformina 500 mg","alergias":"Ninguna","antecedentes":"Infarto 2018","motivo_consulta":"Seguimiento","observaciones":"Glucosa 110","fecha_consulta":"04-12-26"}', 'synced');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-patient-003', '{"nombre_completo":"Ana Belen Rodriguez","carnet_identidad":"45678912345","fecha_nacimiento":"09-11-92","edad":34,"sexo":"F","telefono":"55522211","direccion":"Calle 7 #98","estatura_cm":158,"peso_kg":55,"grupo_sanguineo":"B+","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Asma","tratamiento_activo":"Salbutamol","alergias":"Polvo","antecedentes":"Ninguno","motivo_consulta":"Control","observaciones":"","fecha_consulta":"03-12-26"}', 'pending');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-patient-004', '{"nombre_completo":"Pedro Antonio Sanchez","carnet_identidad":"11223344556","fecha_nacimiento":"30-01-60","edad":66,"sexo":"M","telefono":"55544433","direccion":"Avenida 5 #33","estatura_cm":172,"peso_kg":74,"grupo_sanguineo":"AB+","medico_familia":"Dra. Ana Torres","consultorio":"CMF Norte","enfermedades":"Artritis","tratamiento_activo":"Ibuprofeno","alergias":"Ninguna","antecedentes":"Ninguno","motivo_consulta":"Dolor articular","observaciones":"","fecha_consulta":"02-12-26"}', 'synced');

INSERT OR IGNORE INTO patient_records (id, data, sync_status)
VALUES ('seed-patient-005', '{"nombre_completo":"Lucia Fernandez Diaz","carnet_identidad":"55443322119","fecha_nacimiento":"18-05-01","edad":25,"sexo":"F","telefono":"55577788","direccion":"Calle 3 #21","estatura_cm":160,"peso_kg":58,"grupo_sanguineo":"O-","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Ninguna","tratamiento_activo":"Ninguno","alergias":"Ninguna","antecedentes":"Ninguno","motivo_consulta":"Check-up","observaciones":"","fecha_consulta":"01-12-26"}', 'pending');

UPDATE patient_records
SET data = REPLACE(REPLACE(data, '"sexo":"Femenino"', '"sexo":"F"'), '"sexo":"Masculino"', '"sexo":"M"')
WHERE data LIKE '%"sexo":"Femenino"%' OR data LIKE '%"sexo":"Masculino"%';

CREATE TRIGGER IF NOT EXISTS trg_patient_records_updated_at
AFTER UPDATE ON patient_records
FOR EACH ROW
WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE patient_records
  SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = OLD.id;
END;
`;
