-- Datos mock para PP2 Segunda Convocatoria
-- Basado en el ejemplo del tutor: lista de campos con name y type.

BEGIN;

-- Desactivar versión activa anterior (si existe) para mantener una sola activa.
UPDATE form_schema_versions
SET is_active = FALSE
WHERE is_active = TRUE;

-- Insertar versión mock del esquema
WITH inserted_schema AS (
  INSERT INTO form_schema_versions (source, is_active, raw_payload, notes)
  VALUES (
    'mock',
    TRUE,
    '[
      {"name":"edad","type":"number"},
      {"name":"address","type":"string"}
    ]'::jsonb,
    'Mock inicial basado en conversación con tutor'
  )
  RETURNING id
)
INSERT INTO form_fields (schema_version_id, name, type, label, required, sort_order)
SELECT id, 'edad', 'number'::field_type, 'Edad', TRUE, 1 FROM inserted_schema
UNION ALL
SELECT id, 'address', 'string'::field_type, 'Dirección', FALSE, 2 FROM inserted_schema;

-- Captura de ejemplo
INSERT INTO patient_records (schema_version_id, data, sync_status, captured_at)
SELECT
  sv.id,
  '{"edad": 35, "address": "Calle 10 #123"}'::jsonb,
  'pending'::sync_status,
  now()
FROM form_schema_versions sv
WHERE sv.is_active = TRUE
LIMIT 1;

COMMIT;
