import { ApiFormField } from '../types/models';

// Mock local del esquema del CRD. La app usa la API cuando está disponible.
export async function fetchFormSchemaMock(): Promise<ApiFormField[]> {
  return [
    { name: 'codigo_inclusion', type: 'string', label: 'Código de inclusión', required: true, section: 'Identificación' },
    { name: 'iniciales', type: 'string', label: 'Iniciales del paciente', required: true, section: 'Identificación' },
    { name: 'sitio', type: 'select', label: 'Institución / sitio clínico', required: true, options: ['HSA', 'INACV', 'HFP', 'IPK', 'CARDIO', 'MEDTROP'], section: 'Identificación' },
    { name: 'fecha_inclusion', type: 'date', label: 'Fecha de inclusión (DD-MM-AA)', format: 'DD-MM-AA', required: true, section: 'Identificación' },
    { name: 'edad', type: 'number', label: 'Edad (años)', required: true, section: 'Datos demográficos', min: 0, max: 120 },
    { name: 'sexo', type: 'select', label: 'Sexo', required: true, options: ['M', 'F'], section: 'Datos demográficos' },
    { name: 'color_piel', type: 'select', label: 'Color de la piel', required: true, options: ['Mestiza', 'Blanca', 'Negra'], section: 'Datos demográficos' },
    { name: 'peso_kg', type: 'number', label: 'Peso (kg)', section: 'Datos demográficos', min: 20, max: 300 },
    { name: 'estatura_cm', type: 'number', label: 'Estatura (cm)', section: 'Datos demográficos', min: 80, max: 250 },
    { name: 'app', type: 'string', label: 'Antecedentes patológicos personales', section: 'Antecedentes y diagnóstico' },
    { name: 'diagnostico', type: 'string', label: 'Diagnóstico', required: true, section: 'Antecedentes y diagnóstico' },
    { name: 'tratamiento_concomitante', type: 'string', label: 'Tratamiento concomitante', section: 'Antecedentes y diagnóstico' },
    { name: 'consentimiento_firmado', type: 'select', label: 'Consentimiento informado firmado', options: ['Sí', 'No'], section: 'Antecedentes y diagnóstico' },
    { name: 'nombre', type: 'string', label: 'Nombre y apellidos', section: 'Datos de identidad (preliminar)' },
    { name: 'documento', type: 'string', label: 'Carnet de identidad', section: 'Datos de identidad (preliminar)' },
    { name: 'telefono', type: 'string', label: 'Teléfono', section: 'Datos de identidad (preliminar)' },
    { name: 'direccion', type: 'string', label: 'Dirección', section: 'Datos de identidad (preliminar)' },
    { name: 'estado_crd', type: 'select', label: 'Estado del CRD', options: ['Borrador', 'Firmado', 'Anulado'], section: 'Estado del CRD' },
    { name: 'firmado_por', type: 'string', label: 'Firmado por', section: 'Estado del CRD' },
  ];
}
