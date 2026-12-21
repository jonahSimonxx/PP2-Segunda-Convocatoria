import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Dialog, Portal, Snackbar, Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { RootStackParamList } from '../types/navigation';
import { ChildKind, PatientData, PatientRecord } from '../types/models';
import { deletePatientRecord, listPatientRecords } from '../db/patientRecords.repo';
import { listCrdChildren } from '../db/crdChildren.repo';
import { formatIsoToDDMMYY, normalizeToDDMMYY } from '../utils/dateFormat';
import { DATE_FIELD_NAMES, getDisplayLabel } from '../utils/fieldLabels';
import Screen from '../components/ui/Screen';
import Card from '../components/ui/Card';
import StatusBadge from '../components/ui/StatusBadge';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/ui/LoadingState';
import AppButton from '../components/ui/AppButton';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Records'>;

function displayValue(key: string, raw: string): string {
  if (DATE_FIELD_NAMES.includes(key)) return normalizeToDDMMYY(raw);
  if (key === 'via_administracion') {
    if (raw === 'SC') return 'Subcutánea';
    if (raw === 'IV') return 'Intravenosa';
  }
  return raw;
}

const SUMMARY_KEYS = [
  'codigo_inclusion',
  'iniciales',
  'sitio',
  'fecha_inclusion',
  'edad',
  'sexo',
  'color_piel',
  'peso_kg',
  'estatura_cm',
  'app',
  'diagnostico',
  'tratamiento_concomitante',
  'consentimiento_firmado',
  'nombre',
  'documento',
  'telefono',
  'direccion',
  'estado_crd',
  'firmado_por',
  'firmado_en',
];

const CHILD_LABELS: Array<{ kind: ChildKind; label: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] }> = [
  { kind: 'dose', label: 'Dosis', icon: 'needle' },
  { kind: 'visit', label: 'Visitas', icon: 'calendar-check' },
  { kind: 'adverse-event', label: 'Eventos adversos', icon: 'alert-circle-outline' },
];

export default function RecordsScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<PatientRecord[]>([]);
  const [childCounts, setChildCounts] = useState<Record<string, number>>({});
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const list = await listPatientRecords();
      setRecords(list);
      const counts: Record<string, number> = {};
      for (const record of list) {
        const [doses, visits, events] = await Promise.all([
          listCrdChildren(record.id, 'dose'),
          listCrdChildren(record.id, 'visit'),
          listCrdChildren(record.id, 'adverse-event'),
        ]);
        counts[`${record.id}:dose`] = doses.length;
        counts[`${record.id}:visit`] = visits.length;
        counts[`${record.id}:adverse-event`] = events.length;
      }
      setChildCounts(counts);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    try {
      await deletePatientRecord(id);
      await load();
      setSnackbar('CRD eliminado.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(`Error al eliminar: ${msg}`);
    }
  };

  const renderItem = ({ item }: { item: PatientRecord }) => {
    let data: PatientData = {};
    try {
      data = JSON.parse(item.data) as PatientData;
    } catch {
      data = {};
    }

    const code = typeof data.codigo_inclusion === 'string' && data.codigo_inclusion.trim()
      ? data.codigo_inclusion.trim()
      : 'CRD sin código';

    return (
      <Card>
        <Text variant="titleMedium" style={styles.patientName}>{code}</Text>
        <View style={styles.cardHeader}>
          <StatusBadge status={item.sync_status} />
          <Text variant="bodySmall" style={styles.date}>Captura: {formatIsoToDDMMYY(item.captured_at)}</Text>
        </View>
        {item.sync_status === 'error' && item.sync_error ? (
          <Text variant="bodySmall" style={styles.errorText}>Error: {item.sync_error}</Text>
        ) : null}

        <View style={styles.dataBlock}>
          {SUMMARY_KEYS.map((key) => {
            const value = data[key];
            const raw = value === null || value === undefined || value === '' ? '-' : String(value);
            const display = displayValue(key, raw);
            return (
              <View key={key} style={styles.dataRow}>
                <Text style={styles.fieldName}>{getDisplayLabel(key)}: </Text>
                <Text style={styles.fieldValue}>{display}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.counts}>
          {CHILD_LABELS.map(({ kind, label, icon }) => (
            <View key={kind} style={styles.countItem}>
              <MaterialCommunityIcons name={icon} size={16} color={colors.primaryDark} />
              <Text variant="bodySmall" style={styles.countText}>
                {label}: {childCounts[`${item.id}:${kind}`] ?? 0}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <View style={styles.actionWrapper}>
            <AppButton
              label="Editar"
              icon="pencil-outline"
              onPress={() => navigation.navigate('Form', { recordId: item.id })}
              variant="secondary"
            />
          </View>
          <View style={styles.actionWrapper}>
            <AppButton
              label="Eliminar"
              icon="trash-can-outline"
              onPress={() => setPendingDeleteId(item.id)}
              variant="danger"
            />
          </View>
        </View>
      </Card>
    );
  };

  if (loading) return <LoadingState message="Cargando CRDs..." />;

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>Cuadernos guardados</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          {records.length} CRD(s) en el dispositivo
        </Text>
      </View>

      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View>
            <EmptyState title="No hay CRDs" message="Crea un cuaderno para verlo en este listado." />
            <AppButton label="Nuevo CRD" onPress={() => navigation.navigate('Form')} variant="primary" />
          </View>
        }
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
      />

      <Portal>
        <Dialog visible={Boolean(pendingDeleteId)} onDismiss={() => setPendingDeleteId(null)} style={styles.dialog}>
          <Dialog.Title>Eliminar CRD</Dialog.Title>
          <Dialog.Content>
            <Text>¿Seguro que deseas eliminar este cuaderno y sus registros?</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPendingDeleteId(null)}>Cancelar</Button>
            <Button onPress={confirmDelete} textColor={colors.danger}>Eliminar</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={Boolean(snackbar)} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar ?? ''}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.lg },
  dialog: { borderRadius: 4 },
  title: { color: colors.text, fontWeight: '800' },
  subtitle: { color: colors.gray, marginTop: 4 },
  patientName: { color: colors.primaryDark, marginBottom: spacing.sm, fontWeight: '800' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  date: { color: colors.textMuted },
  errorText: { color: colors.danger, marginBottom: spacing.sm },
  dataBlock: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  dataRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 },
  fieldName: { fontWeight: '700', color: colors.text },
  fieldValue: { color: colors.gray },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.md },
  countItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  countText: { color: colors.primaryDark },
  actions: { flexDirection: 'row', gap: spacing.md },
  actionWrapper: { flex: 1 },
});
