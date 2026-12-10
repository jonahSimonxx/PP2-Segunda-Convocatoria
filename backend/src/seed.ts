import 'dotenv/config';
import { prisma } from './prisma';

type ApiFormField = {
  name: string;
  type: string;
  label?: string;
  required?: boolean;
  options?: string[];
  format?: string;
  sourceField?: string;
};

const FORM_SCHEMA: ApiFormField[] = [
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

async function main() {
  const rawPayload = JSON.stringify(FORM_SCHEMA);

  const existing = await prisma.formSchemaVersion.findFirst({
    where: { isActive: true, rawPayload },
    select: { id: true },
  });

  if (existing) {
    console.log(`Active schema already seeded (version ${existing.id}).`);
    return;
  }

  const version = await prisma.$transaction(async (tx) => {
    await tx.formSchemaVersion.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    return tx.formSchemaVersion.create({
      data: {
        source: 'api',
        isActive: true,
        rawPayload,
        notes: 'Seed inicial del formulario PP2',
        fields: {
          create: FORM_SCHEMA.map((field, index) => ({
            name: field.name,
            type: field.type,
            label: field.label ?? field.name,
            required: field.required ?? false,
            sortOrder: index + 1,
            isActive: true,
            validation: JSON.stringify(field.format ? { format: field.format } : {}),
            extra: JSON.stringify({
              ...(field.options ? { options: field.options } : {}),
              ...(field.sourceField ? { sourceField: field.sourceField } : {}),
            }),
          })),
        },
      },
      select: { id: true },
    });
  });

  console.log(`Seeded form schema version ${version.id} with ${FORM_SCHEMA.length} fields.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
