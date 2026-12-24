import React from 'react';
import { KeyboardTypeOptions, StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { FormField, parseFieldMeta } from '../types/models';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { filterInputByRule, inputRuleHint } from '../utils/fieldValidation';

interface Props {
  field: FormField;
  value: string;
  onChange: (name: string, value: string) => void;
  error?: string;
  label?: string;
}

function keyboardFor(field: FormField): KeyboardTypeOptions {
  const { input } = parseFieldMeta(field);
  if (field.type === 'number') return input === 'decimal' ? 'decimal-pad' : 'numeric';
  if (input === 'number' || input === 'digits') return 'numeric';
  if (input === 'decimal') return 'decimal-pad';
  return 'default';
}

function capitalizeFor(field: FormField): 'none' | 'words' | 'characters' {
  const { input } = parseFieldMeta(field);
  if (input === 'letters') {
    return field.name === 'iniciales' ? 'characters' : 'words';
  }
  if (field.name === 'codigo_inclusion' || field.name === 'numero_lote') {
    return 'characters';
  }
  return 'none';
}

export default function DynamicField({ field, value, onChange, error, label: labelProp }: Props) {
  const label = labelProp || field.label || field.name;
  const labelText = field.required ? `${label} *` : label;
  const meta = parseFieldMeta(field);
  const hint = inputRuleHint(meta.input);

  return (
    <View style={styles.container}>
      <TextInput
        mode="outlined"
        label={labelText}
        value={value}
        onChangeText={(text) =>
          onChange(field.name, filterInputByRule(meta.input, text, meta.maxLength))
        }
        keyboardType={keyboardFor(field)}
        autoCapitalize={capitalizeFor(field)}
        maxLength={meta.maxLength}
        placeholder={`Ingrese ${label.toLowerCase()}`}
        error={Boolean(error)}
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        style={styles.input}
      />
      {error ? (
        <HelperText type="error" visible>{error}</HelperText>
      ) : hint ? (
        <HelperText type="info" visible style={styles.hint}>{hint}</HelperText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.xs },
  input: { backgroundColor: colors.surface },
  hint: { marginTop: 0, marginBottom: spacing.xs },
});
