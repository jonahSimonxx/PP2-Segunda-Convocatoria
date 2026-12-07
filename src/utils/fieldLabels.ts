const LABELS: Record<string, string> = {
  nombre_completo: 'Nombre Completo',
  carnet_identidad: 'Carnet de Identidad',
  fecha_nacimiento: 'Fecha de Nacimiento',
  edad: 'Edad',
  sexo: 'Sexo',
  telefono: 'Teléfono',
  direccion: 'Dirección',
  estatura_cm: 'Estatura (cm)',
  peso_kg: 'Peso (kg)',
  grupo_sanguineo: 'Grupo Sanguíneo',
  medico_familia: 'Médico de la Familia',
  consultorio: 'Consultorio',
  enfermedades: 'Enfermedades',
  tratamiento_activo: 'Tratamiento Activo',
  alergias: 'Alergias',
  antecedentes: 'Antecedentes',
  motivo_consulta: 'Motivo de Consulta',
  observaciones: 'Observaciones',
  fecha_consulta: 'Fecha de Consulta',
};

export const DATE_FIELD_NAMES = ['fecha_nacimiento', 'fecha_consulta'];

export function getDisplayLabel(name: string): string {
  if (LABELS[name]) return LABELS[name];
  return name
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
