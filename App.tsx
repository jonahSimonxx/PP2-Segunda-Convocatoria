import 'react-native-get-random-values';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider as PaperProvider } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { initDatabase } from './src/db/database';
import { ensureCurrentFormSchema } from './src/db/formFields.repo';
import { setUnauthorizedHandler } from './src/services/apiClient';
import { AuthUser, clearSession, getStoredToken, getStoredUser } from './src/services/authStorage';
import { AuthContext } from './src/context/AuthContext';
import HomeScreen from './src/screens/HomeScreen';
import FormScreen from './src/screens/FormScreen';
import RecordsScreen from './src/screens/RecordsScreen';
import LoginScreen from './src/screens/LoginScreen';
import { RootStackParamList } from './src/types/navigation';
import { colors } from './src/theme/colors';
import { paperTheme } from './src/theme/paperTheme';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.white,
    text: colors.text,
    border: colors.border,
  },
};

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setAuthNotice('La sesión expiró o no es válida. Inicie sesión de nuevo.');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await initDatabase();
        const [token, storedUser] = await Promise.all([getStoredToken(), getStoredUser()]);
        if (token && storedUser) {
          setUser(storedUser);
        }
        setReady(true);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Error inicializando la base de datos';
        setError(msg);
      }
    };
    bootstrap();
  }, []);

  useEffect(() => {
    if (!user) return;
    ensureCurrentFormSchema().catch((e) => {
      console.warn('No se pudo actualizar el esquema desde la API:', e);
    });
  }, [user]);

  const content = error ? (
    <View style={styles.center}>
      <Text style={styles.errorTitle}>Error de inicialización</Text>
      <Text style={styles.errorText}>{error}</Text>
    </View>
  ) : !ready ? (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.loadingText}>Inicializando base de datos...</Text>
    </View>
  ) : !user ? (
    <LoginScreen
      notice={authNotice}
      onSuccess={(loggedUser) => {
        setAuthNotice(null);
        setUser(loggedUser);
      }}
    />
  ) : (
    <AuthContext.Provider
      value={{
        user,
        logout: async () => {
          await clearSession();
          setUser(null);
          setAuthNotice(null);
        },
      }}
    >
      <NavigationContainer theme={navTheme}>
        <StatusBar style="light" />
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.primary },
            headerTintColor: colors.white,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Inicio' }} />
          <Stack.Screen name="Form" component={FormScreen} options={{ title: 'Captura' }} />
          <Stack.Screen name="Records" component={RecordsScreen} options={{ title: 'Capturas' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </AuthContext.Provider>
  );

  return (
    <SafeAreaProvider>
      <PaperProvider
        theme={paperTheme}
        settings={{
          icon: (props) => <MaterialCommunityIcons {...props} />,
        }}
      >
        {content}
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  loadingText: { marginTop: 12, color: colors.gray },
  errorTitle: { fontSize: 18, fontWeight: '700', color: colors.danger, marginBottom: 8 },
  errorText: { color: colors.text, textAlign: 'center' },
});
