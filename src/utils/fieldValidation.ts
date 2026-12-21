import { FormField, PatientData, parseFieldMeta } from '../types/models';
import { parseDateDDMMYY } from './dateFormat';

export interface ValidationResult {
  data: PatientData;
  errors: Record<string, string>;
}

export function validateFieldValues(
  fields: FormField[],
  values: Record<string, string>,
): ValidationResult {
  const errors: Record<string, string> = {};
  const data: PatientData = {};

  for (const field of fields) {
    const raw = (values[field.name] ?? '').trim();

    if (field.required && raw === '') {
      errors[field.name] = 'Este campo es obligatorio.';
      continue;
    }
    if (raw === '') {
      data[field.name] = null;
      continue;
    }

    if (field.type === 'date') {
      if (!parseDateDDMMYY(raw)) {
        errors[field.name] = 'Seleccione una fecha válida.';
        continue;
      }
      data[field.name] = raw;
      continue;
    }

    if (field.type === 'select') {
      const { options } = parseFieldMeta(field);
      if (options.length > 0 && !options.includes(raw)) {
        errors[field.name] = 'Seleccione una opción válida.';
        continue;
      }
      data[field.name] = raw;
      continue;
    }

    if (field.type === 'number') {
      const number = Number(raw);
      if (Number.isNaN(number)) {
        errors[field.name] = 'Debe ser un número válido.';
        continue;
      }
      const { min, max } = parseFieldMeta(field);
      if (typeof min === 'number' && number < min) {
        errors[field.name] = `El valor mínimo es ${min}.`;
        continue;
      }
      if (typeof max === 'number' && number > max) {
        errors[field.name] = `El valor máximo es ${max}.`;
        continue;
      }
      data[field.name] = number;
      continue;
    }

    data[field.name] = raw;
  }

  return { data, errors };
}

function normalizeLegacyValue(name: string, value: string): string {
  if (name === 'via_administracion') {
    if (value === 'SC') return 'Subcutánea';
    if (value === 'IV') return 'Intravenosa';
  }
  return value;
}

export function initialValues(fields: FormField[], stored?: PatientData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of fields) {
    const value = stored?.[field.name];
    const raw = value === null || value === undefined ? '' : String(value);
    values[field.name] = normalizeLegacyValue(field.name, raw);
  }
  return values;
}
