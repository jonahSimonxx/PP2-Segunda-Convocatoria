import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Snackbar, Text } from 'react-native-paper';
import { RootStackParamList } from '../types/navigation';
import { ChildKind, CrdChildRecord, FormField, PatientData, parseFieldMeta } from '../types/models';
import { getActiveFormFields, getActiveSchemaVersionId } from '../db/formFields.repo';
import {
  createPatientRecord,
  getPatientRecord,
  getPatientRecordByCode,
  updatePatientRecord,
} from '../db/patientRecords.repo';
import {
  createCrdChild,
  deleteCrdChild,
  getCrdChild,
  listCrdChildren,
  updateCrdChild,
} from '../db/crdChildren.repo';
import ChildFormDialog from '../components/ChildFormDialog';
import FieldInput from '../components/FieldInput';
import Screen from '../components/ui/Screen';
import Card from '../components/ui/Card';
import AppButton from '../components/ui/AppButton';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/ui/LoadingState';
import { DATE_FIELD_NAMES, getDisplayLabel } from '../utils/fieldLabels';
import { initialValues, validateFieldValues } from '../utils/fieldValidation';
import { normalizeToDDMMYY } from '../utils/dateFormat';

function todayDDMMYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear() % 100).padStart(2, '0');
  return `${dd}-${mm}-${yy}`;
}

function displayValue(key: string, raw: string): string {
  if (DATE_FIELD_NAMES.includes(key)) return normalizeToDDMMYY(raw);
  if (key === 'via_administracion') {
    if (raw === 'SC') return 'Subcutánea';
    if (raw === 'IV') return 'Intravenosa';
  }
  return raw;
}
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Form'>;

const MAIN_SECTIONS = [
  'Identificación',
  'Datos demográficos',
  'Antecedentes y diagnóstico',
  'Datos de identidad (preliminar)',
  'Estado del CRD',
];

const CHILD_CONFIG: Array<{ kind: ChildKind; section: string; singular: string; plural: string; icon: string }> = [
  { kind: 'dose', section: 'Dosis', singular: 'dosis', plural: 'Dosis administradas', icon: 'needle' },
  { kind: 'visit', section: 'Visitas', singular: 'visita', plural: 'Visitas', icon: 'calendar-check' },
  { kind: 'adverse-event', section: 'Evento adverso', singular: 'evento adverso', plural: 'Eventos adversos', icon: 'alert-circle-outline' },
];

interface ChildDialogState {
  kind: ChildKind;
  childId?: string;
}

export default function FormScreen({ navigation, route }: Props) {
  const recordId = route.params?.recordId;
  const isEdit = Boolean(recordId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [children, setChildren] = useState<Record<ChildKind, CrdChildRecord[]>>({
    dose: [],
    visit: [],
    'adverse-event': [],
  });
  const [dialog, setDialog] = useState<ChildDialogState | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Editar CRD' : 'Nuevo CRD' });
  }, [isEdit, navigation]);

  const loadChildren = useCallback(async (id: string) => {
    const [doses, visits, adverseEvents] = await Promise.all([
      listCrdChildren(id, 'dose'),
      listCrdChildren(id, 'visit'),
      listCrdChildren(id, 'adverse-event'),
    ]);
    setChildren({ dose: doses, visit: visits, 'adverse-event': adverseEvents });
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const activeFields = await getActiveFormFields();
        setFields(activeFields);

        let stored: PatientData | undefined;
        if (recordId) {
          const record = await getPatientRecord(recordId);
          if (!record) {
            Alert.alert('No encontrado', 'El CRD no existe.');
            navigation.goBack();
            return;
          }
          stored = JSON.parse(record.data) as PatientData;
          await loadChildren(recordId);
        }

        const mainFields = activeFields.filter((field) =>
          MAIN_SECTIONS.includes(parseFieldMeta(field).section),
        );
        setValues(initialValues(mainFields, stored));
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Error desconocido';
        Alert.alert('Error', msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [recordId, navigation, loadChildren]);

  const handleChange = (name: string, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const mainFieldsFor = (section: string): FormField[] =>
    fields.filter((field) => parseFieldMeta(field).section === section);

  const handleSave = async () => {
    const activeFields = fields.filter((field) => MAIN_SECTIONS.includes(parseFieldMeta(field).section));
    const result = validateFieldValues(activeFields, values);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) {
      setSnackbar('Revisa los campos marcados.');
      return;
    }

    const code = typeof result.data.codigo_inclusion === 'string' ? result.data.codigo_inclusion.trim() : '';
    if (code === '') {
      setSnackbar('El código de inclusión es obligatorio.');
      return;
    }

    try {
      setSaving(true);
      const duplicate = await getPatientRecordByCode(code);
      if (duplicate && duplicate.id !== recordId) {
        setSnackbar('Ya existe un CRD con ese código de inclusión.');
        return;
      }

      // Fecha de firma automática desde la hora local del dispositivo.
      let existingFirmadoEn: string | null = null;
      if (recordId) {
        const existing = await getPatientRecord(recordId);
        if (existing) {
          try {
            const prev = JSON.parse(existing.data) as PatientData;
            existingFirmadoEn = typeof prev.firmado_en === 'string' && prev.firmado_en ? prev.firmado_en : null;
          } catch {
            existingFirmadoEn = null;
          }
        }
      }
      if (result.data.estado_crd === 'Firmado') {
        result.data.firmado_en = existingFirmadoEn ?? todayDDMMYY();
      } else {
        result.data.firmado_en = existingFirmadoEn;
      }

      if (recordId) {
        await updatePatientRecord(recordId, result.data);
        Alert.alert('Guardado', 'CRD actualizado.');
      } else {
        const schemaVersionId = await getActiveSchemaVersionId();
        const id = await createPatientRecord(schemaVersionId, result.data);
        Alert.alert('Guardado', 'CRD creado. Ya puedes agregar dosis, visitas y eventos adversos.');
        navigation.replace('Form', { recordId: id });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(`Error al guardar: ${msg}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChild = async (data: PatientData) => {
    if (!recordId || !dialog) return;
    if (dialog.childId) {
      await updateCrdChild(dialog.childId, data);
      setSnackbar('Registro actualizado.');
    } else {
      await createCrdChild(recordId, dialog.kind, data);
      setSnackbar('Registro agregado.');
    }
    await loadChildren(recordId);
  };

  const handleDeleteChild = (child: CrdChildRecord) => {
    Alert.alert('Eliminar registro', '¿Seguro que deseas eliminar este registro?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteCrdChild(child.id);
          if (recordId) await loadChildren(recordId);
        },
      },
    ]);
  };

  const activeFieldNames = new Set(fields.map((field) => field.name));

  const dialogConfig = CHILD_CONFIG.find((config) => config.kind === dialog?.kind);
  const dialogFields = dialogConfig
    ? fields.filter((field) => parseFieldMeta(field).section === dialogConfig.section)
    : [];
  const dialogInitial = dialog?.childId
    ? children[dialog.kind].find((child) => child.id === dialog.childId)
    : null;
  let dialogInitialData: PatientData | null = null;
  if (dialogInitial) {
    try {
      dialogInitialData = JSON.parse(dialogInitial.data) as PatientData;
    } catch {
      dialogInitialData = null;
    }
  }

  if (loading) return <LoadingState message="Cargando cuaderno..." />;

  if (fields.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="No hay campos activos"
          message="No se pudieron cargar los campos del cuaderno. Reinicia la app para intentarlo de nuevo."
        />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={{ paddingBottom: spacing.xl + 70 }}>
      <View style={styles.intro}>
        <Text variant="headlineSmall" style={styles.title}>{isEdit ? 'Editar CRD' : 'Nuevo CRD'}</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Un cuaderno por paciente. Los campos con * son obligatorios.
        </Text>
      </View>

      {MAIN_SECTIONS.map((section) => {
        const sectionFields = mainFieldsFor(section);
        if (sectionFields.length === 0) return null;
        return (
          <Card key={section}>
            <Text variant="titleMedium" style={styles.sectionTitle}>{section}</Text>
            {sectionFields.map((field) => (
              <FieldInput
                key={field.id}
                field={field}
                value={values[field.name] ?? ''}
                onChange={handleChange}
                error={errors[field.name]}
              />
            ))}
          </Card>
        );
      })}

      <Card>
        <Text variant="titleMedium" style={styles.sectionTitle}>Registros del paciente</Text>
        {!isEdit ? (
          <Text variant="bodyMedium" style={styles.hint}>
            Guarda primero el CRD para poder agregar dosis, visitas y eventos adversos.
          </Text>
        ) : (
          CHILD_CONFIG.map((config) => (
            <View key={config.kind} style={styles.childBlock}>
              <View style={styles.childHeader}>
                <View style={styles.childTitleWrap}>
                  <Text variant="titleSmall" style={styles.childTitle}>{config.plural}</Text>
                  <Text variant="bodySmall" style={styles.childCount}>
                    {children[config.kind].length} registro(s)
                  </Text>
                </View>
                <AppButton
                  label={`Agregar ${config.singular}`}
                  icon="plus"
                  onPress={() => setDialog({ kind: config.kind })}
                  variant="secondary"
                />
              </View>

              {children[config.kind].length === 0 ? (
                <Text variant="bodySmall" style={styles.hint}>Sin registros.</Text>
              ) : (
                children[config.kind].map((child) => {
                  let data: PatientData = {};
                  try {
                    data = JSON.parse(child.data) as PatientData;
                  } catch {
                    data = {};
                  }
                  const rows = Object.entries(data).filter(
                    ([key, value]) => activeFieldNames.has(key) && value !== null && value !== '',
                  );
                  return (
                    <View key={child.id} style={styles.childRow}>
                      <View style={styles.childRowContent}>
                        {rows.map(([key, value]) => (
                          <Text key={key} variant="bodySmall" style={styles.childLine}>
                            <Text style={styles.childLabel}>{getDisplayLabel(key)}: </Text>
                            {displayValue(key, String(value))}
                          </Text>
                        ))}
                      </View>
                      <View style={styles.childRowActions}>
                        <AppButton
                          label="Editar"
                          icon="pencil-outline"
                          onPress={() => setDialog({ kind: config.kind, childId: child.id })}
                          variant="ghost"
                        />
                        <AppButton
                          label="Eliminar"
                          icon="trash-can-outline"
                          onPress={() => handleDeleteChild(child)}
                          variant="danger"
                        />
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ))
        )}
      </Card>

      <AppButton
        label={isEdit ? 'Actualizar CRD' : 'Guardar CRD'}
        onPress={handleSave}
        loading={saving}
        disabled={saving}
        variant="primary"
      />

      <ChildFormDialog
        visible={Boolean(dialog)}
        title={dialogConfig ? `${dialog?.childId ? 'Editar' : 'Nuevo'} ${dialogConfig.singular}` : ''}
        fields={dialogFields}
        initialData={dialogInitialData}
        onDismiss={() => setDialog(null)}
        onSave={handleSaveChild}
      />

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
  sectionTitle: { color: colors.primaryDark, fontWeight: '800', marginBottom: spacing.sm },
  hint: { color: colors.textMuted, marginBottom: spacing.sm },
  childBlock: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  childHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  childTitleWrap: { flex: 1, marginRight: spacing.sm },
  childTitle: { color: colors.text, fontWeight: '800' },
  childCount: { color: colors.textMuted },
  childRow: {
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  childRowContent: { marginBottom: spacing.xs },
  childLine: { color: colors.gray, lineHeight: 18 },
  childLabel: { fontWeight: '700', color: colors.text },
  childRowActions: { flexDirection: 'row', gap: spacing.sm },
});
