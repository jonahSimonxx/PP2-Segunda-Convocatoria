import {
  asPayloadObject,
  CHILD_UID,
  findPatientByCode,
  getStrapi,
  isObject,
  saveChild,
  toPublicRow,
  UnknownRecord,
} from '../../../shared/crdStore';

export default {
  async list(ctx: any) {
    try {
      const code = typeof ctx.query?.paciente === 'string' ? ctx.query.paciente : '';
      const where: UnknownRecord = { kind: 'adverse-event' };

      if (code.trim() !== '') {
        const patient = await findPatientByCode(getStrapi(), code);
        if (!patient) {
          ctx.status = 200;
          ctx.body = [];
          return;
        }
        where.recordLocalId = patient.localId;
      }

      const rows = await getStrapi().db.query(CHILD_UID).findMany({
        where,
        orderBy: [{ capturedAt: 'desc' }],
        limit: 1000,
      });
      ctx.status = 200;
      ctx.body = (rows as UnknownRecord[]).map(toPublicRow);
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'Internal server error' };
    }
  },

  async create(ctx: any) {
    const body = ctx.request?.body;
    if (!isObject(body) || !isObject(body.data) || typeof body.codigo !== 'string') {
      ctx.status = 400;
      ctx.body = { error: 'Payload inválido' };
      return;
    }

    try {
      const patient = await findPatientByCode(getStrapi(), body.codigo);
      if (!patient) {
        ctx.status = 404;
        ctx.body = { error: 'CRD no encontrado' };
        return;
      }

      const row = await saveChild(getStrapi(), {
        localId: typeof body.id === 'string' && body.id ? body.id : `ea-${Date.now()}`,
        recordLocalId: String(patient.localId),
        kind: 'adverse-event',
        data: asPayloadObject(body.data),
        capturedAt: body.capturedAt,
        createdAt: body.createdAt,
      });
      ctx.status = 201;
      ctx.body = toPublicRow(row);
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'No se pudo guardar el evento adverso' };
    }
  },
};
