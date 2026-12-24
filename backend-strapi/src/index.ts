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
      validation: {
        ...(field.format ? { format: field.format } : {}),
        ...(typeof field.min === 'number' ? { min: field.min } : {}),
        ...(typeof field.max === 'number' ? { max: field.max } : {}),
        ...(field.input ? { input: field.input } : {}),
        ...(typeof field.minLength === 'number' ? { minLength: field.minLength } : {}),
        ...(typeof field.maxLength === 'number' ? { maxLength: field.maxLength } : {}),
        ...(field.noFutureDate ? { noFutureDate: true } : {}),
      },
      extra: {
        section: field.section,
        ...(field.options ? { options: field.options } : {}),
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

function hasCrdCode(data: UnknownRecord): boolean {
  return typeof data.codigo_inclusion === 'string' && data.codigo_inclusion.trim() !== '';
}

async function seedChildrenForRecord(
  strapi: StrapiInstance,
  localId: string,
  inclusionDate: unknown,
  capturedAt: string,
): Promise<void> {
  const childQuery = strapi.db.query('api::crd-child.crd-child');
  const dose = {
    numero_tratamiento: 1,
    numero_toma: 1,
    dosis_diaria: '60 mg/día',
    numero_dosis: 1,
    dosis_recibida_mg: 60,
    numero_lote: 'ES 250003',
    via_administracion: 'Subcutánea',
    fecha_administracion: inclusionDate,
  };
  const visit = {
    numero_visita: 1,
    tipo_visita: 'Chequeo',
    fecha_visita: inclusionDate,
    observaciones_visita: 'Primera visita de seguimiento.',
  };

  for (const [kind, payload] of [['dose', dose], ['visit', visit]] as const) {
    const childLocalId = `${localId}-${kind}`;
    const existing = await childQuery.findOne({ where: { localId: childLocalId } });
    if (existing) continue;

    await childQuery.create({
      data: {
        localId: childLocalId,
        recordLocalId: localId,
        kind,
        data: payload,
        syncStatus: 'synced',
        syncedAt: new Date().toISOString(),
        capturedAt,
        createdAtLocal: capturedAt,
      },
    });
  }
}

async function migrateLegacyRecords(strapi: StrapiInstance): Promise<void> {
  const query = strapi.db.query(RECORD_UID);
  const existingRows = await query.findMany({ limit: 1000 }) as UnknownRecord[];
  const now = new Date();
  let migrated = 0;

  // Capturas guardadas por una versión anterior de la app: se convierten in place.
  for (let index = 0; index < existingRows.length; index += 1) {
    const row = existingRows[index];
    const localId = String(row.localId ?? '');
    const legacyData = asObject(row.data);
    if (!localId || hasCrdCode(legacyData)) continue;

    const data = toCrdData(legacyData, index + 1);
    const capturedAt = toIso(row.capturedAt, now);
    await query.update({
      where: { id: row.id },
      data: {
        data,
        syncStatus: 'synced',
        syncError: null,
        syncedAt: toIso(row.syncedAt, now),
      },
    });
    await seedChildrenForRecord(strapi, localId, data.fecha_inclusion, capturedAt);
    migrated += 1;
  }

  if (migrated > 0) {
    console.log(`[strapi] Convertidas ${migrated} capturas legacy a CRD.`);
    return;
  }

  if (existingRows.length > 0) return;

  const legacyPath =
    process.env.LEGACY_PRISMA_DB ??
    path.resolve(process.cwd(), '..', 'backend', 'prisma', 'dev.db');

  if (!fs.existsSync(legacyPath)) return;

  const Database: any = require('better-sqlite3');
  const legacyDb = new Database(legacyPath, { readonly: true });
  let rows: UnknownRecord[] = [];

  try {
    rows = legacyDb
      .prepare(
        `SELECT id, schema_version_id, data, sync_status, sync_error,
                synced_at, captured_at, created_at, updated_at
         FROM patient_records`,
      )
      .all() as UnknownRecord[];
  } finally {
    legacyDb.close();
  }

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const localId = String(row.id ?? '');
    if (!localId) continue;

    const duplicate = await query.findOne({ where: { localId } });
    if (duplicate) continue;

    const legacyData = asObject(row.data);
    const data = toCrdData(legacyData, index + 1);
    const capturedAt = toIso(row.captured_at, now);

    await query.create({
      data: {
        localId,
        schemaVersionId:
          typeof row.schema_version_id === 'number' ? row.schema_version_id : null,
        data,
        syncStatus: 'synced',
        syncError: typeof row.sync_error === 'string' ? row.sync_error : null,
        syncedAt: toIso(row.synced_at, now),
        capturedAt,
        createdAtLocal: toIso(row.created_at, now),
        updatedAtLocal: toIso(row.updated_at, now),
      },
    });
    await seedChildrenForRecord(strapi, localId, data.fecha_inclusion, capturedAt);
  }

  if (rows.length > 0) {
    console.log(`[strapi] Migradas ${rows.length} capturas a CRD desde ${legacyPath}.`);
  }
}

function toCrdData(legacy: UnknownRecord, index: number): UnknownRecord {
  const fullName = typeof legacy.nombre_completo === 'string' ? legacy.nombre_completo.trim() : '';
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
    .slice(0, 3);
  const date = typeof legacy.fecha_consulta === 'string' && legacy.fecha_consulta.trim() !== ''
    ? legacy.fecha_consulta
    : '01-01-25';

  return {
    codigo_inclusion: `MOCK-${String(index).padStart(3, '0')}`,
    iniciales: initials || 'PN',
    sitio: index % 2 === 1 ? 'INACV' : 'HSA',
    fecha_inclusion: date,
    edad: typeof legacy.edad === 'number' ? legacy.edad : null,
    sexo: legacy.sexo === 'M' || legacy.sexo === 'F' ? legacy.sexo : 'F',
    color_piel: 'Mestiza',
    peso_kg: typeof legacy.peso_kg === 'number' ? legacy.peso_kg : null,
    estatura_cm: typeof legacy.estatura_cm === 'number' ? legacy.estatura_cm : null,
    app: typeof legacy.antecedentes === 'string' ? legacy.antecedentes : '',
    diagnostico: typeof legacy.motivo_consulta === 'string' ? legacy.motivo_consulta : 'Consulta de seguimiento',
    tratamiento_concomitante: typeof legacy.tratamiento_activo === 'string' ? legacy.tratamiento_activo : '',
    consentimiento_firmado: 'Sí',
    nombre: fullName,
    documento: typeof legacy.carnet_identidad === 'string' ? legacy.carnet_identidad : '',
    telefono: typeof legacy.telefono === 'string' ? legacy.telefono : '',
    direccion: typeof legacy.direccion === 'string' ? legacy.direccion : '',
    estado_crd: 'Firmado',
    firmado_por: 'Investigador del sitio',
    firmado_en: date,
  };
}

export default {
  register({ strapi }: { strapi: StrapiInstance }) {
    const contentApi = (strapi as any).contentAPI;
    if (contentApi && typeof contentApi.addInputParams === 'function') {
      contentApi.addInputParams({
        records: { schema: (z: any) => z.array(z.any()) },
        doses: { schema: (z: any) => z.array(z.any()) },
        visits: { schema: (z: any) => z.array(z.any()) },
        adverseEvents: { schema: (z: any) => z.array(z.any()) },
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
