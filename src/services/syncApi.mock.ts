import { PatientRecord } from '../types/models';

// Mock de sincronización de capturas. Sin fallos simulados por ahora.
export async function pushPatientRecordsMock(
  records: PatientRecord[],
): Promise<{ syncedIds: string[] }> {
  return {
    syncedIds: records.map((r) => r.id),
  };
}
