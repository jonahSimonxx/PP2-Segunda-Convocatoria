import { PatientRecord } from '../types/models';
import { apiRequest } from './apiClient';

export interface SyncRecordsResponse {
  syncedIds: string[];
  failed?: Array<{ id: string; error: string }>;
}

export async function pushPatientRecords(records: PatientRecord[]): Promise<SyncRecordsResponse> {
  return apiRequest<SyncRecordsResponse>('/api/patient-records/sync', {
    method: 'POST',
    body: JSON.stringify({ records }),
  });
}
