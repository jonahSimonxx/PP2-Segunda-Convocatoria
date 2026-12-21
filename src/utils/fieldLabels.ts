const LABELS: Record<string, string> = {
  codigo_inclusion: 'Código de inclusión',
  iniciales: 'Iniciales',
  sitio: 'Institución / sitio',
  fecha_inclusion: 'Fecha de inclusión',
  edad: 'Edad',
  sexo: 'Sexo',
  color_piel: 'Color de la piel',
  peso_kg: 'Peso (kg)',
  estatura_cm: 'Estatura (cm)',
  app: 'Antecedentes patológicos personales',
  diagnostico: 'Diagnóstico',
  tratamiento_concomitante: 'Tratamiento concomitante',
  consentimiento_firmado: 'Consentimiento informado',
  nombre: 'Nombre y apellidos',
  documento: 'Carnet de identidad',
  telefono: 'Teléfono',
  direccion: 'Dirección',
  estado_crd: 'Estado del CRD',
  firmado_por: 'Firmado por',
  firmado_en: 'Fecha de firma',
  numero_tratamiento: 'Nº de tratamiento',
  numero_toma: 'Nº de toma',
  dosis_diaria: 'Dosis diaria',
  numero_dosis: 'Nº de dosis',
  dosis_recibida_mg: 'Dosis recibida (mg)',
  numero_lote: 'Nº de lote',
  via_administracion: 'Vía de administración',
  fecha_administracion: 'Fecha de administración',
  numero_visita: 'Nº de visita',
  tipo_visita: 'Tipo de visita',
  fecha_visita: 'Fecha de la visita',
  observaciones_visita: 'Observaciones',
  fecha_evento: 'Fecha del evento',
  tipo_ea: 'Tipo de evento adverso',
  organo_sistema: 'Órgano / sistema afectado',
  duracion_ea: 'Duración',
  intensidad_ea: 'Intensidad',
  gravedad_ea: 'Gravedad',
  suspension_tratamiento: 'Suspensión del tratamiento',
  desenlace_ea: 'Desenlace',
  causa_ea: 'Causa / imputabilidad',
};

export const DATE_FIELD_NAMES = [
  'fecha_inclusion',
  'firmado_en',
  'fecha_administracion',
  'fecha_visita',
  'fecha_evento',
];

export function getDisplayLabel(name: string): string {
  if (LABELS[name]) return LABELS[name];
  return name
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
