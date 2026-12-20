import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HelperText, Snackbar, Text, TextInput } from 'react-native-paper';
import { RootStackParamList } from '../types/navigation';
import { FieldType, FormField, PatientData } from '../types/models';
import { getActiveFormFields, getActiveSchemaVersionId } from '../db/formFields.repo';
import { createPatientRecord, getPatientRecord, updatePatientRecord } from '../db/patientRecords.repo';
import DynamicField from '../components/DynamicField';
import DateField from '../components/DateField';
import { parseDateDDMMYY } from '../utils/dateFormat';
import { getDisplayLabel } from '../utils/fieldLabels';
import SelectField from '../components/SelectField';
import NumberSelectField from '../components/NumberSelectField';
import Screen from '../components/ui/Screen';
import Card from '../components/ui/Card';
import AppButton from '../components/ui/AppButton';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/ui/LoadingState';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Form'>;

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const SEX_TYPES = ['M', 'F'];

const FIELD_TYPE_OVERRIDES: Record<string, FieldType> = {
  fecha_nacimiento: 'date',
  fecha_consulta: 'date',
  edad: 'calculated',
  sexo: 'select',
  grupo_sanguineo: 'select',
  estatura_cm: 'number',
  peso_kg: 'number',
};

function getEffectiveType(field: FormField): FieldType {
  return FIELD_TYPE_OVERRIDES[field.name] ?? field.type;
}

function getFieldOptions(field: FormField): string[] {
  if (field.name === 'grupo_sanguineo') return BLOOD_TYPES;
  if (field.name === 'sexo') return SEX_TYPES;
  try {
    const extra = JSON.parse(field.extra || '{}') as { options?: string[] };
    return Array.isArray(extra.options) ? extra.options : [];
  } catch {
    return [];
  }
}

function getSourceField(field: FormField): string | null {
  try {
    const extra = JSON.parse(field.extra || '{}') as { sourceField?: string };
    return extra.sourceField ?? (field.name === 'edad' ? 'fecha_nacimiento' : null);
  } catch {
    return field.name === 'edad' ? 'fecha_nacimiento' : null;
  }
}

function calculateAge(birthDateValue: string): number | null {
  const birthDate = parseDateDDMMYY(birthDateValue);
  if (!birthDate) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;

  return age >= 0 && age <= 120 ? age : null;
}

export default function FormScreen({ navigation, route }: Props) {
  const recordId = route.params?.recordId;
  const isEdit = Boolean(recordId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Editar captura' : 'Nueva captura' });
  }, [isEdit, navigation]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const activeFields = await getActiveFormFields();
        setFields(activeFields);

        const initial: Record<string, string> = {};
        for (const f of activeFields) initial[f.name] = '';

        if (recordId) {
          const record = await getPatientRecord(recordId);
          if (!record) {
            Alert.alert('No encontrado', 'La captura no existe.');
            navigation.goBack();
            return;
          }
          const data = JSON.parse(record.data) as PatientData;
          for (const f of activeFields) {
            const v = data[f.name];
            initial[f.name] = v === null || v === undefined ? '' : String(v);
          }
        }

        for (const field of activeFields) {
          const sourceField = getSourceField(field);
          if (getEffectiveType(field) === 'calculated' && sourceField) {
            const age = calculateAge(initial[sourceField] ?? '');
            initial[field.name] = age === null ? '' : String(age);
          }
        }

        setValues(initial);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Error desconocido';
        Alert.alert('Error', msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [recordId, navigation]);

  const handleChange = (name: string, value: string) => {
    setValues((prev) => {
      const next = { ...prev, [name]: value };
      for (const field of fields) {
        const sourceField = getSourceField(field);
        if (getEffectiveType(field) === 'calculated' && sourceField === name) {
          const age = calculateAge(value);
          next[field.name] = age === null ? '' : String(age);
        }
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = (): PatientData | null => {
    const nextErrors: Record<string, string> = {};
    const data: PatientData = {};

    for (const field of fields) {
      const raw = (values[field.name] ?? '').trim();
      const type = getEffectiveType(field);
      if (field.required && raw === '') {
        nextErrors[field.name] = 'Este campo es obligatorio.';
        continue;
      }
      if (raw === '') {
        data[field.name] = null;
        continue;
      }
      if (type === 'date') {
        if (!parseDateDDMMYY(raw)) {
          nextErrors[field.name] = 'Seleccione una fecha válida.';
          continue;
        }
        data[field.name] = raw;
      } else if (type === 'select') {
        const options = getFieldOptions(field);
        if (options.length > 0 && !options.includes(raw)) {
          nextErrors[field.name] = 'Seleccione una opción válida.';
          continue;
        }
        data[field.name] = raw;
      } else if (type === 'calculated') {
        const age = calculateAge(values[getSourceField(field) ?? ''] ?? '');
        if (age === null) {
          nextErrors[field.name] = 'Complete la fecha de nacimiento.';
          continue;
        }
        data[field.name] = age;
      } else if (type === 'number') {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          nextErrors[field.name] = 'Debe ser un número válido.';
          continue;
        }
        data[field.name] = num;
      } else {
        data[field.name] = raw;
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSnackbar('Revisá los campos marcados.');
      return null;
    }
    return data;
  };

  const handleSave = async () => {
    const data = validate();
    if (!data) return;
    try {
      setSaving(true);
      if (recordId) {
        await updatePatientRecord(recordId, data);
        Alert.alert('Guardado', 'Captura actualizada.');
      } else {
        const schemaVersionId = await getActiveSchemaVersionId();
        await createPatientRecord(schemaVersionId, data);
        Alert.alert('Guardado', 'Captura creada.');
      }
      navigation.goBack();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(`Error al guardar: ${msg}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Cargando formulario..." />;

  if (fields.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="No hay campos activos"
          message="No se pudieron cargar los campos del formulario. Reinicia la app para intentarlo de nuevo."
        />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={{ paddingBottom: spacing.xl + 70 }}>
      <View style={styles.intro}>
        <Text variant="headlineSmall" style={styles.title}>{isEdit ? 'Editar captura' : 'Nueva captura'}</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Complete la información solicitada. Los campos con * son obligatorios.
        </Text>
      </View>

      <Card>
        {fields.map((field) => {
          const type = getEffectiveType(field);
          const label = getDisplayLabel(field.name);
          const value = values[field.name] ?? '';
          const error = errors[field.name];
          const maxDate = field.name === 'fecha_nacimiento' ? new Date() : undefined;

          if (type === 'date') {
            return (
              <DateField
                key={field.id}
                label={label}
                value={value}
                onChange={(nextValue) => handleChange(field.name, nextValue)}
                error={error}
                required={Boolean(field.required)}
                maximumDate={maxDate}
              />
            );
          }

          if (type === 'select') {
            return (
              <SelectField
                key={field.id}
                label={label}
                value={value}
                options={getFieldOptions(field)}
                onChange={(nextValue) => handleChange(field.name, nextValue)}
                error={error}
                required={Boolean(field.required)}
              />
            );
          }

          if (field.name === 'estatura_cm') {
            return (
              <NumberSelectField
                key={field.id}
                label={label}
                value={value}
                unit="cm"
                min={80}
                max={250}
                initialValue={170}
                onChange={(nextValue) => handleChange(field.name, nextValue)}
                error={error}
                required={Boolean(field.required)}
              />
            );
          }

          if (field.name === 'peso_kg') {
            return (
              <NumberSelectField
                key={field.id}
                label={label}
                value={value}
                unit="kg"
                min={20}
                max={300}
                initialValue={70}
                onChange={(nextValue) => handleChange(field.name, nextValue)}
                error={error}
                required={Boolean(field.required)}
              />
            );
          }

          if (type === 'calculated') {
            return (
              <View key={field.id} style={styles.calculatedContainer}>
                <TextInput
                  mode="outlined"
                  label={label}
                  value={value}
                  editable={false}
                  placeholder="Se calcula automáticamente"
                  outlineColor={colors.borderSoft}
                  activeOutlineColor={colors.primary}
                  style={styles.calculatedInput}
                />
                <HelperText type="info" visible>
                  Se calcula automáticamente a partir de la fecha de nacimiento.
                </HelperText>
              </View>
            );
          }

          return (
            <DynamicField
              key={field.id}
              field={field}
              label={label}
              value={value}
              onChange={handleChange}
              error={error}
            />
          );
        })}

        <AppButton
          label={isEdit ? 'Actualizar captura' : 'Guardar captura'}
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          variant="primary"
        />
      </Card>

      <Snackbar visible={Boolean(snackbar)} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar ?? ''}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    marginBottom: spacing.lg,
    backgroundColor: '#EAF6FA',
    borderRadius: 18,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#CFE6EE',
  },
  title: { color: colors.primaryDark, fontWeight: '800' },
  subtitle: { color: colors.gray, marginTop: 6, lineHeight: 20 },
  calculatedContainer: { marginBottom: spacing.sm },
  calculatedInput: { backgroundColor: colors.background },
});
