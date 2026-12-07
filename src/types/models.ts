export type FieldType = 'string' | 'number' | 'date' | 'select' | 'calculated';

export type SyncStatus = 'pending' | 'synced' | 'error';

export interface ApiFormField {
  name: string;
  type: FieldType;
  label?: string;
  required?: boolean;
  options?: string[];
  format?: string;
  sourceField?: string;
}

export interface FormSchemaVersion {
  id: number;
  source: 'mock' | 'api';
  synced_at: string;
  is_active: number;
  raw_payload: string;
  notes: string | null;
}

export interface FormField {
  id: number;
  schema_version_id: number;
  name: string;
  type: FieldType;
  label: string | null;
  required: number;
  sort_order: number;
  is_active: number;
  validation: string;
  extra: string;
}

export interface PatientRecord {
  id: string;
  schema_version_id: number | null;
  data: string; // JSON object string
  sync_status: SyncStatus;
  sync_error: string | null;
  synced_at: string | null;
  captured_at: string;
  created_at: string;
  updated_at: string;
}

export type PatientData = Record<string, string | number | null>;
