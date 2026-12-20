import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

interface Props {
  title: string;
  message?: string;
}

export default function EmptyState({ title, message }: Props) {
  return (
    <View style={styles.container}>
      <Text variant="titleMedium" style={styles.title}>{title}</Text>
      {message ? <Text variant="bodyMedium" style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg, alignItems: 'center' },
  title: { color: colors.text, textAlign: 'center', marginBottom: spacing.xs, fontWeight: '700' },
  message: { color: colors.textMuted, textAlign: 'center' },
});
