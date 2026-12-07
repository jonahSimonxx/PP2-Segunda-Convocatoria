import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

interface Props {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  placeholder?: string;
}

export default function SelectField({
  label,
  value,
  options,
  onChange,
  error,
  required,
  placeholder = 'Seleccionar',
}: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label} {required ? <Text style={styles.required}>*</Text> : null}
      </Text>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <Pressable
              key={option}
              style={[
                styles.option,
                selected && styles.optionSelected,
                error && !selected ? styles.optionError : null,
              ]}
              onPress={() => onChange(option)}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { fontSize: 14, fontWeight: '700', marginBottom: spacing.sm, color: colors.text },
  required: { color: colors.danger },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionError: { borderColor: colors.danger },
  optionText: { fontSize: 15, color: colors.text },
  optionTextSelected: { color: colors.white, fontWeight: '700' },
  error: { color: colors.danger, marginTop: spacing.xs, fontSize: 12 },
});
