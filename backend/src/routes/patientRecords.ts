import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';

const router = Router();

const recordSchema = z.object({
  id: z.string().min(1),
  schema_version_id: z.number().int().nullable().optional(),
  schemaVersionId: z.number().int().nullable().optional(),
  data: z.union([z.string(), z.record(z.unknown())]),
  sync_status: z.enum(['pending', 'synced', 'error']).optional(),
  syncStatus: z.enum(['pending', 'synced', 'error']).optional(),
  sync_error: z.string().nullable().optional(),
  syncError: z.string().nullable().optional(),
  synced_at: z.string().nullable().optional(),
  syncedAt: z.string().nullable().optional(),
  captured_at: z.string().optional(),
  capturedAt: z.string().optional(),
  created_at: z.string().optional(),
  createdAt: z.string().optional(),
  updated_at: z.string().optional(),
  updatedAt: z.string().optional(),
});

const syncRequestSchema = z.object({
  records: z.array(recordSchema),
});

function asJsonString(value: string | Record<string, unknown>): string {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return JSON.stringify(parsed);
      }
      return JSON.stringify({});
    } catch {
      return JSON.stringify({});
    }
  }
  return JSON.stringify(value);
}

function parseDate(value: string | undefined | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

router.post('/api/patient-records/sync', async (req, res) => {
  const parsed = syncRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid payload',
      details: parsed.error.flatten(),
    });
    return;
  }

  const syncedIds: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const record of parsed.data.records) {
    try {
      const requestedSchemaVersionId = record.schemaVersionId ?? record.schema_version_id ?? null;
      let schemaVersionId: number | null = null;
      if (requestedSchemaVersionId !== null) {
        const exists = await prisma.formSchemaVersion.findUnique({
          where: { id: requestedSchemaVersionId },
          select: { id: true },
        });
        schemaVersionId = exists?.id ?? null;
      }

      const capturedAt = parseDate(record.capturedAt ?? record.captured_at) ?? new Date();
      const createdAt = parseDate(record.createdAt ?? record.created_at) ?? capturedAt;
      const data = asJsonString(record.data);
      const syncedAt = new Date();

      await prisma.patientRecord.upsert({
        where: { id: record.id },
        create: {
          id: record.id,
          schemaVersionId,
          data,
          syncStatus: 'synced',
          syncError: null,
          syncedAt,
          capturedAt,
          createdAt,
        },
        update: {
          schemaVersionId,
          data,
          syncStatus: 'synced',
          syncError: null,
          syncedAt,
          capturedAt,
        },
      });

      syncedIds.push(record.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      failed.push({ id: record.id, error: message });
    }
  }

  res.json({ syncedIds, failed });
});

router.get('/api/patient-records', async (_req, res) => {
  const records = await prisma.patientRecord.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  res.json(
    records.map((r) => ({
      ...r,
      data: (() => {
        try {
          return JSON.parse(r.data);
        } catch {
          return {};
        }
      })(),
    })),
  );
});

export default router;
