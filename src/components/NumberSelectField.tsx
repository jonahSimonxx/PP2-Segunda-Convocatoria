import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';

interface Props {
  label: string;
  value: string;
  unit: string;
  min: number;
  max: number;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  step?: number;
  initialValue?: number;
}

const ITEM_HEIGHT = 48;

export default function NumberSelectField({
  label,
  value,
  unit,
  min,
  max,
  onChange,
  error,
  required,
  step = 1,
  initialValue,
}: Props) {
  const [visible, setVisible] = useState(false);

  const options = useMemo(() => {
    const values: number[] = [];
    for (let current = min; current <= max; current += step) {
      values.push(current);
    }
    return values;
  }, [max, min, step]);

  const numericValue = Number(value);
  const selectedIndex = options.indexOf(numericValue);
  const fallbackValue = initialValue ?? options[Math.floor(options.length / 2)] ?? min;
  const fallbackIndex = Math.max(0, options.indexOf(fallbackValue));
  const initialIndex = selectedIndex >= 0 ? selectedIndex : fallbackIndex;

  const selectValue = (nextValue: number) => {
    onChange(String(nextValue));
    setVisible(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label} {required ? <Text style={styles.required}>*</Text> : null}
      </Text>

      <Pressable
        style={[styles.button, error ? styles.buttonError : null]}
        onPress={() => setVisible(true)}
        accessibilityRole="button"
        accessibilityLabel={`Seleccionar ${label}`}
      >
        <Text style={value ? styles.value : styles.placeholder}>
          {value ? `${value} ${unit}` : 'Seleccionar'}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {visible ? (
        <Modal transparent animationType="fade" onRequestClose={() => setVisible(false)}>
          <View style={styles.backdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{label}</Text>
                <Pressable onPress={() => setVisible(false)}>
                  <Text style={styles.closeText}>Cerrar</Text>
                </Pressable>
              </View>

              <FlatList
                data={options}
                style={styles.list}
                keyExtractor={(item) => String(item)}
                initialScrollIndex={initialIndex}
                getItemLayout={(_, index) => ({
                  length: ITEM_HEIGHT,
                  offset: ITEM_HEIGHT * index,
                  index,
                })}
                renderItem={({ item }) => {
                  const selected = numericValue === item;
                  return (
                    <Pressable
                      style={[styles.option, selected ? styles.optionSelected : null]}
                      onPress={() => selectValue(item)}
                    >
                      <Text style={[styles.optionText, selected ? styles.optionTextSelected : null]}>
                        {item} {unit}
                      </Text>
                    </Pressable>
                  );
                }}
              />

              <Pressable
                style={styles.clearButton}
                onPress={() => {
                  onChange('');
                  setVisible(false);
                }}
              >
                <Text style={styles.clearText}>Limpiar selección</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { fontSize: 14, fontWeight: '700', marginBottom: spacing.sm, color: colors.text },
  required: { color: colors.danger },
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  buttonError: { borderColor: colors.danger },
  value: { fontSize: 16, color: colors.text },
  placeholder: { fontSize: 16, color: colors.textMuted },
  chevron: { fontSize: 14, color: colors.textMuted },
  error: { color: colors.danger, marginTop: spacing.xs, fontSize: 12 },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '75%',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  closeText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  list: { maxHeight: 360 },
  option: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  optionSelected: { backgroundColor: colors.primary },
  optionText: { fontSize: 16, color: colors.text },
  optionTextSelected: { color: colors.white, fontWeight: '700' },
  clearButton: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  clearText: { fontSize: 14, fontWeight: '700', color: colors.danger },
});
