import React, { PropsWithChildren } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { Card as PaperCard } from 'react-native-paper';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';

interface Props extends PropsWithChildren {
  style?: ViewStyle;
}

export default function Card({ children, style }: Props) {
  return (
    <PaperCard mode="outlined" style={[styles.card, style]}>
      <PaperCard.Content>{children}</PaperCard.Content>
    </PaperCard>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.lg,
    borderColor: colors.borderSoft,
    shadowColor: '#0B3D4A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
});
