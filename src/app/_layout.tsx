import { Stack, useRouter, useSegments } from 'expo-router';
import { onAuthStateChanged, User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot } from 'firebase/firestore';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { auth, db } from '../../firebaseConfig';
import { REQUIRE_EMAIL_VERIFICATION } from '../constants/auth';
import { Colors, THEME_STORAGE_KEY } from '../constants/theme';
import { SubscriptionProvider } from '../contexts/subscription-context';
import { setAppColorScheme, useColorScheme } from '../hooks/use-color-scheme';

type VerificationStatus = 'checking' | 'verified' | 'unverified' | 'error';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>('checking');
  const [verificationRetry, setVerificationRetry] = useState(0);
  const isDark = useColorScheme() === 'dark';
  const theme = Colors[isDark ? 'dark' : 'light'];

  useEffect(() => {
    let isMounted = true;

    const applySavedTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (isMounted) {
          setAppColorScheme(
            savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system'
          );
        }
      } catch (error) {
        console.error('Error loading appearance preference:', error);
        if (isMounted) {
          setAppColorScheme('system');
        }
      }
    };

    void applySavedTheme();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let unsubscribeUserDocument: (() => void) | undefined;
    let checkId = 0;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      checkId += 1;
      const currentCheckId = checkId;
      unsubscribeUserDocument?.();
      unsubscribeUserDocument = undefined;

      setUser(currentUser);
      setInitializing(true);

      if (!currentUser) {
        setVerificationStatus('unverified');
        setInitializing(false);
        return;
      }

      if (!REQUIRE_EMAIL_VERIFICATION || currentUser.emailVerified) {
        setVerificationStatus('verified');
        setInitializing(false);
        return;
      }

      setVerificationStatus('checking');
      unsubscribeUserDocument = onSnapshot(
        doc(db, 'users', currentUser.uid),
        (snapshot) => {
          if (currentCheckId !== checkId) return;

          const verified = snapshot.data()?.verified;
          setVerificationStatus(
            snapshot.exists() && (verified === true || verified === 'true')
              ? 'verified'
              : 'unverified'
          );
          setInitializing(false);
        },
        (error) => {
          if (currentCheckId !== checkId) return;

          console.error('Error checking email verification status:', error);
          setVerificationStatus('error');
          setInitializing(false);
        }
      );
    });

    return () => {
      checkId += 1;
      unsubscribeUserDocument?.();
      unsubscribeAuth();
    };
  }, [verificationRetry]);

  const currentRoute = segments[0];
  const isRedirectingToAuth =
    (!user && currentRoute !== 'login') ||
    (REQUIRE_EMAIL_VERIFICATION &&
      user &&
      verificationStatus === 'unverified' &&
      currentRoute !== 'verifyotp' &&
      currentRoute !== 'login');

  useEffect(() => {
    if (initializing) return;

    const isAuthRoute = currentRoute === 'login';

    if (REQUIRE_EMAIL_VERIFICATION && verificationStatus === 'error') return;

    if (!user && !isAuthRoute) {
      router.replace('/login');
    } else if (
      REQUIRE_EMAIL_VERIFICATION &&
      user &&
      verificationStatus === 'unverified' &&
      currentRoute !== 'verifyotp' &&
      currentRoute !== 'login'
    ) {
      router.replace({
        pathname: '/verifyotp',
        params: { email: user.email ?? '', uid: user.uid },
      });
    } else if (user && currentRoute === 'login') {
      router.replace('/(tabs)');
    }
  }, [currentRoute, initializing, router, user, verificationStatus]);

  return (
    <SubscriptionProvider
      userId={user?.uid ?? null}
      authReady={
        !initializing &&
        (!REQUIRE_EMAIL_VERIFICATION || !user || verificationStatus === 'verified')
      }
    >
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        {REQUIRE_EMAIL_VERIFICATION && verificationStatus === 'error' ? (
          <View style={[styles.verificationError, { backgroundColor: theme.background }]}>
            <Text style={[styles.verificationErrorText, { color: theme.text }]}>
              We couldn’t check your email verification status.
            </Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: theme.primary }]}
              onPress={() => setVerificationRetry((attempt) => attempt + 1)}
            >
              <Text style={[styles.retryButtonText, { color: theme.background }]}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          initializing || isRedirectingToAuth ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                styles.loadingScreen,
                { backgroundColor: theme.background },
              ]}
            >
              <ActivityIndicator size="large" color="#2563eb" />
            </View>
          ) : (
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
          )
        )}
      </>
    </SubscriptionProvider>
  );
}

const styles = StyleSheet.create({
  verificationError: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  verificationErrorText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryButtonText: {
    fontWeight: '700',
  },
  loadingScreen: {
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    zIndex: 10,
  },
});
