import { ApiFormField } from '../types/models';

// Mock de la API del tutor. Reemplazar por fetch real cuando la API esté disponible.
export async function fetchFormSchemaMock(): Promise<ApiFormField[]> {
  return [
    { name: 'nombre_completo', type: 'string', label: 'Nombre completo', required: true },
    { name: 'carnet_identidad', type: 'string', label: 'Carnet de identidad', required: true },
    { name: 'fecha_nacimiento', type: 'date', label: 'Fecha de Nacimiento (DD-MM-AA)', format: 'DD-MM-AA' },
    { name: 'edad', type: 'calculated', label: 'Edad', sourceField: 'fecha_nacimiento' },
    { name: 'sexo', type: 'select', label: 'Sexo', options: ['M', 'F'] },
    { name: 'telefono', type: 'string', label: 'Teléfono' },
    { name: 'direccion', type: 'string', label: 'Dirección' },
    { name: 'estatura_cm', type: 'number', label: 'Estatura (cm)' },
    { name: 'peso_kg', type: 'number', label: 'Peso (kg)' },
    { name: 'grupo_sanguineo', type: 'select', label: 'Grupo sanguíneo', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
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
}
