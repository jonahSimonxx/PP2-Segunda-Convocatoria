import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { login } from '../services/authApi';
import { AuthUser } from '../services/authStorage';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import AppButton from '../components/ui/AppButton';

interface Props {
  onSuccess: (user: AuthUser) => void;
  notice?: string | null;
}

export default function LoginScreen({ onSuccess, notice }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    if (!username.trim() || !password) {
      setError('Ingrese el usuario y la contraseña.');
      return;
    }
    try {
      setBusy(true);
      const user = await login(username.trim(), password);
      onSuccess(user);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'No se pudo iniciar sesión.';
      setError(msg.includes('Network request failed') || msg.includes('fetch failed')
        ? 'Sin conexión con el servidor. Verifique la red e intente de nuevo.'
        : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.hero}>
        <View style={styles.logoMark}>
          <Text style={styles.logoText}>CIM+</Text>
        </View>
        <Text variant="headlineSmall" style={styles.title}>
          CIM · Cuaderno de Farmacovigilancia
        </Text>
      </View>

      <View style={styles.card}>
        <Text variant="titleMedium" style={styles.cardTitle}>Iniciar sesión</Text>
        <Text variant="bodySmall" style={styles.cardHint}>
          Ingrese sus credenciales para acceder a los cuadernos y la sincronización.
        </Text>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <TextInput
          mode="outlined"
          label="Usuario"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          style={styles.input}
          returnKeyType="next"
        />
        <TextInput
          mode="outlined"
          label="Contraseña"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          outlineColor={colors.border}
          activeOutlineColor={colors.primary}
          style={styles.input}
          returnKeyType="go"
          onSubmitEditing={handleLogin}
        />
        <HelperText type="error" visible={Boolean(error)}>
          {error ?? ''}
        </HelperText>

        <AppButton
          label="Iniciar sesión"
          icon="login"
          onPress={handleLogin}
          loading={busy}
          disabled={busy}
          variant="primary"
          style={styles.button}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  hero: {
    backgroundColor: colors.primaryDark,
    borderRadius: 4,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  logoMark: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginBottom: spacing.md,
  },
  logoText: { color: colors.white, fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  title: { color: colors.white, fontWeight: '800', marginBottom: spacing.xs },
  subtitle: { color: '#D7EEF5' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  cardTitle: { color: colors.primaryDark, fontWeight: '800', marginBottom: 4 },
  cardHint: { color: colors.textMuted, marginBottom: spacing.md },
  notice: {
    color: colors.status.pending.text,
    backgroundColor: colors.status.pending.bg,
    borderRadius: 4,
    padding: spacing.sm,
    marginBottom: spacing.md,
    fontSize: 13,
  },
  input: { backgroundColor: colors.surface, marginBottom: spacing.xs },
  button: { borderRadius: 4, marginTop: spacing.sm, marginBottom: 0 },
});
