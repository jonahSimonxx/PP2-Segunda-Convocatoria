import React from 'react';
import { FormField, parseFieldMeta } from '../types/models';
import { getDisplayLabel } from '../utils/fieldLabels';
import DateField from './DateField';
import DynamicField from './DynamicField';
import NumberSelectField from './NumberSelectField';
import SelectField from './SelectField';

interface Props {
  field: FormField;
  value: string;
  onChange: (name: string, value: string) => void;
  error?: string;
}

export default function FieldInput({ field, value, onChange, error }: Props) {
  const meta = parseFieldMeta(field);
  const label = field.label ?? getDisplayLabel(field.name);

  if (field.type === 'date') {
    return (
      <DateField
        label={label}
        value={value}
        onChange={(nextValue) => onChange(field.name, nextValue)}
        error={error}
        required={Boolean(field.required)}
        maximumDate={new Date()}
      />
    );
  }

  if (field.type === 'select') {
    return (
      <SelectField
        label={label}
        value={value}
        options={meta.options}
        onChange={(nextValue) => onChange(field.name, nextValue)}
        error={error}
        required={Boolean(field.required)}
      />
    );
  }

  if (field.name === 'estatura_cm') {
    return (
      <NumberSelectField
        label={label}
        value={value}
        unit="cm"
        min={80}
        max={250}
        initialValue={170}
        onChange={(nextValue) => onChange(field.name, nextValue)}
        error={error}
        required={Boolean(field.required)}
      />
    );
  }

  if (field.name === 'peso_kg') {
    return (
      <NumberSelectField
        label={label}
        value={value}
        unit="kg"
        min={20}
        max={300}
        initialValue={70}
        onChange={(nextValue) => onChange(field.name, nextValue)}
        error={error}
        required={Boolean(field.required)}
      />
    );
  }

  return (
    <DynamicField
      field={field}
      label={label}
      value={value}
      onChange={onChange}
      error={error}
    />
  );
}
