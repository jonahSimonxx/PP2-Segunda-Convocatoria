export const DATE_FORMAT_LABEL = 'DD-MM-AA';

const pad = (value: number) => String(value).padStart(2, '0');

export function formatDateDDMMYY(date: Date): string {
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${String(date.getFullYear()).slice(-2)}`;
}

export function parseDateDDMMYY(value: string): Date | null {
  const match = /^(\d{2})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const twoDigitYear = Number(match[3]);
  const currentTwoDigitYear = new Date().getFullYear() % 100;

  // Un año mayor al actual se interpreta como siglo XX (ej: 85 -> 1985).
  const year = twoDigitYear > currentTwoDigitYear
    ? 1900 + twoDigitYear
    : 2000 + twoDigitYear;

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function formatIsoToDDMMYY(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  return match ? `${match[3]}-${match[2]}-${match[1].slice(-2)}` : value;
}

export function normalizeToDDMMYY(value: string): string {
  const trimmed = value.trim();
  if (/^\d{2}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return formatIsoToDDMMYY(trimmed);
}
