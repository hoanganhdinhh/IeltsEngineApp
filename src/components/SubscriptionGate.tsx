import type { PropsWithChildren } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSubscription } from '../contexts/subscription-context';
import { useTheme } from '../hooks/use-theme';
import SubscriptionPlans from './SubscriptionPlans';

export default function SubscriptionGate({ children }: PropsWithChildren) {
  const { hasPremiumAccess, loading } = useSubscription();
  const theme = useTheme();

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!hasPremiumAccess) {
    return <SubscriptionPlans />;
  }

  return children;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
