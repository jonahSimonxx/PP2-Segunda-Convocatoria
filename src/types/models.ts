export type FieldType = 'string' | 'number' | 'date' | 'select';

export type InputRule = 'letters' | 'number' | 'decimal' | 'digits' | 'alphanumeric' | 'free';

export type SyncStatus = 'pending' | 'synced' | 'error';

export type ChildKind = 'dose' | 'visit' | 'adverse-event';

export interface ApiFormField {
  name: string;
  type: FieldType;
  label?: string;
  required?: boolean;
  options?: string[];
  format?: string;
  section: string;
  min?: number;
  max?: number;
  input?: InputRule;
  minLength?: number;
  maxLength?: number;
  noFutureDate?: boolean;
}

export interface StudySite {
  code: string;
  name: string;
}

export interface ActiveStudy {
  code: string;
  name: string;
  sites: StudySite[];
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

/** Un CRD por paciente. Los datos son los campos del cuaderno principal. */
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

/** Dosis, visitas o eventos adversos: varios por CRD. */
export interface CrdChildRecord {
  id: string;
  record_id: string;
  kind: ChildKind;
  data: string; // JSON object string
  sync_status: SyncStatus;
  sync_error: string | null;
  synced_at: string | null;
  captured_at: string;
  created_at: string;
  updated_at: string;
}

export type PatientData = Record<string, string | number | null>;

export function parseFieldMeta(field: FormField): {
  options: string[];
  section: string;
  min?: number;
  max?: number;
  input?: InputRule;
  minLength?: number;
  maxLength?: number;
  noFutureDate?: boolean;
} {
  let extra: Record<string, unknown> = {};
  let validation: Record<string, unknown> = {};
  try {
    extra = JSON.parse(field.extra || '{}') as Record<string, unknown>;
  } catch {
    extra = {};
  }
  try {
    validation = JSON.parse(field.validation || '{}') as Record<string, unknown>;
  } catch {
    validation = {};
  }

  return {
    options: Array.isArray(extra.options) ? extra.options.filter((value): value is string => typeof value === 'string') : [],
    section: typeof extra.section === 'string' ? extra.section : 'Identificación',
    min: typeof validation.min === 'number' ? validation.min : undefined,
    max: typeof validation.max === 'number' ? validation.max : undefined,
    input: typeof validation.input === 'string' ? (validation.input as InputRule) : undefined,
    minLength: typeof validation.minLength === 'number' ? validation.minLength : undefined,
    maxLength: typeof validation.maxLength === 'number' ? validation.maxLength : undefined,
    noFutureDate: Boolean(validation.noFutureDate),
  };
}
