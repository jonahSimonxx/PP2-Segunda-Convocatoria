import {
  asPayloadObject,
  CHILD_UID,
  findPatientByCode,
  getStrapi,
  isObject,
  PATIENT_UID,
  saveChild,
  savePatient,
  toPublicRow,
  UnknownRecord,
} from '../../../shared/crdStore';

const MAX_ITEMS_PER_REQUEST = 500;
type ChildKind = 'dose' | 'visit' | 'adverse-event';

type SyncedGroup = 'records' | 'doses' | 'visits' | 'adverseEvents';

const CHILD_GROUPS: Array<{ key: string; kind: ChildKind; output: SyncedGroup }> = [
  { key: 'doses', kind: 'dose', output: 'doses' },
  { key: 'visits', kind: 'visit', output: 'visits' },
  { key: 'adverseEvents', kind: 'adverse-event', output: 'adverseEvents' },
];

export default {
  async push(ctx: any) {
    const body = ctx.request?.body;
    if (!isObject(body)) {
      ctx.status = 400;
      ctx.body = { error: 'Invalid payload' };
      return;
    }

    const records = Array.isArray(body.records) ? body.records : [];
    const children = CHILD_GROUPS.flatMap((group) =>
      Array.isArray(body[group.key])
        ? (body[group.key] as unknown[]).map((item) => ({ ...group, item }))
        : [],
    );

    if (records.length + children.length > MAX_ITEMS_PER_REQUEST) {
      ctx.status = 400;
      ctx.body = { error: 'Too many records' };
      return;
    }

    const strapi = getStrapi();
    const synced = { records: [] as string[], doses: [] as string[], visits: [] as string[], adverseEvents: [] as string[] };
    const failed: Array<{ kind: string; id: string; error: string }> = [];
    const patientLocalIdByCode = new Map<string, string>();

    async function resolvePatientLocalId(value: unknown): Promise<string | null> {
      if (typeof value !== 'string' || value.trim() === '') return null;
      const key = value.trim().toUpperCase();
      if (patientLocalIdByCode.has(key)) return patientLocalIdByCode.get(key) ?? null;

      const patient = await findPatientByCode(strapi, key);
      if (!patient) {
        const byLocalId = await strapi.db.query(PATIENT_UID).findOne({ where: { localId: value } });
        if (!byLocalId) return null;
        const existingLocalId = String(byLocalId.localId);
        patientLocalIdByCode.set(key, existingLocalId);
        return existingLocalId;
      }

      const localId = String(patient.localId);
      patientLocalIdByCode.set(key, localId);
      return localId;
    }

    for (const item of records) {
      if (!isObject(item) || typeof item.id !== 'string' || (!isObject(item.data) && typeof item.data !== 'string')) {
        failed.push({ kind: 'records', id: isObject(item) ? String(item.id ?? '') : '', error: 'Registro inválido' });
        continue;
      }

      const data = asPayloadObject(item.data);
      const code = typeof data.codigo_inclusion === 'string' ? data.codigo_inclusion : '';
      if (code.trim() === '') {
        failed.push({ kind: 'records', id: item.id, error: 'Falta el código de inclusión' });
        continue;
      }

      try {
        await savePatient(strapi, {
          localId: item.id,
          data,
          capturedAt: item.capturedAt,
          createdAt: item.createdAt,
          schemaVersionId: item.schemaVersionId,
        });
        patientLocalIdByCode.set(code.trim().toUpperCase(), item.id);
        synced.records.push(item.id);
      } catch (_error) {
        failed.push({ kind: 'records', id: item.id, error: 'No se pudo guardar el CRD' });
      }
    }

    for (const group of children) {
      const item = group.item;
      if (!isObject(item) || typeof item.id !== 'string' || (!isObject(item.data) && typeof item.data !== 'string')) {
        failed.push({ kind: group.output, id: isObject(item) ? String(item.id ?? '') : '', error: 'Registro inválido' });
        continue;
      }

      try {
        const codeOrLocalId =
          typeof item.codigo === 'string' && item.codigo.trim() !== ''
            ? item.codigo
            : item.recordLocalId;
        const localId = await resolvePatientLocalId(codeOrLocalId);
        if (!localId) {
          failed.push({ kind: group.output, id: item.id, error: 'No se encontró el CRD del paciente' });
          continue;
        }

        await saveChild(strapi, {
          localId: item.id,
          recordLocalId: localId,
          kind: group.kind,
          data: asPayloadObject(item.data),
          capturedAt: item.capturedAt,
          createdAt: item.createdAt,
        });
        synced[group.output].push(item.id);
      } catch (_error) {
        failed.push({ kind: group.output, id: item.id, error: 'No se pudo guardar el registro' });
      }
    }

    ctx.status = 200;
    ctx.body = { synced, failed };
  },

  async pull(ctx: any) {
    try {
      const strapi = getStrapi();
      const [patients, children] = await Promise.all([
        strapi.db.query(PATIENT_UID).findMany({
          orderBy: [{ capturedAt: 'desc' }],
          limit: 1000,
        }),
        strapi.db.query(CHILD_UID).findMany({
          orderBy: [{ capturedAt: 'asc' }],
          limit: 1000,
        }),
      ]);

      ctx.status = 200;
      ctx.body = {
        records: (patients as UnknownRecord[]).map((row) => ({
          ...toPublicRow(row),
          ...(typeof row.schemaVersionId === 'number' ? { schemaVersionId: row.schemaVersionId } : {}),
        })),
        children: (children as UnknownRecord[]).map((row) => ({
          ...toPublicRow(row),
          recordId: String(row.recordLocalId ?? ''),
          kind: String(row.kind ?? ''),
        })),
        serverTime: new Date().toISOString(),
      };
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'No se pudieron obtener los datos del servidor' };
    }
  },
};
