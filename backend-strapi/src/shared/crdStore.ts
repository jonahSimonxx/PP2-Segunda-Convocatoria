export const PATIENT_UID = 'api::patient-record.patient-record';
export const CHILD_UID = 'api::crd-child.crd-child';

export type UnknownRecord = Record<string, unknown>;

export function getStrapi(): any {
  return (globalThis as any).strapi;
}

export function isObject(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseDate(value: unknown, fallback: Date): string {
  if (typeof value === 'string' && value.trim() !== '') {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return fallback.toISOString();
}

export function asPayloadObject(value: unknown): UnknownRecord {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (isObject(parsed)) return parsed;
    } catch {
      return {};
    }
    return {};
  }
  return isObject(value) ? value : {};
}

export async function findPatientByCode(strapi: any, code: string): Promise<UnknownRecord | null> {
  const rows = await strapi.db.query(PATIENT_UID).findMany({ limit: 1000 });
  const target = code.trim().toUpperCase();
  return (rows as UnknownRecord[]).find((row) => {
    const data = asPayloadObject(row.data);
    return typeof data.codigo_inclusion === 'string' && data.codigo_inclusion.toUpperCase() === target;
  }) ?? null;
}

export function findChildByLocalId(strapi: any, localId: string): UnknownRecord | null {
  return strapi.db.query(CHILD_UID).findOne({ where: { localId } }) as UnknownRecord | null;
}

export interface StorePayload {
  localId: string;
  data: UnknownRecord;
  capturedAt?: unknown;
  createdAt?: unknown;
  schemaVersionId?: unknown;
}

export async function savePatient(strapi: any, payload: StorePayload): Promise<UnknownRecord> {
  const query = strapi.db.query(PATIENT_UID);
  const now = new Date();
  const values = {
    localId: payload.localId,
    data: payload.data,
    syncStatus: 'synced',
    syncError: null,
    syncedAt: now.toISOString(),
    capturedAt: parseDate(payload.capturedAt, now),
    createdAtLocal: parseDate(payload.createdAt, now),
    ...(typeof payload.schemaVersionId === 'number' ? { schemaVersionId: payload.schemaVersionId } : {}),
  };

  const existing = await query.findOne({ where: { localId: payload.localId } });
  if (existing) {
    return query.update({ where: { id: existing.id }, data: values }) as Promise<UnknownRecord>;
  }
  return query.create({ data: values }) as Promise<UnknownRecord>;
}

export interface ChildStorePayload extends StorePayload {
  recordLocalId: string;
  kind: 'dose' | 'visit' | 'adverse-event';
}

export async function saveChild(strapi: any, payload: ChildStorePayload): Promise<UnknownRecord> {
  const query = strapi.db.query(CHILD_UID);
  const now = new Date();
  const values = {
    localId: payload.localId,
    recordLocalId: payload.recordLocalId,
    kind: payload.kind,
    data: payload.data,
    syncStatus: 'synced',
    syncError: null,
    syncedAt: now.toISOString(),
    capturedAt: parseDate(payload.capturedAt, now),
    createdAtLocal: parseDate(payload.createdAt, now),
  };

  const existing = await query.findOne({ where: { localId: payload.localId } });
  if (existing) {
    return query.update({ where: { id: existing.id }, data: values }) as Promise<UnknownRecord>;
  }
  return query.create({ data: values }) as Promise<UnknownRecord>;
}

export function toPublicRow(row: UnknownRecord): UnknownRecord {
  return {
    id: row.localId,
    data: asPayloadObject(row.data),
    capturedAt: row.capturedAt,
    createdAt: row.createdAtLocal,
    syncedAt: row.syncedAt,
  };
}
