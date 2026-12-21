import { getPatientRecord } from '../db/patientRecords.repo';
import { CrdChildRecord, PatientRecord } from '../types/models';
import { apiRequest } from './apiClient';

type SyncedGroup = 'records' | 'doses' | 'visits' | 'adverseEvents';

export interface SyncRecordsResponse {
  synced: Record<SyncedGroup, string[]>;
  failed: Array<{ kind: SyncedGroup; id: string; error: string }>;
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
