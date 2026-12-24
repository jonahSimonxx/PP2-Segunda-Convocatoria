import { getDb } from './database';
import { ApiFormField, FormField, parseFieldMeta } from '../types/models';
import { fetchFormSchema } from '../services/schemaApi';

export async function getActiveFormFields(): Promise<FormField[]> {
  const db = await getDb();
  return db.getAllAsync<FormField>(
    `SELECT f.*
     FROM form_fields f
     JOIN form_schema_versions s ON s.id = f.schema_version_id
     WHERE s.is_active = 1 AND f.is_active = 1
     ORDER BY f.sort_order ASC, f.id ASC`,
  );
}

export async function getActiveSchemaVersionId(): Promise<number | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM form_schema_versions WHERE is_active = 1 LIMIT 1',
  );
  return row?.id ?? null;
}

async function saveFormSchema(
  apiFields: ApiFormField[],
): Promise<{ versionId: number; fields: FormField[] }> {
  const db = await getDb();
  const rawPayload = JSON.stringify(apiFields);

  let versionId = 0;
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE form_schema_versions SET is_active = 0 WHERE is_active = 1');

    const result = await db.runAsync(
      `INSERT INTO form_schema_versions (source, is_active, raw_payload, notes)
       VALUES ('api', 1, ?, ?)`,
      [rawPayload, 'Sincronización desde backend'],
    );
    versionId = Number(result.lastInsertRowId);

    for (let i = 0; i < apiFields.length; i++) {
      const field = apiFields[i];
      await db.runAsync(
        `INSERT INTO form_fields (schema_version_id, name, type, label, required, sort_order, is_active, validation, extra)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          versionId,
          field.name,
          field.type,
          field.label ?? field.name,
          field.required ? 1 : 0,
          i + 1,
          JSON.stringify({
            ...(field.format ? { format: field.format } : {}),
            ...(typeof field.min === 'number' ? { min: field.min } : {}),
            ...(typeof field.max === 'number' ? { max: field.max } : {}),
            ...(field.input ? { input: field.input } : {}),
            ...(typeof field.minLength === 'number' ? { minLength: field.minLength } : {}),
            ...(typeof field.maxLength === 'number' ? { maxLength: field.maxLength } : {}),
            ...(field.noFutureDate ? { noFutureDate: true } : {}),
          }),
          JSON.stringify({
            section: field.section,
            ...(field.options ? { options: field.options } : {}),
          }),
        ],
      );
    }
  });

  const fields = await getActiveFormFields();
  return { versionId, fields };
}

export async function syncFormSchemaFromApi(): Promise<{ versionId: number; fields: FormField[] }> {
  const apiFields = await fetchFormSchema();
  return saveFormSchema(apiFields);
}

// Compatibilidad temporal con nombre anterior.
export const syncFormSchemaFromMock = syncFormSchemaFromApi;

export async function ensureCurrentFormSchema(): Promise<void> {
  const currentFields = await getActiveFormFields();

  let apiFields: ApiFormField[];
  try {
    apiFields = await fetchFormSchema();
  } catch (error) {
    if (currentFields.length > 0) {
      console.warn('No se pudo actualizar el esquema desde la API. Se usa el esquema local.', error);
      return;
    }
    throw error;
  }

  const isCurrent =
    currentFields.length === apiFields.length &&
    apiFields.every((apiField) => {
      const stored = currentFields.find((field) => field.name === apiField.name);
      if (!stored) return false;
      const meta = parseFieldMeta(stored);
      return (
        stored.type === apiField.type &&
        (stored.label ?? '') === (apiField.label ?? '') &&
        Boolean(stored.required) === Boolean(apiField.required) &&
        meta.section === apiField.section &&
        JSON.stringify(meta.options) === JSON.stringify(apiField.options ?? []) &&
        meta.min === apiField.min &&
        meta.max === apiField.max &&
        meta.input === apiField.input &&
        meta.minLength === apiField.minLength &&
        meta.maxLength === apiField.maxLength &&
        meta.noFutureDate === Boolean(apiField.noFutureDate)
      );
    });

  if (!isCurrent) {
    await saveFormSchema(apiFields);
  }
}
