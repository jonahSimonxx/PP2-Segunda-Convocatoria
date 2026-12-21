import { ActiveStudy } from '../types/models';
import { apiRequest } from './apiClient';

export async function fetchActiveStudy(): Promise<ActiveStudy> {
  return apiRequest<ActiveStudy>('/api/studies/active');
}
