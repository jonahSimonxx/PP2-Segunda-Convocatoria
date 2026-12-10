import { Router } from 'express';
import { prisma } from '../prisma';

const router = Router();

type ApiFormField = {
  name: string;
  type: string;
  label?: string;
  required?: boolean;
  options?: string[];
  format?: string;
  sourceField?: string;
};

function parseJsonObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

router.get('/api/form-schema/active', async (_req, res) => {
  const version = await prisma.formSchemaVersion.findFirst({
    where: { isActive: true },
    orderBy: { syncedAt: 'desc' },
    include: {
      fields: {
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      },
    },
  });

  if (!version) {
    res.json([] as ApiFormField[]);
    return;
  }

  const payload: ApiFormField[] = version.fields.map((field) => {
    const validation = parseJsonObject(field.validation);
    const extra = parseJsonObject(field.extra);
    const options = Array.isArray(extra.options) ? extra.options.filter((v): v is string => typeof v === 'string') : undefined;
    const sourceField = typeof extra.sourceField === 'string' ? extra.sourceField : undefined;
    const format = typeof validation.format === 'string' ? validation.format : undefined;

    const item: ApiFormField = {
      name: field.name,
      type: field.type,
    };

    if (field.label) item.label = field.label;
    if (field.required) item.required = true;
    if (options && options.length > 0) item.options = options;
    if (format) item.format = format;
    if (sourceField) item.sourceField = sourceField;

    return item;
  });

  res.json(payload);
});

export default router;
