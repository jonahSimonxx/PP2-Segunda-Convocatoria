export type FieldType = 'string' | 'number' | 'date' | 'select' | 'calculated';

export interface ApiFormField {
  name: string;
  type: FieldType;
  label?: string;
  required?: boolean;
  options?: string[];
  format?: string;
  sourceField?: string;
}

export const FORM_SCHEMA: ApiFormField[] = [
  { name: 'nombre_completo', type: 'string', label: 'Nombre completo', required: true },
  { name: 'carnet_identidad', type: 'string', label: 'Carnet de identidad', required: true },
  { name: 'fecha_nacimiento', type: 'date', label: 'Fecha de Nacimiento (DD-MM-AA)', format: 'DD-MM-AA' },
  { name: 'edad', type: 'calculated', label: 'Edad', sourceField: 'fecha_nacimiento' },
  { name: 'sexo', type: 'select', label: 'Sexo', options: ['M', 'F'] },
  { name: 'telefono', type: 'string', label: 'Teléfono' },
  { name: 'direccion', type: 'string', label: 'Dirección' },
  { name: 'estatura_cm', type: 'number', label: 'Estatura (cm)' },
  { name: 'peso_kg', type: 'number', label: 'Peso (kg)' },
  {
    name: 'grupo_sanguineo',
    type: 'select',
    label: 'Grupo sanguíneo',
    options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  },
  { name: 'medico_familia', type: 'string', label: 'Médico de la familia' },
  { name: 'consultorio', type: 'string', label: 'Consultorio / CMF' },
  { name: 'enfermedades', type: 'string', label: 'Enfermedades crónicas' },
  { name: 'tratamiento_activo', type: 'string', label: 'Tratamiento activo' },
  { name: 'alergias', type: 'string', label: 'Alergias' },
  { name: 'antecedentes', type: 'string', label: 'Antecedentes patológicos' },
  { name: 'motivo_consulta', type: 'string', label: 'Motivo de consulta' },
  { name: 'observaciones', type: 'string', label: 'Observaciones' },
  { name: 'fecha_consulta', type: 'date', label: 'Fecha de Consulta (DD-MM-AA)', format: 'DD-MM-AA' },
];

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
    return {};
  }

  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
}

export function toApiFormField(row: Record<string, unknown>): ApiFormField {
  const validation = asObject(row.validation);
  const extra = asObject(row.extra);

  const field: ApiFormField = {
    name: String(row.name ?? ''),
    type: (String(row.type ?? 'string') as FieldType),
  };

  if (typeof row.label === 'string' && row.label.length > 0) field.label = row.label;
  if (Boolean(row.required)) field.required = true;

  const options = Array.isArray(extra.options)
    ? extra.options.filter((value): value is string => typeof value === 'string')
    : [];
  if (options.length > 0) field.options = options;

  if (typeof validation.format === 'string') field.format = validation.format;
  if (typeof extra.sourceField === 'string') field.sourceField = extra.sourceField;

  return field;
}
