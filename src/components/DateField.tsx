import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { DATE_FORMAT_LABEL, formatDateDDMMYY, parseDateDDMMYY } from '../utils/dateFormat';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  maximumDate?: Date;
  placeholder?: string;
}

export default function DateField({
  label,
  value,
  onChange,
  error,
  required,
  maximumDate,
  placeholder = DATE_FORMAT_LABEL,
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
        accessibilityRole="button"
        accessibilityLabel={`Seleccionar ${label}, formato ${DATE_FORMAT_LABEL}`}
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
