const RECORD_UID = 'api::patient-record.patient-record';
const MAX_RECORDS_PER_REQUEST = 500;

type UnknownRecord = Record<string, unknown>;

function getStrapi(): any {
  return (globalThis as any).strapi;
}

function isObject(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function asPayloadObject(value: unknown): UnknownRecord {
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

function pickSchemaVersionId(record: UnknownRecord): number | null {
  const value = record.schemaVersionId ?? record.schema_version_id;
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

export default {
  async sync(ctx: any) {
    const body = ctx.request?.body;

    if (!isObject(body) || !Array.isArray(body.records)) {
      ctx.status = 400;
      ctx.body = { error: 'Invalid payload' };
      return;
    }

    if (body.records.length > MAX_RECORDS_PER_REQUEST) {
      ctx.status = 400;
      ctx.body = { error: 'Too many records' };
      return;
    }

    const syncedIds: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];
    const query = getStrapi().db.query(RECORD_UID);

    for (const item of body.records) {
      if (!isObject(item) || typeof item.id !== 'string' || item.id === '') {
        ctx.status = 400;
        ctx.body = { error: 'Invalid payload' };
        return;
      }

      const hasValidData =
        typeof item.data === 'string' || isObject(item.data);
      if (!hasValidData) {
        ctx.status = 400;
        ctx.body = { error: 'Invalid payload' };
        return;
      }

      try {
        const capturedAt =
          parseDate(item.capturedAt ?? item.captured_at) ?? new Date();
        const createdAtLocal =
          parseDate(item.createdAt ?? item.created_at) ?? capturedAt;
        const syncedAt = new Date();

        const values = {
          localId: item.id,
          schemaVersionId: pickSchemaVersionId(item),
          data: asPayloadObject(item.data),
          syncStatus: 'synced',
          syncError: null,
          syncedAt: syncedAt.toISOString(),
          capturedAt: capturedAt.toISOString(),
          createdAtLocal: createdAtLocal.toISOString(),
        };

        const existing = await query.findOne({ where: { localId: item.id } });

        if (existing) {
          await query.update({ where: { id: existing.id }, data: values });
        } else {
          await query.create({ data: values });
        }

        syncedIds.push(item.id);
      } catch (_error) {
        failed.push({ id: item.id, error: 'No se pudo guardar el registro' });
      }
    }

    ctx.status = 200;
    ctx.body = { syncedIds, failed };
  },
};
