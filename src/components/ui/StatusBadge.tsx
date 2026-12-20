import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import { colors } from '../../theme/colors';
import { SyncStatus } from '../../types/models';

const labels: Record<SyncStatus, string> = {
  pending: 'Pendiente',
  synced: 'Sincronizada',
  error: 'Error',
};

const icons: Record<SyncStatus, string> = {
  pending: 'clock-outline',
  synced: 'check-circle-outline',
  error: 'alert-circle-outline',
};

export default function StatusBadge({ status }: { status: SyncStatus }) {
  const palette = colors.status[status];
  return (
    <Chip
      compact
      icon={icons[status]}
      style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}
      textStyle={[styles.text, { color: palette.text }]}
      selectedColor={palette.text}
    >
      {labels[status]}
    </Chip>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
  },
  text: { fontSize: 12, fontWeight: '700' },
});
