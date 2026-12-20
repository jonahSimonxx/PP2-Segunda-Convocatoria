import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Button, HelperText, Modal, Portal, Text, TextInput } from 'react-native-paper';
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

  const labelText = required ? `${label} *` : label;

  return (
    <View style={styles.container}>
      <Pressable onPress={() => setVisible(true)}>
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={labelText}
            value={value ? `${value} ${unit}` : ''}
            placeholder="Seleccionar"
            editable={false}
            error={Boolean(error)}
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            style={styles.input}
            right={<TextInput.Icon icon="chevron-down" onPress={() => setVisible(true)} />}
          />
        </View>
      </Pressable>
      <HelperText type="error" visible={Boolean(error)}>
        {error}
      </HelperText>

      <Portal>
        <Modal
          visible={visible}
          onDismiss={() => setVisible(false)}
          contentContainerStyle={styles.modalCard}
        >
          <View style={styles.modalHeader}>
            <Text variant="titleMedium" style={styles.modalTitle}>{label}</Text>
            <Button mode="text" onPress={() => setVisible(false)} compact>
              Cerrar
            </Button>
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

          <Button
            mode="text"
            textColor={colors.danger}
            onPress={() => {
              onChange('');
              setVisible(false);
            }}
          >
            Limpiar selección
          </Button>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.sm },
  input: { backgroundColor: colors.surface },
  modalCard: {
    margin: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.md,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalTitle: { color: colors.text, fontWeight: '800' },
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
});
