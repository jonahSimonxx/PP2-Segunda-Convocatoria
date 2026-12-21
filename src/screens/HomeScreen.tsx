import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Snackbar, Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { RootStackParamList } from '../types/navigation';
import { getActiveFormFields } from '../db/formFields.repo';
import {
  getPendingPatientRecords,
  listPatientRecords,
  markRecordsSynced,
  markRecordsSyncError,
} from '../db/patientRecords.repo';
import {
  getPendingCrdChildren,
  markChildrenSynced,
  markChildrenSyncError,
} from '../db/crdChildren.repo';
import { pushCrdRecords } from '../services/syncApi';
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
  const [snackbar, setSnackbar] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const [fields, records, pending, pendingChildren] = await Promise.all([
        getActiveFormFields(),
        listPatientRecords(),
        getPendingPatientRecords(),
        getPendingCrdChildren(),
      ]);
      setFieldCount(fields.length);
      setRecordCount(records.length);
      setPendingCount(pending.length + pendingChildren.length);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(msg);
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
      const [pending, pendingChildren] = await Promise.all([
        getPendingPatientRecords(),
        getPendingCrdChildren(),
      ]);
      if (pending.length === 0 && pendingChildren.length === 0) {
        setSnackbar('No hay datos pendientes de sincronizar.');
        return;
      }

      const result = await pushCrdRecords(pending, pendingChildren);
      const failed = result.failed ?? [];
      const failedRecords = failed.filter((item) => item.kind === 'records');
      const failedChildren = failed.filter((item) => item.kind !== 'records');

      await markRecordsSynced(result.synced.records ?? []);
      await markChildrenSynced([
        ...(result.synced.doses ?? []),
        ...(result.synced.visits ?? []),
        ...(result.synced.adverseEvents ?? []),
      ]);
      if (failedRecords.length > 0) {
        await markRecordsSyncError(failedRecords);
      }
      if (failedChildren.length > 0) {
        await markChildrenSyncError(failedChildren);
      }
      await refresh();

      const syncedCount =
        (result.synced.records?.length ?? 0) +
        (result.synced.doses?.length ?? 0) +
        (result.synced.visits?.length ?? 0) +
        (result.synced.adverseEvents?.length ?? 0);
      if (failed.length > 0) {
        setSnackbar(`${syncedCount} sincronizado(s), ${failed.length} con error.`);
      } else {
        setSnackbar(`${syncedCount} registro(s) sincronizado(s).`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      setSnackbar(`Error al sincronizar: ${msg}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.logoMark}>
            <Text style={styles.logoText}>CIM+</Text>
          </View>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>Salud digital</Text>
          </View>
        </View>
        <Text variant="headlineMedium" style={styles.title}>Cuaderno de Recogida de Datos</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Registra CRDs, dosis, visitas y eventos adversos; guarda localmente y sincroniza cuando haya conexión.
        </Text>
      </View>

      <Card style={styles.statsCard}>
        <View style={styles.sectionHeader}>
          <Text variant="titleMedium" style={styles.cardTitle}>Estado local</Text>
          <Text style={styles.sectionHint}>Dispositivo</Text>
        </View>
        {loading ? (
          <LoadingState message="Leyendo datos locales..." />
        ) : (
          <View style={styles.stats}>
            <Stat icon="form-select" label="Campos" value={fieldCount} tint={colors.primary} />
            <Stat icon="folder-account-outline" label="CRDs" value={recordCount} tint={colors.primaryDark} />
            <Stat
              icon="cloud-upload-outline"
              label="Pendientes"
              value={pendingCount}
              tint={pendingCount > 0 ? colors.status.pending.text : '#1F7A4D'}
              highlight={pendingCount > 0}
            />
          </View>
        )}
      </Card>

      <Text style={styles.actionsTitle}>Acciones</Text>
      <AppButton
        label="Nuevo CRD"
        icon="plus-circle-outline"
        onPress={() => navigation.navigate('Form')}
        disabled={busy !== null || fieldCount === 0}
        variant="primary"
      />
      <AppButton
        label="Ver CRDs"
        icon="clipboard-text-outline"
        onPress={() => navigation.navigate('Records')}
        disabled={busy !== null}
        variant="secondary"
      />
      <AppButton
        label="Sincronizar"
        icon="cloud-sync-outline"
        onPress={handleSyncRecords}
        loading={busy === 'records'}
        disabled={busy !== null}
        variant="ghost"
      />

      <Snackbar
        visible={Boolean(snackbar)}
        onDismiss={() => setSnackbar(null)}
        duration={3500}
      >
        {snackbar ?? ''}
      </Snackbar>
    </Screen>
  );
}

function Stat({
  icon,
  label,
  value,
  tint,
  highlight,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
  value: number;
  tint: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.stat, highlight && styles.statHighlight]}>
      <View style={[styles.statIconWrap, { backgroundColor: `${tint}18` }]}>
        <MaterialCommunityIcons name={icon} size={20} color={tint} />
      </View>
      <Text style={[styles.statValue, { color: tint }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primaryDark,
    borderRadius: 24,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  logoMark: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  logoText: { color: colors.white, fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroBadgeText: { color: '#D7EEF5', fontSize: 12, fontWeight: '700' },
  title: { color: colors.white, fontWeight: '800', marginBottom: spacing.xs },
  subtitle: { color: '#D7EEF5', lineHeight: 22 },
  statsCard: { paddingVertical: spacing.sm },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardTitle: { color: colors.text, fontWeight: '800' },
  sectionHint: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: 16,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  statHighlight: {
    backgroundColor: '#FFF9E8',
    borderColor: '#F1D48A',
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statValue: { fontSize: 24, fontWeight: '800' },
  statLabel: { fontSize: 12, color: colors.textMuted, marginTop: 4, fontWeight: '600' },
  actionsTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.md,
    marginLeft: spacing.xs,
  },
});
