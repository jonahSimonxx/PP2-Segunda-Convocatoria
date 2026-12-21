import { PatientData } from '../types/models';
import { apiRequest } from './apiClient';

export interface PatientPayload {
  id: string;
  data: PatientData;
  capturedAt: string;
  createdAt: string;
  schemaVersionId?: number | null;
}

export interface ChildPayload {
  id: string;
  codigo: string;
  data: PatientData;
  capturedAt: string;
  createdAt: string;
}

export async function createPatient(payload: PatientPayload): Promise<void> {
  await apiRequest('/api/patients', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updatePatient(code: string, payload: PatientPayload): Promise<void> {
  await apiRequest(`/api/patients/${encodeURIComponent(code)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function addDose(code: string, payload: ChildPayload): Promise<void> {
  await apiRequest(`/api/patients/${encodeURIComponent(code)}/doses`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addVisit(code: string, payload: ChildPayload): Promise<void> {
  await apiRequest(`/api/patients/${encodeURIComponent(code)}/visits`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addAdverseEvent(payload: ChildPayload): Promise<void> {
  await apiRequest('/api/adverse-events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
