export type FieldType = 'string' | 'number' | 'date' | 'select';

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
  code: 'CIM-Liorad/FV/2025-01',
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
  { name: 'codigo_inclusion', type: 'string', label: 'Código de inclusión', required: true, section: 'Identificación' },
  { name: 'iniciales', type: 'string', label: 'Iniciales del paciente', required: true, section: 'Identificación' },
  {
    name: 'sitio',
    type: 'select',
    label: 'Institución / sitio clínico',
    required: true,
    options: ACTIVE_STUDY.sites.map((site) => site.code),
    section: 'Identificación',
  },
  { name: 'fecha_inclusion', type: 'date', label: 'Fecha de inclusión (DD-MM-AA)', format: 'DD-MM-AA', required: true, section: 'Identificación' },

  // Datos demográficos
  { name: 'edad', type: 'number', label: 'Edad (años)', required: true, section: 'Datos demográficos', min: 0, max: 120 },
  { name: 'sexo', type: 'select', label: 'Sexo', required: true, options: ['M', 'F'], section: 'Datos demográficos' },
  { name: 'color_piel', type: 'select', label: 'Color de la piel', required: true, options: ['Mestiza', 'Blanca', 'Negra'], section: 'Datos demográficos' },
  { name: 'peso_kg', type: 'number', label: 'Peso (kg)', section: 'Datos demográficos', min: 20, max: 300 },
  { name: 'estatura_cm', type: 'number', label: 'Estatura (cm)', section: 'Datos demográficos', min: 80, max: 250 },

  // Antecedentes y diagnóstico
  { name: 'app', type: 'string', label: 'Antecedentes patológicos personales', section: 'Antecedentes y diagnóstico' },
  { name: 'diagnostico', type: 'string', label: 'Diagnóstico', required: true, section: 'Antecedentes y diagnóstico' },
  { name: 'tratamiento_concomitante', type: 'string', label: 'Tratamiento concomitante', section: 'Antecedentes y diagnóstico' },
  { name: 'consentimiento_firmado', type: 'select', label: 'Consentimiento informado firmado', options: ['Sí', 'No'], section: 'Antecedentes y diagnóstico' },

  // Identidad (versión preliminar: se muestra todo; se revisará con roles)
  { name: 'nombre', type: 'string', label: 'Nombre y apellidos', section: 'Datos de identidad (preliminar)' },
  { name: 'documento', type: 'string', label: 'Carnet de identidad', section: 'Datos de identidad (preliminar)' },
  { name: 'telefono', type: 'string', label: 'Teléfono', section: 'Datos de identidad (preliminar)' },
  { name: 'direccion', type: 'string', label: 'Dirección', section: 'Datos de identidad (preliminar)' },

  // Estado del CRD
  { name: 'estado_crd', type: 'select', label: 'Estado del CRD', options: ['Borrador', 'Firmado', 'Anulado'], section: 'Estado del CRD' },
  { name: 'firmado_por', type: 'string', label: 'Firmado por', section: 'Estado del CRD' },

  // Dosis (formulario anidado, repetible)
  { name: 'numero_tratamiento', type: 'number', label: 'Número de tratamiento', required: true, section: DOSE_SECTION, min: 1, max: 999 },
  { name: 'numero_toma', type: 'number', label: 'Número de toma', section: DOSE_SECTION, min: 1, max: 999 },
  { name: 'dosis_diaria', type: 'string', label: 'Dosis diaria', section: DOSE_SECTION },
  { name: 'numero_dosis', type: 'number', label: 'Número de dosis', section: DOSE_SECTION, min: 1, max: 999 },
  { name: 'dosis_recibida_mg', type: 'number', label: 'Dosis recibida (mg)', section: DOSE_SECTION, min: 0, max: 1000 },
  { name: 'numero_lote', type: 'string', label: 'Número de lote', section: DOSE_SECTION },
  { name: 'via_administracion', type: 'select', label: 'Vía de administración', options: ['Subcutánea', 'Intravenosa'], section: DOSE_SECTION },
  { name: 'fecha_administracion', type: 'date', label: 'Fecha de administración (DD-MM-AA)', format: 'DD-MM-AA', required: true, section: DOSE_SECTION },

  // Visitas (formulario anidado, repetible)
  { name: 'numero_visita', type: 'number', label: 'Número de visita', required: true, section: VISIT_SECTION, min: 1, max: 999 },
  { name: 'tipo_visita', type: 'select', label: 'Tipo de visita', required: true, options: ['Chequeo', 'Nueva dosis'], section: VISIT_SECTION },
  { name: 'fecha_visita', type: 'date', label: 'Fecha de la visita (DD-MM-AA)', format: 'DD-MM-AA', required: true, section: VISIT_SECTION },
  { name: 'observaciones_visita', type: 'string', label: 'Observaciones de la visita', section: VISIT_SECTION },

  // Evento adverso (formulario aparte, repetible)
  { name: 'fecha_evento', type: 'date', label: 'Fecha del evento (DD-MM-AA)', format: 'DD-MM-AA', section: ADVERSE_EVENT_SECTION },
  { name: 'tipo_ea', type: 'string', label: 'Tipo de evento adverso', required: true, section: ADVERSE_EVENT_SECTION },
  { name: 'organo_sistema', type: 'string', label: 'Órgano / sistema de órganos afectado', section: ADVERSE_EVENT_SECTION },
  { name: 'duracion_ea', type: 'string', label: 'Duración del evento', section: ADVERSE_EVENT_SECTION },
  { name: 'intensidad_ea', type: 'string', label: 'Intensidad', section: ADVERSE_EVENT_SECTION },
  { name: 'gravedad_ea', type: 'string', label: 'Gravedad', section: ADVERSE_EVENT_SECTION },
  { name: 'suspension_tratamiento', type: 'select', label: 'Suspensión del tratamiento', options: ['Sí', 'No'], section: ADVERSE_EVENT_SECTION },
  { name: 'desenlace_ea', type: 'string', label: 'Desenlace', section: ADVERSE_EVENT_SECTION },
  { name: 'causa_ea', type: 'string', label: 'Causa / imputabilidad', section: ADVERSE_EVENT_SECTION },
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

  return field;
}
