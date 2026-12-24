export type FieldType = 'string' | 'number' | 'date' | 'select';

/** Tipo de entrada permitido para los campos escritos a mano. */
export type InputRule =
  | 'letters'
  | 'number'
  | 'decimal'
  | 'digits'
  | 'alphanumeric'
  | 'free';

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

export const ACTIVE_STUDY: ActiveStudy = {
  code: '',
  name: 'Uso de Enoxaparina sódica 6000 UI (60 mg/0,6 mL) en el tratamiento o profilaxis de la enfermedad tromboembólica',
  sites: [
    { code: 'HSA', name: 'Hospital Salvador Allende / Covadonga' },
    { code: 'INACV', name: 'Instituto Nacional de Angiología y Cirugía Vascular' },
    { code: 'HFP', name: 'Hospital Frank País' },
    { code: 'IPK', name: 'Instituto Pedro Kourí' },
    { code: 'CARDIO', name: 'Instituto de Cardiología' },
    { code: 'MEDTROP', name: 'Instituto de Medicina Tropical' },
  ],
};

/** Secciones del cuaderno principal. Las tres últimas son formularios anidados. */
export const FORM_SECTIONS = [
  'Identificación',
  'Datos demográficos',
  'Antecedentes y diagnóstico',
  'Datos de identidad (preliminar)',
  'Estado del CRD',
] as const;

export const DOSE_SECTION = 'Dosis';
export const VISIT_SECTION = 'Visitas';
export const ADVERSE_EVENT_SECTION = 'Evento adverso';

export const FORM_SCHEMA: ApiFormField[] = [
  // Identificación
  { name: 'codigo_inclusion', type: 'string', label: 'Código de inclusión', required: true, input: 'alphanumeric', minLength: 2, maxLength: 24, section: 'Identificación' },
  { name: 'iniciales', type: 'string', label: 'Iniciales del paciente', required: true, input: 'letters', minLength: 2, maxLength: 3, section: 'Identificación' },
  {
    name: 'sitio',
    type: 'select',
    label: 'Institución / sitio clínico',
    required: true,
    options: ACTIVE_STUDY.sites.map((site) => site.code),
    section: 'Identificación',
  },
  { name: 'fecha_inclusion', type: 'date', label: 'Fecha de inclusión (DD-MM-AA)', format: 'DD-MM-AA', required: true, noFutureDate: true, section: 'Identificación' },

  // Datos demográficos
  { name: 'edad', type: 'number', label: 'Edad (años)', required: true, input: 'number', section: 'Datos demográficos', min: 0, max: 120 },
  { name: 'sexo', type: 'select', label: 'Sexo', required: true, options: ['M', 'F'], section: 'Datos demográficos' },
  { name: 'color_piel', type: 'select', label: 'Color de la piel', required: true, options: ['Mestiza', 'Blanca', 'Negra'], section: 'Datos demográficos' },
  { name: 'peso_kg', type: 'number', label: 'Peso (kg)', input: 'decimal', section: 'Datos demográficos', min: 20, max: 300 },
  { name: 'estatura_cm', type: 'number', label: 'Estatura (cm)', input: 'number', section: 'Datos demográficos', min: 80, max: 250 },

  // Antecedentes y diagnóstico
  { name: 'app', type: 'string', label: 'Antecedentes patológicos personales', input: 'alphanumeric', maxLength: 300, section: 'Antecedentes y diagnóstico' },
  { name: 'diagnostico', type: 'string', label: 'Diagnóstico', required: true, input: 'alphanumeric', maxLength: 200, section: 'Antecedentes y diagnóstico' },
  { name: 'tratamiento_concomitante', type: 'string', label: 'Tratamiento concomitante', input: 'alphanumeric', maxLength: 300, section: 'Antecedentes y diagnóstico' },
  { name: 'consentimiento_firmado', type: 'select', label: 'Consentimiento informado firmado', options: ['Sí', 'No'], section: 'Antecedentes y diagnóstico' },

  // Identidad (versión preliminar: se muestra todo; se revisará con roles)
  { name: 'nombre', type: 'string', label: 'Nombre y apellidos', input: 'letters', maxLength: 100, section: 'Datos de identidad (preliminar)' },
  { name: 'documento', type: 'string', label: 'Carnet de identidad', input: 'digits', minLength: 6, maxLength: 15, section: 'Datos de identidad (preliminar)' },
  { name: 'telefono', type: 'string', label: 'Teléfono', input: 'digits', minLength: 8, maxLength: 15, section: 'Datos de identidad (preliminar)' },
  { name: 'direccion', type: 'string', label: 'Dirección', input: 'alphanumeric', maxLength: 200, section: 'Datos de identidad (preliminar)' },

  // Estado del CRD
  { name: 'estado_crd', type: 'select', label: 'Estado del CRD', options: ['Borrador', 'Firmado', 'Anulado'], section: 'Estado del CRD' },
  { name: 'firmado_por', type: 'string', label: 'Firmado por', input: 'letters', maxLength: 100, section: 'Estado del CRD' },

  // Dosis (formulario anidado, repetible)
  { name: 'numero_tratamiento', type: 'number', label: 'Número de tratamiento', required: true, input: 'number', section: DOSE_SECTION, min: 1, max: 999 },
  { name: 'numero_dosis', type: 'number', label: 'Número de dosis', input: 'number', section: DOSE_SECTION, min: 1, max: 999 },
  { name: 'dosis_recibida_mg', type: 'number', label: 'Dosis recibida (mg)', input: 'decimal', section: DOSE_SECTION, min: 0, max: 1000 },
  { name: 'numero_lote', type: 'string', label: 'Número de lote', input: 'alphanumeric', maxLength: 40, section: DOSE_SECTION },
  { name: 'via_administracion', type: 'select', label: 'Vía de administración', options: ['Subcutánea', 'Intravenosa'], section: DOSE_SECTION },
  { name: 'fecha_administracion', type: 'date', label: 'Fecha de administración (DD-MM-AA)', format: 'DD-MM-AA', required: true, noFutureDate: true, section: DOSE_SECTION },

  // Visitas (formulario anidado, repetible)
  { name: 'numero_visita', type: 'number', label: 'Número de visita', required: true, input: 'number', section: VISIT_SECTION, min: 1, max: 999 },
  { name: 'tipo_visita', type: 'select', label: 'Tipo de visita', required: true, options: ['Chequeo', 'Nueva dosis'], section: VISIT_SECTION },
  { name: 'fecha_visita', type: 'date', label: 'Fecha de la visita (DD-MM-AA)', format: 'DD-MM-AA', required: true, noFutureDate: true, section: VISIT_SECTION },
  { name: 'observaciones_visita', type: 'string', label: 'Observaciones de la visita', input: 'free', maxLength: 500, section: VISIT_SECTION },

  // Evento adverso (formulario aparte, repetible)
  { name: 'fecha_evento', type: 'date', label: 'Fecha del evento (DD-MM-AA)', format: 'DD-MM-AA', noFutureDate: true, section: ADVERSE_EVENT_SECTION },
  { name: 'tipo_ea', type: 'string', label: 'Tipo de evento adverso', required: true, input: 'alphanumeric', maxLength: 200, section: ADVERSE_EVENT_SECTION },
  { name: 'organo_sistema', type: 'string', label: 'Órgano / sistema de órganos afectado', input: 'letters', maxLength: 120, section: ADVERSE_EVENT_SECTION },
  { name: 'duracion_ea', type: 'string', label: 'Duración del evento', input: 'alphanumeric', maxLength: 60, section: ADVERSE_EVENT_SECTION },
  { name: 'intensidad_ea', type: 'string', label: 'Intensidad', input: 'letters', maxLength: 40, section: ADVERSE_EVENT_SECTION },
  { name: 'gravedad_ea', type: 'string', label: 'Gravedad', input: 'letters', maxLength: 40, section: ADVERSE_EVENT_SECTION },
  { name: 'suspension_tratamiento', type: 'select', label: 'Suspensión del tratamiento', options: ['Sí', 'No'], section: ADVERSE_EVENT_SECTION },
  { name: 'desenlace_ea', type: 'string', label: 'Desenlace', input: 'letters', maxLength: 60, section: ADVERSE_EVENT_SECTION },
  { name: 'causa_ea', type: 'string', label: 'Causa / imputabilidad', input: 'alphanumeric', maxLength: 300, section: ADVERSE_EVENT_SECTION },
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
  const options = Array.isArray(extra.options)
    ? extra.options.filter((value): value is string => typeof value === 'string')
    : [];

  const field: ApiFormField = {
    name: String(row.name ?? ''),
    type: String(row.type ?? 'string') as FieldType,
    section: typeof extra.section === 'string' ? extra.section : 'Identificación',
  };

  if (typeof row.label === 'string' && row.label.length > 0) field.label = row.label;
  if (Boolean(row.required)) field.required = true;
  if (options.length > 0) field.options = options;
  if (typeof validation.format === 'string') field.format = validation.format;
  if (typeof validation.min === 'number') field.min = validation.min;
  if (typeof validation.max === 'number') field.max = validation.max;
  if (typeof validation.input === 'string') field.input = validation.input as InputRule;
  if (typeof validation.minLength === 'number') field.minLength = validation.minLength;
  if (typeof validation.maxLength === 'number') field.maxLength = validation.maxLength;
  if (Boolean(validation.noFutureDate)) field.noFutureDate = true;

  return field;
}
