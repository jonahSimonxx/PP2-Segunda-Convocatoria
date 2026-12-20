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
import HomeScreen from './src/screens/HomeScreen';
import FormScreen from './src/screens/FormScreen';
import RecordsScreen from './src/screens/RecordsScreen';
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

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await initDatabase();
        await ensureCurrentFormSchema();
        setReady(true);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Error inicializando la base de datos';
        setError(msg);
      }
    };
    bootstrap();
  }, []);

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
  ) : (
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
