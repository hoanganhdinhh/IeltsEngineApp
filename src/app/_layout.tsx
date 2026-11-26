import { Stack, useRouter, useSegments } from 'expo-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { auth } from '../../firebaseConfig';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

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
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="verifyotp" />
        <Stack.Screen name="games/[id]/detail" />
        <Stack.Screen name="games/[id]/index" />
      </Stack>
      {initializing && (
        <View style={[StyleSheet.absoluteFill, styles.loadingScreen]}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    elevation: 10,
    zIndex: 10,
  },
});
