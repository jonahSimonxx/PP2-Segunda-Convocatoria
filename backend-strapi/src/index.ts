import fs from 'node:fs';
import path from 'node:path';
import type { Core } from '@strapi/strapi';
import { FORM_SCHEMA } from './shared/formSchema';

const VERSION_UID = 'api::form-schema-version.form-schema-version';
const FIELD_UID = 'api::form-field.form-field';
const RECORD_UID = 'api::patient-record.patient-record';

type StrapiInstance = Core.Strapi;
type UnknownRecord = Record<string, unknown>;

function asObject(value: unknown): UnknownRecord {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as UnknownRecord;
      }
    } catch {
      return {};
    }
    return {};
  }

  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

function toIso(value: unknown, fallback: Date): string {
  if (typeof value === 'string' && value.trim() !== '') {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return fallback.toISOString();
}

async function seedFormSchema(strapi: StrapiInstance): Promise<void> {
  const versionQuery = strapi.db.query(VERSION_UID);
  const fieldQuery = strapi.db.query(FIELD_UID);

  let activeVersion = await versionQuery.findMany({
    where: { isActive: true },
    limit: 1,
  });

  if (activeVersion.length === 0) {
    const created = await versionQuery.create({
      data: {
        source: 'api',
        isActive: true,
        rawPayload: FORM_SCHEMA,
        notes: 'Seed inicial del formulario PP2 (Strapi)',
      },
    });
    activeVersion = [created];
    console.log('[strapi] Versión inicial del esquema creada.');
  } else {
    await versionQuery.update({
      where: { id: activeVersion[0].id },
      data: { rawPayload: FORM_SCHEMA, isActive: true },
    });
  }

  const currentlyActive = await fieldQuery.findMany({ where: { isActive: true } });
  for (const field of currentlyActive) {
    await fieldQuery.update({ where: { id: field.id }, data: { isActive: false } });
  }

  for (let index = 0; index < FORM_SCHEMA.length; index += 1) {
    const field = FORM_SCHEMA[index];
    const values = {
      name: field.name,
      type: field.type,
      label: field.label ?? field.name,
      required: Boolean(field.required),
      sortOrder: index + 1,
      isActive: true,
      validation: field.format ? { format: field.format } : {},
      extra: {
        ...(field.options ? { options: field.options } : {}),
        ...(field.sourceField ? { sourceField: field.sourceField } : {}),
      },
    };

    const existing = await fieldQuery.findOne({ where: { name: field.name } });
    if (existing) {
      await fieldQuery.update({ where: { id: existing.id }, data: values });
    } else {
      await fieldQuery.create({ data: values });
    }
  }

  console.log(`[strapi] Esquema activo con ${FORM_SCHEMA.length} campos.`);
}

async function migrateLegacyRecords(strapi: StrapiInstance): Promise<void> {
  const query = strapi.db.query(RECORD_UID);
  const existingCount = await query.count();
  if (existingCount > 0) return;

  const legacyPath =
    process.env.LEGACY_PRISMA_DB ??
    path.resolve(process.cwd(), '..', 'backend', 'prisma', 'dev.db');

  if (!fs.existsSync(legacyPath)) return;

  const Database: any = require('better-sqlite3');
  const legacy = new Database(legacyPath, { readonly: true });
  let rows: UnknownRecord[] = [];

  try {
    rows = legacy
      .prepare(
        `SELECT id, schema_version_id, data, sync_status, sync_error,
                synced_at, captured_at, created_at, updated_at
         FROM patient_records`,
      )
      .all() as UnknownRecord[];
  } finally {
    legacy.close();
  }

  const now = new Date();
  for (const row of rows) {
    const localId = String(row.id ?? '');
    if (!localId) continue;

    const duplicate = await query.findOne({ where: { localId } });
    if (duplicate) continue;

    await query.create({
      data: {
        localId,
        schemaVersionId:
          typeof row.schema_version_id === 'number' ? row.schema_version_id : null,
        data: asObject(row.data),
        syncStatus: 'synced',
        syncError: typeof row.sync_error === 'string' ? row.sync_error : null,
        syncedAt: toIso(row.synced_at, now),
        capturedAt: toIso(row.captured_at, now),
        createdAtLocal: toIso(row.created_at, now),
        updatedAtLocal: toIso(row.updated_at, now),
      },
    });
  }

  if (rows.length > 0) {
    console.log(`[strapi] Migradas ${rows.length} capturas desde ${legacyPath}.`);
  }
}

export default {
  register({ strapi }: { strapi: StrapiInstance }) {
    const contentApi = (strapi as any).contentAPI;
    if (contentApi && typeof contentApi.addInputParams === 'function') {
      contentApi.addInputParams({
        records: {
          schema: (z: any) => z.array(z.any()),
        },
      });
    }
  },

  async bootstrap({ strapi }: { strapi: StrapiInstance }) {
    try {
      await seedFormSchema(strapi);
    } catch (error) {
      console.error('[strapi] No se pudo sembrar el esquema:', error);
    }

    try {
      await migrateLegacyRecords(strapi);
    } catch (error) {
      console.error('[strapi] No se pudieron migrar capturas legacy:', error);
    }
  },
};
