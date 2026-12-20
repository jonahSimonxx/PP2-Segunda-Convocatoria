import React from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { Button } from 'react-native-paper';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: Variant;
  style?: ViewStyle;
  icon?: string;
}

const variantConfig: Record<Variant, { mode: 'contained' | 'outlined' | 'text'; buttonColor?: string; textColor?: string }> = {
  primary: { mode: 'contained', buttonColor: colors.primary, textColor: colors.white },
  secondary: { mode: 'outlined', textColor: colors.primaryDark },
  danger: { mode: 'contained', buttonColor: colors.danger, textColor: colors.white },
  ghost: { mode: 'text', textColor: colors.primaryDark },
};

export default function AppButton({ label, onPress, disabled, loading, variant = 'primary', style, icon }: Props) {
  const config = variantConfig[variant];

  return (
    <Button
      mode={config.mode}
      onPress={onPress}
      disabled={disabled || loading}
      loading={loading}
      icon={icon}
      buttonColor={config.buttonColor}
      textColor={config.textColor}
      style={[styles.button, variant === 'secondary' ? styles.secondary : null, style]}
      contentStyle={styles.content}
      labelStyle={styles.label}
    >
      {label}
    </Button>
  );
}

const styles = StyleSheet.create({
  button: {
    marginBottom: spacing.md,
    borderRadius: 12,
  },
  secondary: {
    borderColor: colors.primaryLight,
  },
  content: {
    minHeight: 48,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
});
