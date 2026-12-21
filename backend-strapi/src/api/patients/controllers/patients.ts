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

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getCode(data: UnknownRecord): string {
  return typeof data.codigo_inclusion === 'string' ? data.codigo_inclusion.trim() : '';
}

function badRequest(ctx: any, message: string) {
  ctx.status = 400;
  ctx.body = { error: message };
}

async function addChild(ctx: any, kind: 'dose' | 'visit'): Promise<void> {
  const body = ctx.request?.body;
  if (!isObject(body) || !isObject(body.data)) {
    badRequest(ctx, 'Payload inválido');
    return;
  }

  try {
    const patient = await findPatientByCode(getStrapi(), String(ctx.params?.codigo ?? ''));
    if (!patient) {
      ctx.status = 404;
      ctx.body = { error: 'CRD no encontrado' };
      return;
    }

    const row = await saveChild(getStrapi(), {
      localId: typeof body.id === 'string' && body.id ? body.id : makeId(kind),
      recordLocalId: String(patient.localId),
      kind,
      data: asPayloadObject(body.data),
      capturedAt: body.capturedAt,
      createdAt: body.createdAt,
    });
    ctx.status = 201;
    ctx.body = toPublicRow(row);
  } catch (_error) {
    ctx.status = 500;
    ctx.body = { error: 'No se pudo guardar el registro' };
  }
}

export default {
  async list(ctx: any) {
    try {
      const rows = await getStrapi().db.query(PATIENT_UID).findMany({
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

  async detail(ctx: any) {
    try {
      const patient = await findPatientByCode(getStrapi(), String(ctx.params?.codigo ?? ''));
      if (!patient) {
        ctx.status = 404;
        ctx.body = { error: 'CRD no encontrado' };
        return;
      }

      const children = await getStrapi().db.query(CHILD_UID).findMany({
        where: { recordLocalId: patient.localId },
        orderBy: [{ capturedAt: 'asc' }],
        limit: 1000,
      });

      const typedChildren = children as UnknownRecord[];
      ctx.status = 200;
      ctx.body = {
        patient: toPublicRow(patient),
        doses: typedChildren.filter((row) => row.kind === 'dose').map(toPublicRow),
        visits: typedChildren.filter((row) => row.kind === 'visit').map(toPublicRow),
        adverseEvents: typedChildren.filter((row) => row.kind === 'adverse-event').map(toPublicRow),
      };
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'Internal server error' };
    }
  },

  async create(ctx: any) {
    const body = ctx.request?.body;
    if (!isObject(body) || !isObject(body.data)) {
      badRequest(ctx, 'Payload inválido');
      return;
    }

    const data = asPayloadObject(body.data);
    const code = getCode(data);
    if (code === '') {
      badRequest(ctx, 'El código de inclusión es obligatorio');
      return;
    }

    try {
      const existing = await findPatientByCode(getStrapi(), code);
      if (existing) {
        ctx.status = 409;
        ctx.body = { error: 'Ya existe un CRD con ese código de inclusión' };
        return;
      }

      const row = await savePatient(getStrapi(), {
        localId: typeof body.id === 'string' && body.id ? body.id : makeId('crd'),
        data,
        capturedAt: body.capturedAt,
        createdAt: body.createdAt,
        schemaVersionId: body.schemaVersionId,
      });
      ctx.status = 201;
      ctx.body = toPublicRow(row);
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'No se pudo crear el CRD' };
    }
  },

  async update(ctx: any) {
    const body = ctx.request?.body;
    if (!isObject(body) || !isObject(body.data)) {
      badRequest(ctx, 'Payload inválido');
      return;
    }

    try {
      const patient = await findPatientByCode(getStrapi(), String(ctx.params?.codigo ?? ''));
      if (!patient) {
        ctx.status = 404;
        ctx.body = { error: 'CRD no encontrado' };
        return;
      }

      const row = await savePatient(getStrapi(), {
        localId: String(patient.localId),
        data: asPayloadObject(body.data),
        capturedAt: body.capturedAt,
        createdAt: body.createdAt,
        schemaVersionId: body.schemaVersionId,
      });
      ctx.status = 200;
      ctx.body = toPublicRow(row);
    } catch (_error) {
      ctx.status = 500;
      ctx.body = { error: 'No se pudo actualizar el CRD' };
    }
  },

  async addDose(ctx: any) {
    await addChild(ctx, 'dose');
  },

  async addVisit(ctx: any) {
    await addChild(ctx, 'visit');
  },
};
