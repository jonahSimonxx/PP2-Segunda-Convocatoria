import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

interface Props {
  title: string;
  message?: string;
}

export default function EmptyState({ title, message }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg, alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: spacing.xs },
  message: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});
