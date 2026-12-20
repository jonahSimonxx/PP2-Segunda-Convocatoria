import { MD3LightTheme, configureFonts } from 'react-native-paper';
import { colors } from './colors';

const fontConfig = {
  fontFamily: 'System',
};

export const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.white,
    primaryContainer: colors.primaryLight,
    onPrimaryContainer: colors.primaryDark,

    secondary: colors.primaryMid,
    onSecondary: colors.white,
    secondaryContainer: '#D9EDF3',
    onSecondaryContainer: colors.primaryDark,

    background: colors.background,
    onBackground: colors.text,

    surface: colors.surface,
    onSurface: colors.text,
    surfaceVariant: colors.borderSoft,
    onSurfaceVariant: colors.gray,

    outline: colors.border,
    outlineVariant: colors.borderSoft,

    error: colors.danger,
    onError: colors.white,
    errorContainer: colors.status.error.bg,
    onErrorContainer: colors.status.error.text,

    elevation: {
      ...MD3LightTheme.colors.elevation,
      level1: colors.surface,
      level2: colors.surface,
      level3: colors.surface,
    },
  },
  roundness: 12,
  fonts: configureFonts({ config: fontConfig }),
};

export type AppPaperTheme = typeof paperTheme;
