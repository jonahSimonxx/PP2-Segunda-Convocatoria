import { CrdChildRecord, PatientRecord } from '../types/models';

// Mock de sincronización de CRDs. Sin fallos simulados por ahora.
export async function pushCrdRecordsMock(
  records: PatientRecord[],
  children: CrdChildRecord[],
): Promise<{
  synced: { records: string[]; doses: string[]; visits: string[]; adverseEvents: string[] };
  failed: Array<{ kind: 'records' | 'doses' | 'visits' | 'adverseEvents'; id: string; error: string }>;
}> {
  return {
    synced: {
      records: records.map((record) => record.id),
      doses: children.filter((child) => child.kind === 'dose').map((child) => child.id),
      visits: children.filter((child) => child.kind === 'visit').map((child) => child.id),
      adverseEvents: children.filter((child) => child.kind === 'adverse-event').map((child) => child.id),
    },
    failed: [],
  };
}
