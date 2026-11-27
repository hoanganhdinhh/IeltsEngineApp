import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import { useRouter } from 'expo-router';
import { auth, db } from '../../firebaseConfig';
import { useTheme } from '../hooks/use-theme';

interface TransferTransaction {
  id: string;
  orderCode: string;
  amount: number;
  status: string;
  createdAt: Date | null;
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function formatCurrency(value: number): string {
  return `${value.toLocaleString('vi-VN')} ₫`;
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'pending':
      return 'Awaiting transfer';
    case 'pending_review':
      return 'Waiting for admin review';
    case 'paid':
      return 'Paid';
    case 'rejected':
      return 'Rejected';
    default:
      return status;
  }
}

function getStatusColor(status: string): string {
  if (status === 'paid') return '#15803d';
  if (status === 'rejected') return '#b91c1c';
  if (status === 'pending_review') return '#b45309';
  return '#64748b';
}

export default function TransactionsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const userId = auth.currentUser?.uid ?? null;
  const [transactions, setTransactions] = useState<TransferTransaction[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;

    let isMounted = true;
    const transactionsQuery = query(
      collection(db, 'transactions'),
      where('userId', '==', userId)
    );

    const unsubscribe = onSnapshot(
      transactionsQuery,
      (snapshot) => {
        if (!isMounted) return;
        const items = snapshot.docs.map((transaction) => {
          const data = transaction.data();
          return {
            id: transaction.id,
            orderCode:
              typeof data.orderCode === 'string' ? data.orderCode : transaction.id,
            amount: typeof data.amount === 'number' ? data.amount : 0,
            status: typeof data.status === 'string' ? data.status : 'pending',
            createdAt: toDate(data.createdAt),
          };
        });

        items.sort(
          (first, second) =>
            (second.createdAt?.getTime() ?? 0) - (first.createdAt?.getTime() ?? 0)
        );
        setTransactions(items);
        setError(null);
        setLoadedUserId(userId);
      },
      (snapshotError) => {
        console.error('Failed to load transfer history:', snapshotError);
        if (!isMounted) return;
        setError('Could not load your transfer history.');
        setLoadedUserId(userId);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [userId]);

  const loading = Boolean(userId) && loadedUserId !== userId;
  const currentTransactions = loadedUserId === userId ? transactions : [];
  const currentError = loadedUserId === userId ? error : null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={[styles.backText, { color: theme.primary }]}>Back to plans</Text>
        </TouchableOpacity>

        <Text style={[styles.title, { color: theme.text }]}>Transfer history</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Your bank transfer requests and their verification status.
        </Text>

        {!userId && (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.stateText, { color: theme.text }]}>
              Log in to view transfer history.
            </Text>
          </View>
        )}

        {loading && <ActivityIndicator size="large" color={theme.primary} />}

        {currentError && (
          <View style={[styles.stateCard, styles.errorCard]}>
            <Text style={styles.errorText}>{currentError}</Text>
          </View>
        )}

        {!loading && userId && !currentError && currentTransactions.length === 0 && (
          <View
            style={[
              styles.stateCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.stateText, { color: theme.textSecondary }]}>
              No transfer requests yet.
            </Text>
          </View>
        )}

        {currentTransactions.map((transaction) => (
          <View
            key={transaction.id}
            style={[
              styles.transactionCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <View style={styles.transactionHeader}>
              <Text style={[styles.orderCode, { color: theme.text }]}>
                {transaction.orderCode}
              </Text>
              <Text style={[styles.status, { color: getStatusColor(transaction.status) }]}>
                {getStatusLabel(transaction.status)}
              </Text>
            </View>
            <Text style={[styles.amount, { color: theme.primary }]}>
              {formatCurrency(transaction.amount)}
            </Text>
            {transaction.createdAt && (
              <Text style={[styles.date, { color: theme.textSecondary }]}>
                {transaction.createdAt.toLocaleString()}
              </Text>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 32,
    gap: 12,
  },
  backButton: {
    minHeight: 40,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  stateText: {
    fontSize: 14,
    lineHeight: 20,
  },
  errorCard: {
    borderColor: '#fca5a5',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 14,
    lineHeight: 20,
  },
  transactionCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },
  transactionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderCode: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  status: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  amount: {
    fontSize: 17,
    fontWeight: '800',
  },
  date: {
    fontSize: 12,
  },
});
