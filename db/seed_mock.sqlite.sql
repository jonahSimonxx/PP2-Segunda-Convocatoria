-- Datos mock SQLite para PP2 Segunda Convocatoria
-- Campos del paciente y capturas de ejemplo.

PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

UPDATE form_schema_versions
SET is_active = 0
WHERE is_active = 1;

INSERT INTO form_schema_versions (source, is_active, raw_payload, notes)
VALUES (
  'mock',
  1,
  '[{"name":"nombre_completo","type":"string"},{"name":"carnet_identidad","type":"string"},{"name":"fecha_nacimiento","type":"date"},{"name":"edad","type":"number"},{"name":"sexo","type":"string"},{"name":"telefono","type":"string"},{"name":"direccion","type":"string"},{"name":"estatura_cm","type":"number"},{"name":"peso_kg","type":"number"},{"name":"grupo_sanguineo","type":"select"},{"name":"medico_familia","type":"string"},{"name":"consultorio","type":"string"},{"name":"enfermedades","type":"string"},{"name":"tratamiento_activo","type":"string"},{"name":"alergias","type":"string"},{"name":"antecedentes","type":"string"},{"name":"motivo_consulta","type":"string"},{"name":"observaciones","type":"string"},{"name":"fecha_consulta","type":"date"}]',
  'Mock inicial ampliado con datos de pacientes'
);

WITH fields(name, type, label, required, sort_order) AS (
  SELECT 'nombre_completo','string','Nombre completo',1,1 UNION ALL
  SELECT 'carnet_identidad','string','Carnet de identidad',1,2 UNION ALL
  SELECT 'fecha_nacimiento','date','Fecha de Nacimiento (DD-MM-AA)',0,3 UNION ALL
  SELECT 'edad','number','Edad',0,4 UNION ALL
  SELECT 'sexo','string','Sexo',0,5 UNION ALL
  SELECT 'telefono','string','Telefono',0,6 UNION ALL
  SELECT 'direccion','string','Direccion',0,7 UNION ALL
  SELECT 'estatura_cm','number','Estatura (cm)',0,8 UNION ALL
  SELECT 'peso_kg','number','Peso (kg)',0,9 UNION ALL
  SELECT 'grupo_sanguineo','select','Grupo sanguineo',0,10 UNION ALL
  SELECT 'medico_familia','string','Medico de la familia',0,11 UNION ALL
  SELECT 'consultorio','string','Consultorio / CMF',0,12 UNION ALL
  SELECT 'enfermedades','string','Enfermedades cronicas',0,13 UNION ALL
  SELECT 'tratamiento_activo','string','Tratamiento activo',0,14 UNION ALL
  SELECT 'alergias','string','Alergias',0,15 UNION ALL
  SELECT 'antecedentes','string','Antecedentes patologicos',0,16 UNION ALL
  SELECT 'motivo_consulta','string','Motivo de consulta',0,17 UNION ALL
  SELECT 'observaciones','string','Observaciones',0,18 UNION ALL
  SELECT 'fecha_consulta','date','Fecha de Consulta (DD-MM-AA)',0,19
)
INSERT INTO form_fields (schema_version_id, name, type, label, required, sort_order)
SELECT sv.id, f.name, f.type, f.label, f.required, f.sort_order
FROM form_schema_versions sv
CROSS JOIN fields f
WHERE sv.is_active = 1;

INSERT INTO patient_records (id, schema_version_id, data, sync_status, captured_at)
SELECT 'seed-patient-001', sv.id, '{"nombre_completo":"Maria Gonzalez Perez","carnet_identidad":"12345678901","fecha_nacimiento":"15-03-85","edad":41,"sexo":"Femenino","telefono":"55512345","direccion":"Calle 12 #45","estatura_cm":165,"peso_kg":62,"grupo_sanguineo":"O+","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Hipertension","tratamiento_activo":"Enalapril 10 mg","alergias":"Penicilina","antecedentes":"Ninguno","motivo_consulta":"Control","observaciones":"","fecha_consulta":"05-12-26"}', 'pending', strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM form_schema_versions sv WHERE sv.is_active = 1;

INSERT INTO patient_records (id, schema_version_id, data, sync_status, captured_at)
SELECT 'seed-patient-002', sv.id, '{"nombre_completo":"Juan Carlos Martinez","carnet_identidad":"98765432109","fecha_nacimiento":"22-07-70","edad":56,"sexo":"Masculino","telefono":"55598765","direccion":"Avenida 8 #12","estatura_cm":178,"peso_kg":80,"grupo_sanguineo":"A+","medico_familia":"Dra. Ana Torres","consultorio":"CMF Norte","enfermedades":"Diabetes tipo 2","tratamiento_activo":"Metformina 500 mg","alergias":"Ninguna","antecedentes":"Infarto 2018","motivo_consulta":"Seguimiento","observaciones":"Glucosa 110","fecha_consulta":"04-12-26"}', 'synced', strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM form_schema_versions sv WHERE sv.is_active = 1;

INSERT INTO patient_records (id, schema_version_id, data, sync_status, captured_at)
SELECT 'seed-patient-003', sv.id, '{"nombre_completo":"Ana Belen Rodriguez","carnet_identidad":"45678912345","fecha_nacimiento":"09-11-92","edad":34,"sexo":"Femenino","telefono":"55522211","direccion":"Calle 7 #98","estatura_cm":158,"peso_kg":55,"grupo_sanguineo":"B+","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Asma","tratamiento_activo":"Salbutamol","alergias":"Polvo","antecedentes":"Ninguno","motivo_consulta":"Control","observaciones":"","fecha_consulta":"03-12-26"}', 'pending', strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM form_schema_versions sv WHERE sv.is_active = 1;

INSERT INTO patient_records (id, schema_version_id, data, sync_status, captured_at)
SELECT 'seed-patient-004', sv.id, '{"nombre_completo":"Pedro Antonio Sanchez","carnet_identidad":"11223344556","fecha_nacimiento":"30-01-60","edad":66,"sexo":"Masculino","telefono":"55544433","direccion":"Avenida 5 #33","estatura_cm":172,"peso_kg":74,"grupo_sanguineo":"AB+","medico_familia":"Dra. Ana Torres","consultorio":"CMF Norte","enfermedades":"Artritis","tratamiento_activo":"Ibuprofeno","alergias":"Ninguna","antecedentes":"Ninguno","motivo_consulta":"Dolor articular","observaciones":"","fecha_consulta":"02-12-26"}', 'synced', strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM form_schema_versions sv WHERE sv.is_active = 1;

INSERT INTO patient_records (id, schema_version_id, data, sync_status, captured_at)
SELECT 'seed-patient-005', sv.id, '{"nombre_completo":"Lucia Fernandez Diaz","carnet_identidad":"55443322119","fecha_nacimiento":"18-05-01","edad":25,"sexo":"Femenino","telefono":"55577788","direccion":"Calle 3 #21","estatura_cm":160,"peso_kg":58,"grupo_sanguineo":"O-","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Ninguna","tratamiento_activo":"Ninguno","alergias":"Ninguna","antecedentes":"Ninguno","motivo_consulta":"Check-up","observaciones":"","fecha_consulta":"01-12-26"}', 'pending', strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM form_schema_versions sv WHERE sv.is_active = 1;

COMMIT;
