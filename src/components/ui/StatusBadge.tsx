import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { SyncStatus } from '../../types/models';

const labels: Record<SyncStatus, string> = {
  pending: 'Pendiente',
  synced: 'Sincronizada',
  error: 'Error',
};

export default function StatusBadge({ status }: { status: SyncStatus }) {
  const palette = colors.status[status];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.text, { color: palette.text }]}>{labels[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  text: { fontSize: 12, fontWeight: '700' },
});
