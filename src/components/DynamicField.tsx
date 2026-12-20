import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { FormField } from '../types/models';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

interface Props {
  field: FormField;
  value: string;
  onChange: (name: string, value: string) => void;
  error?: string;
  label?: string;
}

export default function DynamicField({ field, value, onChange, error, label: labelProp }: Props) {
  const label = labelProp || field.label || field.name;
  const labelText = field.required ? `${label} *` : label;

  return (
    <View style={styles.container}>
      <TextInput
        mode="outlined"
        label={labelText}
        value={value}
        onChangeText={(text) => onChange(field.name, text)}
        keyboardType={field.type === 'number' ? 'numeric' : 'default'}
        placeholder={`Ingrese ${label.toLowerCase()}`}
        error={Boolean(error)}
        outlineColor={colors.border}
        activeOutlineColor={colors.primary}
        style={styles.input}
      />
      <HelperText type="error" visible={Boolean(error)}>
        {error}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.sm },
  input: { backgroundColor: colors.surface },
});
