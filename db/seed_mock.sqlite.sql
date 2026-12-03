-- Datos mock SQLite para PP2 Segunda Convocatoria
-- Basado en el ejemplo del tutor: [{"name":"edad","type":"number"},{"name":"address","type":"string"}]

PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

-- Desactivar versión activa anterior si existe
UPDATE form_schema_versions
SET is_active = 0
WHERE is_active = 1;

-- Insertar versión mock del esquema
INSERT INTO form_schema_versions (source, is_active, raw_payload, notes)
VALUES (
  'mock',
  1,
  '[{"name":"edad","type":"number"},{"name":"address","type":"string"}]',
  'Mock inicial basado en conversación con tutor'
);

-- Campos asociados a la versión activa recién insertada
INSERT INTO form_fields (schema_version_id, name, type, label, required, sort_order)
SELECT id, 'edad', 'number', 'Edad', 1, 1
FROM form_schema_versions WHERE is_active = 1
UNION ALL
SELECT id, 'address', 'string', 'Dirección', 0, 2
FROM form_schema_versions WHERE is_active = 1;

-- Captura de ejemplo
INSERT INTO patient_records (id, schema_version_id, data, sync_status, captured_at)
SELECT
  lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6))),
  sv.id,
  '{"edad":35,"address":"Calle 10 #123"}',
  'pending',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM form_schema_versions sv
WHERE sv.is_active = 1
LIMIT 1;

COMMIT;
