import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { FormField } from '../types/models';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

interface Props {
  field: FormField;
  value: string;
  onChange: (name: string, value: string) => void;
  error?: string;
}

export default function DynamicField({ field, value, onChange, error }: Props) {
  const label = field.label || field.name;
  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label} {field.required ? <Text style={styles.required}>*</Text> : null}
        <Text style={styles.type}> ({field.type})</Text>
      </Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : null]}
        value={value}
        onChangeText={(text) => onChange(field.name, text)}
        keyboardType={field.type === 'number' ? 'numeric' : 'default'}
        placeholder={`Ingrese ${label.toLowerCase()}`}
        placeholderTextColor={colors.textMuted}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { fontSize: 14, fontWeight: '700', marginBottom: spacing.sm, color: colors.text },
  required: { color: colors.danger },
  type: { fontWeight: '400', color: colors.textMuted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 16,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, marginTop: spacing.xs, fontSize: 12 },
});
