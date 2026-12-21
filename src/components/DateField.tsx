import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Button, HelperText, Modal, Portal, Text, TextInput } from 'react-native-paper';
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

const ITEM_HEIGHT = 44;

function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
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
  const [visible, setVisible] = useState(false);
  const today = useMemo(() => new Date(), []);
  const maxDate = maximumDate ?? new Date(today.getFullYear() + 10, 11, 31);
  const minYear = 1900;
  const maxYear = maxDate.getFullYear();

  const parsed = parseDateDDMMYY(value);
  const [day, setDay] = useState<number>(parsed?.getDate() ?? 1);
  const [month, setMonth] = useState<number>((parsed?.getMonth() ?? 0) + 1);
  const [year, setYear] = useState<number>(parsed?.getFullYear() ?? Math.min(2000, maxYear));

  useEffect(() => {
    const next = parseDateDDMMYY(value);
    if (next) {
      setDay(next.getDate());
      setMonth(next.getMonth() + 1);
      setYear(next.getFullYear());
    }
  }, [value]);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) list.push(y);
    return list;
  }, [maxYear]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);
  const days = useMemo(() => {
    const maxDay = daysInMonth(month, year);
    return Array.from({ length: maxDay }, (_, i) => i + 1);
  }, [month, year]);

  useEffect(() => {
    setDay((d) => clamp(d, 1, daysInMonth(month, year)));
  }, [month, year]);

  const open = () => {
    const current = parseDateDDMMYY(value);
    if (current) {
      setDay(current.getDate());
      setMonth(current.getMonth() + 1);
      setYear(current.getFullYear());
    } else {
      // sensible default: birth-like fields end up around 1990, else today
      const defaultYear = maxYear <= today.getFullYear() ? Math.min(1990, maxYear) : today.getFullYear();
      setDay(1);
      setMonth(1);
      setYear(defaultYear);
    }
    setVisible(true);
  };

  const confirm = () => {
    const safeDay = clamp(day, 1, daysInMonth(month, year));
    const selected = new Date(year, month - 1, safeDay);
    if (selected > maxDate) return;
    if (selected < new Date(minYear, 0, 1)) return;
    onChange(formatDateDDMMYY(selected));
    setVisible(false);
  };

  const selectedDate = new Date(year, month - 1, clamp(day, 1, daysInMonth(month, year)));
  const isFutureBlocked = selectedDate > maxDate;

  const labelText = required ? `${label} *` : label;

  return (
    <View style={styles.container}>
      <Pressable onPress={open}>
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={labelText}
            value={value}
            placeholder={placeholder}
            editable={false}
            error={Boolean(error)}
            outlineColor={colors.border}
            activeOutlineColor={colors.primary}
            style={styles.input}
            right={<TextInput.Icon icon="calendar" onPress={open} />}
          />
        </View>
      </Pressable>
      <HelperText type="error" visible={Boolean(error)}>
        {error}
      </HelperText>

      <Portal>
        <Modal visible={visible} onDismiss={() => setVisible(false)} contentContainerStyle={styles.modal}>
          <Text variant="titleMedium" style={styles.title}>{label}</Text>
          <Text variant="bodySmall" style={styles.subtitle}>Selecciona el día, mes y año</Text>

          <View style={styles.columns}>
            <Column
              title="Día"
              data={days}
              selected={day}
              onSelect={setDay}
              format={(v) => String(v).padStart(2, '0')}
            />
            <Column
              title="Mes"
              data={months}
              selected={month}
              onSelect={setMonth}
              format={(v) => String(v).padStart(2, '0')}
            />
            <Column
              title="Año"
              data={years}
              selected={year}
              onSelect={setYear}
              format={(v) => String(v)}
              flex={1.2}
            />
          </View>

          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>Fecha seleccionada</Text>
            <Text style={styles.previewValue}>
              {String(clamp(day, 1, daysInMonth(month, year))).padStart(2, '0')}-{String(month).padStart(2, '0')}-{String(year).slice(-2)}
            </Text>
          </View>

          {isFutureBlocked ? (
            <HelperText type="error" visible>
              La fecha no puede ser mayor que la permitida.
            </HelperText>
          ) : null}

          <View style={styles.actions}>
            <Button mode="text" onPress={() => setVisible(false)}>Cancelar</Button>
            <Button mode="contained" onPress={confirm} disabled={isFutureBlocked}>
              Confirmar
            </Button>
          </View>
        </Modal>
      </Portal>
    </View>
  );
}

function Column({
  title,
  data,
  selected,
  onSelect,
  format,
  flex = 1,
}: {
  title: string;
  data: number[];
  selected: number;
  onSelect: (value: number) => void;
  format: (value: number) => string;
  flex?: number;
}) {
  const selectedIndex = Math.max(0, data.indexOf(selected));

  return (
    <View style={[styles.column, { flex }]}>
      <Text style={styles.columnTitle}>{title}</Text>
      <FlatList
        data={data}
        keyExtractor={(item) => String(item)}
        style={styles.list}
        initialScrollIndex={selectedIndex}
        getItemLayout={(_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const isSelected = item === selected;
          return (
            <Pressable
              onPress={() => onSelect(item)}
              style={[styles.item, isSelected && styles.itemSelected]}
            >
              <Text style={[styles.itemText, isSelected && styles.itemTextSelected]}>
                {format(item)}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.sm },
  input: { backgroundColor: colors.surface },
  modal: {
    margin: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    padding: spacing.lg,
  },
  title: { color: colors.text, fontWeight: '800' },
  subtitle: { color: colors.textMuted, marginTop: 2, marginBottom: spacing.md },
  columns: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  column: {
    flex: 1,
  },
  columnTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
    textAlign: 'center',
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
  },
  list: {
    height: ITEM_HEIGHT * 5,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  item: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemSelected: {
    backgroundColor: colors.primary,
  },
  itemText: {
    fontSize: 16,
    color: colors.text,
  },
  itemTextSelected: {
    color: colors.white,
    fontWeight: '800',
  },
  previewRow: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: '#EAF6FA',
    borderWidth: 1,
    borderColor: '#CFE6EE',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewLabel: { color: colors.primaryDark, fontWeight: '600' },
  previewValue: { color: colors.primaryDark, fontWeight: '800', fontSize: 16 },
  actions: {
    marginTop: spacing.md,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
});
