import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { FormField, PatientData } from '../types/models';
import { getActiveFormFields, getActiveSchemaVersionId } from '../db/formFields.repo';
import { createPatientRecord, getPatientRecord, updatePatientRecord } from '../db/patientRecords.repo';
import DynamicField from '../components/DynamicField';
import Screen from '../components/ui/Screen';
import Card from '../components/ui/Card';
import AppButton from '../components/ui/AppButton';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/ui/LoadingState';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Form'>;

export default function FormScreen({ navigation, route }: Props) {
  const recordId = route.params?.recordId;
  const isEdit = Boolean(recordId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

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
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = (): PatientData | null => {
    const nextErrors: Record<string, string> = {};
    const data: PatientData = {};

    for (const field of fields) {
      const raw = (values[field.name] ?? '').trim();
      if (field.required && raw === '') {
        nextErrors[field.name] = 'Este campo es obligatorio.';
        continue;
      }
      if (raw === '') {
        data[field.name] = null;
        continue;
      }
      if (field.type === 'number') {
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
    if (Object.keys(nextErrors).length > 0) return null;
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
      Alert.alert('Error al guardar', msg);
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
          message="Sincroniza el esquema desde el inicio antes de crear una captura."
        />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={{ paddingBottom: spacing.xl + 70 }}>
      <View style={styles.intro}>
        <Text style={styles.title}>{isEdit ? 'Editar captura' : 'Nueva captura'}</Text>
        <Text style={styles.subtitle}>Complete la información solicitada por el formulario sincronizado.</Text>
      </View>

      <Card>
        {fields.map((field) => (
          <DynamicField
            key={field.id}
            field={field}
            value={values[field.name] ?? ''}
            onChange={handleChange}
            error={errors[field.name]}
          />
        ))}

        <AppButton
          label={isEdit ? 'Actualizar captura' : 'Guardar captura'}
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          variant="primary"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: spacing.lg },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.gray, marginTop: 4 },
});
