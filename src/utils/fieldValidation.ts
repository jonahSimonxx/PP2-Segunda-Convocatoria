import { FormField, InputRule, PatientData, parseFieldMeta } from '../types/models';
import { parseDateDDMMYY } from './dateFormat';

export interface ValidationResult {
  data: PatientData;
  errors: Record<string, string>;
}

const LETTERS_PATTERN = /^[A-Za-zÀ-ÿ]+(?:[ A-Za-zÀ-ÿ'.-]*[A-Za-zÀ-ÿ])?$/;
const DIGITS_PATTERN = /^\d+$/;
const DECIMAL_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const ALPHANUMERIC_PATTERN = /^[A-Za-z0-9À-ÿ\s.,/\-()#]+$/;

/** Filtra el texto mientras se escribe según la regla del campo. */
export function filterInputByRule(
  rule: InputRule | undefined,
  text: string,
  maxLength?: number,
): string {
  let next = text;

  switch (rule) {
    case 'letters':
      next = text.replace(/[^A-Za-zÀ-ÿ\s'.-]/g, '');
      break;
    case 'number':
    case 'digits':
      next = text.replace(/\D/g, '');
      break;
    case 'decimal': {
      const cleaned = text.replace(/[^0-9.,]/g, '').replace(/,/g, '.');
      const firstDot = cleaned.indexOf('.');
      next =
        firstDot === -1
          ? cleaned
          : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
      break;
    }
    case 'alphanumeric':
      next = text.replace(/[^A-Za-z0-9À-ÿ\s.,/\-()#]/g, '');
      break;
    default:
      break;
  }

  if (typeof maxLength === 'number' && maxLength > 0) {
    next = next.slice(0, maxLength);
  }
  return next;
}

export function inputRuleHint(rule: InputRule | undefined): string | null {
  switch (rule) {
    case 'letters':
      return 'Solo letras';
    case 'number':
      return 'Solo números enteros';
    case 'digits':
      return 'Solo dígitos';
    case 'decimal':
      return 'Solo números (admite decimales)';
    case 'alphanumeric':
      return 'Letras y números';
    default:
      return null;
  }
}

function validateInputRule(
  rule: InputRule,
  raw: string,
): string | null {
  switch (rule) {
    case 'letters':
      return LETTERS_PATTERN.test(raw) ? null : 'Solo se permiten letras.';
    case 'number':
      return DIGITS_PATTERN.test(raw) ? null : 'Solo se permiten números enteros.';
    case 'digits':
      return DIGITS_PATTERN.test(raw) ? null : 'Solo se permiten dígitos.';
    case 'decimal':
      return DECIMAL_PATTERN.test(raw.replace(',', '.'))
        ? null
        : 'Solo se permiten números (hasta dos decimales).';
    case 'alphanumeric':
      return ALPHANUMERIC_PATTERN.test(raw)
        ? null
        : 'Solo se permiten letras, números y signos básicos.';
    default:
      return null;
  }
}

export function validateFieldValues(
  fields: FormField[],
  values: Record<string, string>,
): ValidationResult {
  const errors: Record<string, string> = {};
  const data: PatientData = {};

  for (const field of fields) {
    const raw = (values[field.name] ?? '').trim();
    const meta = parseFieldMeta(field);

    if (field.required && raw === '') {
      errors[field.name] = 'Este campo es obligatorio.';
      continue;
    }
    if (raw === '') {
      data[field.name] = null;
      continue;
    }

    if (meta.input) {
      const ruleError = validateInputRule(meta.input, raw);
      if (ruleError) {
        errors[field.name] = ruleError;
        continue;
      }
      if (typeof meta.minLength === 'number' && raw.length < meta.minLength) {
        errors[field.name] = `Debe tener al menos ${meta.minLength} caracteres.`;
        continue;
      }
      if (typeof meta.maxLength === 'number' && raw.length > meta.maxLength) {
        errors[field.name] = `No puede superar ${meta.maxLength} caracteres.`;
        continue;
      }
    }

    if (field.type === 'date') {
      const parsed = parseDateDDMMYY(raw);
      if (!parsed) {
        errors[field.name] = 'Seleccione una fecha válida.';
        continue;
      }
      if (meta.noFutureDate) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (parsed.getTime() > today.getTime()) {
          errors[field.name] = 'La fecha no puede ser futura.';
          continue;
        }
      }
      data[field.name] = raw;
      continue;
    }

    if (field.type === 'select') {
      const { options } = meta;
      if (options.length > 0 && !options.includes(raw)) {
        errors[field.name] = 'Seleccione una opción válida.';
        continue;
      }
      data[field.name] = raw;
      continue;
    }

    if (field.type === 'number') {
      const number = Number(raw.replace(',', '.'));
      if (!Number.isFinite(number)) {
        errors[field.name] = 'Debe ser un número válido.';
        continue;
      }
      if ((meta.input === 'number' || meta.input === 'digits') && !Number.isInteger(number)) {
        errors[field.name] = 'Debe ser un número entero.';
        continue;
      }
      if (typeof meta.min === 'number' && number < meta.min) {
        errors[field.name] = `El valor mínimo es ${meta.min}.`;
        continue;
      }
      if (typeof meta.max === 'number' && number > meta.max) {
        errors[field.name] = `El valor máximo es ${meta.max}.`;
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
