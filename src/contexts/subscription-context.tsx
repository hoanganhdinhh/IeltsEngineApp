import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { doc, onSnapshot, Timestamp, type DocumentData } from 'firebase/firestore';
import { db } from '../../firebaseConfig';

interface SubscriptionContextValue {
  loading: boolean;
  hasPremiumAccess: boolean;
  error: string | null;
  retry: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

function isActiveFirestoreSubscription(
  data: DocumentData | undefined,
  userId: string
): boolean {
  if (
    !data ||
    data.plan !== 'premium' ||
    data.status !== 'active' ||
    (typeof data.userId === 'string' && data.userId !== userId)
  ) {
    return false;
  }

  const periodEnd = data.currentPeriodEnd;
  if (periodEnd === null || periodEnd === undefined) return true;

  if (periodEnd instanceof Timestamp) {
    return periodEnd.toMillis() > Date.now();
  }

  if (periodEnd instanceof Date) {
    return periodEnd.getTime() > Date.now();
  }

  if (typeof periodEnd === 'number') {
    return periodEnd > Date.now();
  }

  if (typeof periodEnd === 'string') {
    const timestamp = Date.parse(periodEnd);
    return Number.isFinite(timestamp) && timestamp > Date.now();
  }

  return false;
}

export function SubscriptionProvider({
  children,
  userId,
  authReady,
}: PropsWithChildren<{ userId: string | null; authReady: boolean }>) {
  const [firestoreLoading, setFirestoreLoading] = useState(true);
  const [firestoreHasAccess, setFirestoreHasAccess] = useState(false);
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!authReady || !userId) return;

    let isMounted = true;
    const unsubscribe = onSnapshot(
      doc(db, 'subscriptions', userId),
      (snapshot) => {
        if (!isMounted) return;
        setFirestoreHasAccess(
          snapshot.exists() && isActiveFirestoreSubscription(snapshot.data(), userId)
        );
        setError(null);
        setResolvedUserId(userId);
        setFirestoreLoading(false);
      },
      (snapshotError) => {
        console.error('Failed to read subscription status from Firestore:', snapshotError);
        if (!isMounted) return;
        setFirestoreHasAccess(false);
        setError('Could not check the saved subscription status.');
        setResolvedUserId(userId);
        setFirestoreLoading(false);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [authReady, retryKey, userId]);

  const retry = useCallback(() => {
    setResolvedUserId(null);
    setFirestoreLoading(true);
    setRetryKey((current) => current + 1);
  }, []);

  const hasCurrentStatus = Boolean(userId) && resolvedUserId === userId;
  const value = useMemo<SubscriptionContextValue>(
    () => ({
      loading:
        !authReady ||
        (Boolean(userId) && (!hasCurrentStatus || firestoreLoading)),
      hasPremiumAccess:
        hasCurrentStatus && firestoreHasAccess,
      error: hasCurrentStatus ? error : null,
      retry,
    }),
    [
      authReady,
      error,
      firestoreHasAccess,
      firestoreLoading,
      hasCurrentStatus,
      retry,
      userId,
    ]
  );

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider.');
  }
  return context;
}
