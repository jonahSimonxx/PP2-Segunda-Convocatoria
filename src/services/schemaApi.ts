import { ApiFormField } from '../types/models';
import { apiRequest } from './apiClient';

export async function fetchFormSchema(): Promise<ApiFormField[]> {
  return apiRequest<ApiFormField[]>('/api/form-schema/active');
}
