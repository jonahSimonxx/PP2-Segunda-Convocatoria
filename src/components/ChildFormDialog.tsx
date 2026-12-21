import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { FormField, PatientData } from '../types/models';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import FieldInput from './FieldInput';
import { initialValues, validateFieldValues } from '../utils/fieldValidation';

interface Props {
  visible: boolean;
  title: string;
  fields: FormField[];
  initialData?: PatientData | null;
  onDismiss: () => void;
  onSave: (data: PatientData) => Promise<void> | void;
}

export default function ChildFormDialog({
  visible,
  title,
  fields,
  initialData,
  onDismiss,
  onSave,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setValues(initialValues(fields, initialData ?? undefined));
      setErrors({});
    }
  }, [visible, fields, initialData]);

  const handleChange = (name: string, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSave = async () => {
    const result = validateFieldValues(fields, values);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;

    try {
      setSaving(true);
      await onSave(result.data);
      onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView>
            {fields.map((field) => (
              <FieldInput
                key={field.id}
                field={field}
                value={values[field.name] ?? ''}
                onChange={handleChange}
                error={errors[field.name]}
              />
            ))}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={saving}>Cancelar</Button>
          <Button onPress={handleSave} loading={saving} disabled={saving} textColor={colors.primary}>
            Guardar
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { maxHeight: '85%', borderRadius: 4 },
  scrollArea: { paddingHorizontal: spacing.lg },
});
