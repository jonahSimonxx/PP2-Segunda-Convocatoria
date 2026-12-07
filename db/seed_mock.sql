-- Datos mock PostgreSQL para PP2 Segunda Convocatoria
-- Campos del paciente y capturas de ejemplo.

BEGIN;

UPDATE form_schema_versions
SET is_active = FALSE
WHERE is_active = TRUE;

WITH inserted_schema AS (
  INSERT INTO form_schema_versions (source, is_active, raw_payload, notes)
  VALUES (
    'mock',
    TRUE,
    '[
      {"name":"nombre_completo","type":"string"},
      {"name":"carnet_identidad","type":"string"},
      {"name":"fecha_nacimiento","type":"date"},
      {"name":"edad","type":"number"},
      {"name":"sexo","type":"string"},
      {"name":"telefono","type":"string"},
      {"name":"direccion","type":"string"},
      {"name":"estatura_cm","type":"number"},
      {"name":"peso_kg","type":"number"},
      {"name":"grupo_sanguineo","type":"select"},
      {"name":"medico_familia","type":"string"},
      {"name":"consultorio","type":"string"},
      {"name":"enfermedades","type":"string"},
      {"name":"tratamiento_activo","type":"string"},
      {"name":"alergias","type":"string"},
      {"name":"antecedentes","type":"string"},
      {"name":"motivo_consulta","type":"string"},
      {"name":"observaciones","type":"string"},
      {"name":"fecha_consulta","type":"date"}
    ]'::jsonb,
    'Mock inicial ampliado con datos de pacientes'
  )
  RETURNING id
)
INSERT INTO form_fields (schema_version_id, name, type, label, required, sort_order)
SELECT id, f.name, f.type::field_type, f.label, f.required, f.sort_order
FROM inserted_schema
CROSS JOIN (
  SELECT 'nombre_completo' AS name, 'string' AS type, 'Nombre completo' AS label, TRUE AS required, 1 AS sort_order UNION ALL
  SELECT 'carnet_identidad','string','Carnet de identidad',TRUE,2 UNION ALL
  SELECT 'fecha_nacimiento','date','Fecha de Nacimiento (DD-MM-AA)',FALSE,3 UNION ALL
  SELECT 'edad','number','Edad',FALSE,4 UNION ALL
  SELECT 'sexo','string','Sexo',FALSE,5 UNION ALL
  SELECT 'telefono','string','Telefono',FALSE,6 UNION ALL
  SELECT 'direccion','string','Direccion',FALSE,7 UNION ALL
  SELECT 'estatura_cm','number','Estatura (cm)',FALSE,8 UNION ALL
  SELECT 'peso_kg','number','Peso (kg)',FALSE,9 UNION ALL
  SELECT 'grupo_sanguineo','select','Grupo sanguineo',FALSE,10 UNION ALL
  SELECT 'medico_familia','string','Medico de la familia',FALSE,11 UNION ALL
  SELECT 'consultorio','string','Consultorio / CMF',FALSE,12 UNION ALL
  SELECT 'enfermedades','string','Enfermedades cronicas',FALSE,13 UNION ALL
  SELECT 'tratamiento_activo','string','Tratamiento activo',FALSE,14 UNION ALL
  SELECT 'alergias','string','Alergias',FALSE,15 UNION ALL
  SELECT 'antecedentes','string','Antecedentes patologicos',FALSE,16 UNION ALL
  SELECT 'motivo_consulta','string','Motivo de consulta',FALSE,17 UNION ALL
  SELECT 'observaciones','string','Observaciones',FALSE,18 UNION ALL
  SELECT 'fecha_consulta','date','Fecha de Consulta (DD-MM-AA)',FALSE,19
) f;

INSERT INTO patient_records (schema_version_id, data, sync_status, captured_at)
SELECT
  sv.id,
  '{"nombre_completo":"Maria Gonzalez Perez","carnet_identidad":"12345678901","fecha_nacimiento":"15-03-85","edad":41,"sexo":"Femenino","telefono":"55512345","direccion":"Calle 12 #45","estatura_cm":165,"peso_kg":62,"grupo_sanguineo":"O+","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Hipertension","tratamiento_activo":"Enalapril 10 mg","alergias":"Penicilina","antecedentes":"Ninguno","motivo_consulta":"Control","observaciones":"","fecha_consulta":"05-12-26"}'::jsonb,
  'pending'::sync_status,
  now()
FROM form_schema_versions sv WHERE sv.is_active = TRUE LIMIT 1;

INSERT INTO patient_records (schema_version_id, data, sync_status, captured_at)
SELECT
  sv.id,
  '{"nombre_completo":"Juan Carlos Martinez","carnet_identidad":"98765432109","fecha_nacimiento":"22-07-70","edad":56,"sexo":"Masculino","telefono":"55598765","direccion":"Avenida 8 #12","estatura_cm":178,"peso_kg":80,"grupo_sanguineo":"A+","medico_familia":"Dra. Ana Torres","consultorio":"CMF Norte","enfermedades":"Diabetes tipo 2","tratamiento_activo":"Metformina 500 mg","alergias":"Ninguna","antecedentes":"Infarto 2018","motivo_consulta":"Seguimiento","observaciones":"Glucosa 110","fecha_consulta":"04-12-26"}'::jsonb,
  'synced'::sync_status,
  now()
FROM form_schema_versions sv WHERE sv.is_active = TRUE LIMIT 1;

INSERT INTO patient_records (schema_version_id, data, sync_status, captured_at)
SELECT
  sv.id,
  '{"nombre_completo":"Ana Belen Rodriguez","carnet_identidad":"45678912345","fecha_nacimiento":"09-11-92","edad":34,"sexo":"Femenino","telefono":"55522211","direccion":"Calle 7 #98","estatura_cm":158,"peso_kg":55,"grupo_sanguineo":"B+","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Asma","tratamiento_activo":"Salbutamol","alergias":"Polvo","antecedentes":"Ninguno","motivo_consulta":"Control","observaciones":"","fecha_consulta":"03-12-26"}'::jsonb,
  'pending'::sync_status,
  now()
FROM form_schema_versions sv WHERE sv.is_active = TRUE LIMIT 1;

INSERT INTO patient_records (schema_version_id, data, sync_status, captured_at)
SELECT
  sv.id,
  '{"nombre_completo":"Pedro Antonio Sanchez","carnet_identidad":"11223344556","fecha_nacimiento":"30-01-60","edad":66,"sexo":"Masculino","telefono":"55544433","direccion":"Avenida 5 #33","estatura_cm":172,"peso_kg":74,"grupo_sanguineo":"AB+","medico_familia":"Dra. Ana Torres","consultorio":"CMF Norte","enfermedades":"Artritis","tratamiento_activo":"Ibuprofeno","alergias":"Ninguna","antecedentes":"Ninguno","motivo_consulta":"Dolor articular","observaciones":"","fecha_consulta":"02-12-26"}'::jsonb,
  'synced'::sync_status,
  now()
FROM form_schema_versions sv WHERE sv.is_active = TRUE LIMIT 1;

INSERT INTO patient_records (schema_version_id, data, sync_status, captured_at)
SELECT
  sv.id,
  '{"nombre_completo":"Lucia Fernandez Diaz","carnet_identidad":"55443322119","fecha_nacimiento":"18-05-01","edad":25,"sexo":"Femenino","telefono":"55577788","direccion":"Calle 3 #21","estatura_cm":160,"peso_kg":58,"grupo_sanguineo":"O-","medico_familia":"Dr. Luis Ruiz","consultorio":"CMF Centro","enfermedades":"Ninguna","tratamiento_activo":"Ninguno","alergias":"Ninguna","antecedentes":"Ninguno","motivo_consulta":"Check-up","observaciones":"","fecha_consulta":"01-12-26"}'::jsonb,
  'pending'::sync_status,
  now()
FROM form_schema_versions sv WHERE sv.is_active = TRUE LIMIT 1;

COMMIT;
