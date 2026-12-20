import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Dialog, Portal, Snackbar, Text } from 'react-native-paper';
import { RootStackParamList } from '../types/navigation';
import { PatientRecord } from '../types/models';
import { deletePatientRecord, listPatientRecords } from '../db/patientRecords.repo';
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

export default function RecordsScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<PatientRecord[]>([]);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setRecords(await listPatientRecords());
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
      setSnackbar('Captura eliminada.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(`Error al eliminar: ${msg}`);
    }
  };

  const renderItem = ({ item }: { item: PatientRecord }) => {
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(item.data);
    } catch {
      data = {};
    }

    const nameValue = data.nombre_completo;
    const patientName = typeof nameValue === 'string' && nameValue.trim()
      ? nameValue.trim()
      : 'Captura de paciente';

    const rows = Object.entries(data).filter(([key]) => key !== 'nombre_completo');

    return (
      <Card>
        <Text variant="titleMedium" style={styles.patientName}>{patientName}</Text>
        <View style={styles.cardHeader}>
          <StatusBadge status={item.sync_status} />
          <Text variant="bodySmall" style={styles.date}>Captura: {formatIsoToDDMMYY(item.captured_at)}</Text>
        </View>

        <View style={styles.dataBlock}>
          {rows.map(([key, value]) => {
            const raw = value === null || value === undefined || value === ''
              ? '-'
              : String(value);
            const display = DATE_FIELD_NAMES.includes(key)
              ? normalizeToDDMMYY(raw)
              : raw;

            return (
              <View key={key} style={styles.dataRow}>
                <Text style={styles.fieldName}>{getDisplayLabel(key)}: </Text>
                <Text style={styles.fieldValue}>{display}</Text>
              </View>
            );
          })}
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

  if (loading) return <LoadingState message="Cargando capturas..." />;

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>Capturas guardadas</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          {records.length} registro(s) en el dispositivo
        </Text>
      </View>

      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View>
            <EmptyState title="No hay capturas" message="Crea una captura para verla en este listado." />
            <AppButton label="Nueva captura" onPress={() => navigation.navigate('Form')} variant="primary" />
          </View>
        }
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
      />

      <Portal>
        <Dialog visible={Boolean(pendingDeleteId)} onDismiss={() => setPendingDeleteId(null)}>
          <Dialog.Title>Eliminar captura</Dialog.Title>
          <Dialog.Content>
            <Text>¿Seguro que deseas eliminar esta captura?</Text>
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
  title: { color: colors.text, fontWeight: '800' },
  subtitle: { color: colors.gray, marginTop: 4 },
  patientName: { color: colors.primaryDark, marginBottom: spacing.sm, fontWeight: '800' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  date: { color: colors.textMuted },
  dataBlock: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  dataRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 },
  fieldName: { fontWeight: '700', color: colors.text },
  fieldValue: { color: colors.gray },
  actions: { flexDirection: 'row', gap: spacing.md },
  actionWrapper: { flex: 1 },
});
