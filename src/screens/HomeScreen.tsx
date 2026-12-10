import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { getActiveFormFields } from '../db/formFields.repo';
import {
  getPendingPatientRecords,
  listPatientRecords,
  markRecordsSynced,
  markRecordsSyncError,
} from '../db/patientRecords.repo';
import { pushPatientRecords } from '../services/syncApi';
import Screen from '../components/ui/Screen';
import Card from '../components/ui/Card';
import AppButton from '../components/ui/AppButton';
import LoadingState from '../components/ui/LoadingState';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export default function HomeScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [fieldCount, setFieldCount] = useState(0);
  const [recordCount, setRecordCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const [fields, records, pending] = await Promise.all([
        getActiveFormFields(),
        listPatientRecords(),
        getPendingPatientRecords(),
      ]);
      setFieldCount(fields.length);
      setRecordCount(records.length);
      setPendingCount(pending.length);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const handleSyncRecords = async () => {
    try {
      setBusy('records');
      const pending = await getPendingPatientRecords();
      if (pending.length === 0) {
        Alert.alert('Sin pendientes', 'No hay capturas pendientes de sincronizar.');
        return;
      }
      const result = await pushPatientRecords(pending);
      await markRecordsSynced(result.syncedIds);
      if (result.failed && result.failed.length > 0) {
        await markRecordsSyncError(result.failed);
      }
      await refresh();

      if (result.failed && result.failed.length > 0) {
        Alert.alert(
          'Sincronización parcial',
          `${result.syncedIds.length} sincronizada(s), ${result.failed.length} con error.`,
        );
      } else {
        Alert.alert('Capturas sincronizadas', `${result.syncedIds.length} captura(s) marcada(s) como sincronizadas.`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      Alert.alert('Error al sincronizar capturas', msg);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen scroll>
      <View style={styles.header}>
        <View style={styles.logoMark}>
          <Text style={styles.logoText}>AICA</Text>
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>Captura de pacientes</Text>
          <Text style={styles.subtitle}>PP2 Segunda Convocatoria</Text>
        </View>
      </View>

      <Card>
        <Text style={styles.cardTitle}>Estado local</Text>
        {loading ? (
          <LoadingState message="Leyendo datos locales..." />
        ) : (
          <View style={styles.stats}>
            <Stat label="Campos activos" value={fieldCount} />
            <Stat label="Capturas" value={recordCount} />
            <Stat label="Pendientes" value={pendingCount} highlight={pendingCount > 0} />
          </View>
        )}
      </Card>

      <AppButton
        label="Nueva captura"
        onPress={() => navigation.navigate('Form')}
        disabled={busy !== null || fieldCount === 0}
        variant="primary"
      />
      <AppButton
        label="Ver capturas"
        onPress={() => navigation.navigate('Records')}
        disabled={busy !== null}
        variant="secondary"
      />
      <AppButton
        label="Sincronizar capturas"
        onPress={handleSyncRecords}
        loading={busy === 'records'}
        disabled={busy !== null}
        variant="ghost"
      />
    </Screen>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, highlight && styles.statValueHighlight]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xl },
  logoMark: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  logoText: { color: colors.white, fontWeight: '800', fontSize: 16 },
  headerText: { flex: 1 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.gray, marginTop: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: '800', color: colors.primaryDark },
  statValueHighlight: { color: colors.status.pending.text },
  statLabel: { fontSize: 12, color: colors.textMuted, marginTop: 4 },
});
