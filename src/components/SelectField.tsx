import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, HelperText, Text } from 'react-native-paper';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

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
}: Props) {
  return (
    <View style={styles.container}>
      <Text variant="labelLarge" style={styles.label}>
        {label} {required ? <Text style={styles.required}>*</Text> : null}
      </Text>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <Chip
              key={option}
              selected={selected}
              showSelectedCheck={false}
              mode={selected ? 'flat' : 'outlined'}
              onPress={() => onChange(option)}
              style={[
                styles.option,
                selected ? styles.optionSelected : styles.optionUnselected,
                error && !selected ? styles.optionError : null,
              ]}
              textStyle={selected ? styles.optionTextSelected : styles.optionText}
              selectedColor={colors.white}
            >
              {option}
            </Chip>
          );
        })}
      </View>
      <HelperText type="error" visible={Boolean(error)}>
        {error}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.sm },
  label: { marginBottom: spacing.sm, color: colors.text, fontWeight: '700' },
  required: { color: colors.danger },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: { marginBottom: spacing.xs },
  optionSelected: { backgroundColor: colors.primary },
  optionUnselected: { backgroundColor: colors.surface, borderColor: colors.border },
  optionError: { borderColor: colors.danger },
  optionText: { color: colors.text },
  optionTextSelected: { color: colors.white, fontWeight: '700' },
});
