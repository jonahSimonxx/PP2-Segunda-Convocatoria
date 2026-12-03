import React, { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { PatientRecord } from '../types/models';
import { deletePatientRecord, listPatientRecords } from '../db/patientRecords.repo';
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

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setRecords(await listPatientRecords());
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Error desconocido';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleDelete = (id: string) => {
    Alert.alert('Eliminar captura', '¿Seguro que deseas eliminar esta captura?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePatientRecord(id);
            await load();
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'Error desconocido';
            Alert.alert('Error al eliminar', msg);
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: PatientRecord }) => {
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(item.data);
    } catch {
      data = {};
    }

    return (
      <Card>
        <View style={styles.cardHeader}>
          <StatusBadge status={item.sync_status} />
          <Text style={styles.date}>{new Date(item.captured_at).toLocaleString()}</Text>
        </View>

        <View style={styles.dataBlock}>
          {Object.entries(data).map(([key, value]) => (
            <View key={key} style={styles.dataRow}>
              <Text style={styles.fieldName}>{key}: </Text>
              <Text style={styles.fieldValue}>{String(value ?? '-')}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <View style={styles.actionWrapper}>
            <AppButton
              label="Editar"
              onPress={() => navigation.navigate('Form', { recordId: item.id })}
              variant="secondary"
            />
          </View>
          <View style={styles.actionWrapper}>
            <AppButton label="Eliminar" onPress={() => handleDelete(item.id)} variant="danger" />
          </View>
        </View>
      </Card>
    );
  };

  if (loading) return <LoadingState message="Cargando capturas..." />;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Capturas guardadas</Text>
        <Text style={styles.subtitle}>{records.length} registro(s) en el dispositivo</Text>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.lg },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 13, color: colors.gray, marginTop: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  date: { fontSize: 12, color: colors.textMuted },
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
