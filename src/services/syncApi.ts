import { getPatientRecord } from '../db/patientRecords.repo';
import { CrdChildRecord, PatientRecord } from '../types/models';
import { apiRequest } from './apiClient';

type SyncedGroup = 'records' | 'doses' | 'visits' | 'adverseEvents';

export interface SyncRecordsResponse {
  synced: Record<SyncedGroup, string[]>;
  failed: Array<{ kind: SyncedGroup; id: string; error: string }>;
}

export interface PullRecord {
  id: string;
  data: string;
  capturedAt?: string;
  createdAt?: string;
  schemaVersionId?: number | null;
}

export interface PullChild {
  id: string;
  recordId: string;
  kind: 'dose' | 'visit' | 'adverse-event';
  data: string;
  capturedAt?: string;
  createdAt?: string;
}

export interface PullResponse {
  records: PullRecord[];
  children: PullChild[];
  serverTime?: string;
}

interface SyncPayloadItem {
  id: string;
  codigo?: string;
  data: string;
  capturedAt: string;
  createdAt: string;
  schemaVersionId?: number | null;
}

function toPayloadItem(record: PatientRecord): SyncPayloadItem {
  return {
    id: record.id,
    data: record.data,
    capturedAt: record.captured_at,
    createdAt: record.created_at,
    schemaVersionId: record.schema_version_id,
  };
}

function toChildPayloadItem(child: CrdChildRecord, codigo: string): SyncPayloadItem {
  return {
    id: child.id,
    codigo,
    data: child.data,
    capturedAt: child.captured_at,
    createdAt: child.created_at,
  };
}

function codeOf(record: PatientRecord): string {
  try {
    const data = JSON.parse(record.data) as { codigo_inclusion?: unknown };
    return typeof data.codigo_inclusion === 'string' ? data.codigo_inclusion : '';
  } catch {
    return '';
  }
}

export async function pushCrdRecords(
  records: PatientRecord[],
  children: CrdChildRecord[],
): Promise<SyncRecordsResponse> {
  const codeById = new Map(records.map((record) => [record.id, codeOf(record)]));
  const resolvedCodes = new Map<string, string>();

  const resolveCode = async (recordId: string): Promise<string> => {
    const known = codeById.get(recordId);
    if (known) return known;
    if (resolvedCodes.has(recordId)) return resolvedCodes.get(recordId) ?? '';

    const record = await getPatientRecord(recordId);
    const code = record ? codeOf(record) : '';
    resolvedCodes.set(recordId, code);
    return code;
  };

  const doses: SyncPayloadItem[] = [];
  const visits: SyncPayloadItem[] = [];
  const adverseEvents: SyncPayloadItem[] = [];

  for (const child of children) {
    const codigo = await resolveCode(child.record_id);
    if (child.kind === 'dose') doses.push(toChildPayloadItem(child, codigo));
    else if (child.kind === 'visit') visits.push(toChildPayloadItem(child, codigo));
    else adverseEvents.push(toChildPayloadItem(child, codigo));
  }

  return apiRequest<SyncRecordsResponse>('/api/sync', {
    method: 'POST',
    body: JSON.stringify({
      records: records.map(toPayloadItem),
      doses,
      visits,
      adverseEvents,
    }),
  });
}

function normalizeData(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return JSON.stringify(value);
  return '{}';
}

export async function pullCrdRecords(): Promise<PullResponse> {
  const response = await apiRequest<{
    records?: Array<Record<string, unknown>>;
    children?: Array<Record<string, unknown>>;
    serverTime?: string;
  }>('/api/sync/pull');

  const records: PullRecord[] = (response.records ?? [])
    .filter((row) => typeof row?.id === 'string' && row.id !== '')
    .map((row) => ({
      id: String(row.id),
      data: normalizeData(row.data),
      capturedAt: typeof row.capturedAt === 'string' ? row.capturedAt : undefined,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : undefined,
      schemaVersionId: typeof row.schemaVersionId === 'number' ? row.schemaVersionId : null,
    }));

  const children: PullChild[] = (response.children ?? [])
    .filter(
      (row) =>
        typeof row?.id === 'string' &&
        row.id !== '' &&
        typeof row?.recordId === 'string' &&
        row.recordId !== '' &&
        (row.kind === 'dose' || row.kind === 'visit' || row.kind === 'adverse-event'),
    )
    .map((row) => ({
      id: String(row.id),
      recordId: String(row.recordId),
      kind: row.kind as PullChild['kind'],
      data: normalizeData(row.data),
      capturedAt: typeof row.capturedAt === 'string' ? row.capturedAt : undefined,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : undefined,
    }));

  return {
    records,
    children,
    serverTime: typeof response.serverTime === 'string' ? response.serverTime : undefined,
  };
}
