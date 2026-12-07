import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  maximumDate?: Date;
  placeholder?: string;
}

const pad = (value: number) => String(value).padStart(2, '0');

export function formatDateDDMMYY(date: Date): string {
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${String(date.getFullYear()).slice(-2)}`;
}

export function parseDateDDMMYY(value: string): Date | null {
  const match = /^(\d{2})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = 2000 + Number(match[3]);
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

export default function DateField({
  label,
  value,
  onChange,
  error,
  required,
  maximumDate,
  placeholder = 'Seleccionar fecha',
}: Props) {
  const [showPicker, setShowPicker] = useState(false);

  const initialDate = parseDateDDMMYY(value) ?? new Date();
  const [draftDate, setDraftDate] = useState<Date>(initialDate);

  useEffect(() => {
    const parsed = parseDateDDMMYY(value);
    if (parsed) setDraftDate(parsed);
  }, [value]);

  const handleChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowPicker(false);
    if (event.type === 'dismissed' || !selectedDate) return;
    setDraftDate(selectedDate);
    onChange(formatDateDDMMYY(selectedDate));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label} {required ? <Text style={styles.required}>*</Text> : null}
      </Text>
      <Pressable
        style={[styles.button, error ? styles.buttonError : null]}
        onPress={() => setShowPicker(true)}
      >
        <Text style={value ? styles.value : styles.placeholder}>
          {value || placeholder}
        </Text>
      </Pressable>
      {showPicker ? (
        <DateTimePicker
          value={draftDate}
          mode="date"
          display="default"
          maximumDate={maximumDate}
          onChange={handleChange}
        />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { fontSize: 14, fontWeight: '700', marginBottom: spacing.sm, color: colors.text },
  required: { color: colors.danger },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  buttonError: { borderColor: colors.danger },
  value: { fontSize: 16, color: colors.text },
  placeholder: { fontSize: 16, color: colors.textMuted },
  error: { color: colors.danger, marginTop: spacing.xs, fontSize: 12 },
});
