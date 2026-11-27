import { Stack, useRouter, useSegments } from 'expo-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Appearance, StyleSheet, View, useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { auth } from '../../firebaseConfig';
import { Colors, THEME_STORAGE_KEY } from '../constants/theme';
import { SubscriptionProvider } from '../contexts/subscription-context';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const isDark = useColorScheme() === 'dark';
  const theme = Colors[isDark ? 'dark' : 'light'];

  useEffect(() => {
    let isMounted = true;

    const applySavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (isMounted) {
          Appearance.setColorScheme(
            savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'auto'
          );
        }
      } catch (error) {
        console.error('Error loading appearance preference:', error);
        if (isMounted) {
          Appearance.setColorScheme('auto');
        }
      }
    };

    void applySavedTheme();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setInitializing(false);
    });
  }, []);

  const currentRoute = segments[0];

  useEffect(() => {
    if (initializing) return;

    const isAuthRoute = currentRoute === 'login' || currentRoute === 'verifyotp';

    if (!user && !isAuthRoute) {
      router.replace('/login');
    } else if (user && currentRoute === 'login') {
      router.replace('/(tabs)');
    }
  }, [currentRoute, initializing, router, user]);

  return (
    <SubscriptionProvider userId={user?.uid ?? null} authReady={!initializing}>
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.background },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="login" />
          <Stack.Screen name="verifyotp" />
          <Stack.Screen name="transactions" />
          <Stack.Screen name="games/[id]/detail" />
          <Stack.Screen name="games/[id]/index" />
        </Stack>
        {initializing && (
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.loadingScreen,
              { backgroundColor: theme.background },
            ]}
          >
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        )}
      </>
    </SubscriptionProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    zIndex: 10,
  },
});
