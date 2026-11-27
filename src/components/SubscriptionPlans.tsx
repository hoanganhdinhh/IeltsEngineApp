import { useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Check, Copy, Crown, Sparkles } from 'lucide-react-native';
import {
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig';
import { useSubscription } from '../contexts/subscription-context';
import { useTheme } from '../hooks/use-theme';

const PREMIUM_PRICE = 199000;
const PREMIUM_PERIOD_DAYS = 30;

const BANK_CONFIG = {
  bankId: process.env.EXPO_PUBLIC_VIETQR_BANK_ID,
  accountNumber: process.env.EXPO_PUBLIC_VIETQR_ACCOUNT_NO,
  accountName: process.env.EXPO_PUBLIC_VIETQR_ACCOUNT_NAME,
};

interface PendingTransfer {
  documentId: string;
  userId: string;
  orderCode: string;
  qrUrl: string;
  status: 'pending' | 'pending_review';
}

function buildVietQrUrl(orderCode: string): string | null {
  const { bankId, accountNumber, accountName } = BANK_CONFIG;
  if (!bankId || !accountNumber || !accountName) return null;

  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(
    accountNumber
  )}-compact2.png?amount=${PREMIUM_PRICE}&addInfo=${encodeURIComponent(
    orderCode
  )}&accountName=${encodeURIComponent(accountName)}`;
}

function formatCurrency(value: number): string {
  return `${value.toLocaleString('vi-VN')} ₫`;
}

export default function SubscriptionPlans() {
  const router = useRouter();
  const theme = useTheme();
  const { error, hasPremiumAccess, retry } = useSubscription();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingTransfer, setPendingTransfer] = useState<PendingTransfer | null>(null);
  const [qrVisible, setQrVisible] = useState(false);
  const hasBankConfig = Boolean(
    BANK_CONFIG.bankId && BANK_CONFIG.accountNumber && BANK_CONFIG.accountName
  );

  const copyToClipboard = async (label: string, value: string) => {
    try {
      const { setStringAsync } = await import('expo-clipboard');
      await setStringAsync(value, { android: { isSensitive: true } });
      Alert.alert('Copied', `${label} copied to clipboard.`);
    } catch (copyError) {
      console.error(`Failed to copy ${label.toLowerCase()}:`, copyError);
      const missingNativeModule =
        copyError instanceof Error && copyError.message.includes('ExpoClipboard');
      setActionError(
        missingNativeModule
          ? 'Clipboard is missing from this app build. Install a new development build to enable copying.'
          : `Could not copy ${label.toLowerCase()}.`
      );
    }
  };

  const handleCreateTransfer = async () => {
    const user = auth.currentUser;
    setActionError(null);
    setNotice(null);

    if (!user) {
      setActionError('Please log in before starting a bank transfer.');
      return;
    }

    if (hasPremiumAccess) {
      setActionError('Your Premium plan is already active.');
      return;
    }

    const transactionRef = doc(collection(db, 'transactions'));
    const orderCode = `IELTS ${transactionRef.id.slice(0, 8).toUpperCase()}`;
    const qrUrl = buildVietQrUrl(orderCode);
    if (!qrUrl) {
      setActionError(
        'Bank transfer is not configured. Add the VietQR bank details to the app environment.'
      );
      return;
    }

    setBusy(true);
    try {
      await setDoc(transactionRef, {
        userId: user.uid,
        plan: 'premium',
        planName: 'Premium',
        amount: PREMIUM_PRICE,
        orderCode,
        status: 'pending',
        paymentMethod: 'vietqr',
        createdAt: serverTimestamp(),
      });

      setPendingTransfer({
        documentId: transactionRef.id,
        userId: user.uid,
        orderCode,
        qrUrl,
        status: 'pending',
      });
      setQrVisible(true);
    } catch (createError) {
      console.error('Failed to create bank transfer request:', createError);
      setActionError('Could not create a transfer request. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleReportTransfer = async () => {
    const user = auth.currentUser;
    if (!pendingTransfer || !user || user.uid !== pendingTransfer.userId) {
      setActionError('Could not confirm this transfer request. Please start again.');
      return;
    }

    setBusy(true);
    setActionError(null);
    try {
      await updateDoc(doc(db, 'transactions', pendingTransfer.documentId), {
        status: 'pending_review',
        transferReportedAt: serverTimestamp(),
      });
      setPendingTransfer({ ...pendingTransfer, status: 'pending_review' });
      setQrVisible(false);
      setNotice(
        `Transfer ${pendingTransfer.orderCode} submitted. An admin must verify the payment before Premium is activated.`
      );
    } catch (updateError) {
      console.error('Failed to submit transfer for review:', updateError);
      setActionError('Could not submit the transfer for review. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const closeQr = () => {
    if (!busy) setQrVisible(false);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={[styles.heroIcon, { backgroundColor: theme.backgroundSelected }]}>
            <Crown size={28} color={theme.primary} />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>Choose your plan</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Keep practicing for free, or unlock all IELTS games with Premium.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.historyLink}
            onPress={() => router.push('/transactions')}
          >
            <Text style={[styles.historyLinkText, { color: theme.primary }]}>
              View transfer history
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.planCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planName, { color: theme.text }]}>Free</Text>
              <Text style={[styles.planPrice, { color: theme.textSecondary }]}>
                0 ₫ / forever
              </Text>
            </View>
            <View style={[styles.planBadge, { backgroundColor: theme.backgroundSelected }]}>
              <Text style={[styles.planBadgeText, { color: theme.primary }]}>Available</Text>
            </View>
          </View>

          <View style={styles.featureRow}>
            <Check size={17} color="#16a34a" />
            <Text style={[styles.featureText, { color: theme.textSecondary }]}>
              Writing and Speaking practice
            </Text>
          </View>
          <View style={styles.featureRow}>
            <Check size={17} color="#16a34a" />
            <Text style={[styles.featureText, { color: theme.textSecondary }]}>
              Basic IELTS study tools
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.planCard,
            styles.premiumCard,
            { backgroundColor: theme.backgroundElement, borderColor: theme.primary },
          ]}
        >
          <View style={styles.planHeader}>
            <View>
              <View style={styles.premiumTitleRow}>
                <Sparkles size={18} color={theme.primary} />
                <Text style={[styles.planName, { color: theme.text }]}>Premium</Text>
              </View>
              <Text style={[styles.planPrice, { color: theme.textSecondary }]}>
                {formatCurrency(PREMIUM_PRICE)} / {PREMIUM_PERIOD_DAYS} days
              </Text>
            </View>
            <View style={[styles.planBadge, { backgroundColor: theme.backgroundSelected }]}>
              <Text style={[styles.planBadgeText, { color: theme.primary }]}>Bank transfer</Text>
            </View>
          </View>

          <View style={styles.featureRow}>
            <Check size={17} color="#16a34a" />
            <Text style={[styles.featureText, { color: theme.textSecondary }]}>
              All IELTS games unlocked after payment verification
            </Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={[
              styles.primaryButton,
              { backgroundColor: theme.primary },
              (busy || hasPremiumAccess || !hasBankConfig) && styles.disabledButton,
            ]}
            onPress={handleCreateTransfer}
            disabled={busy || hasPremiumAccess || !hasBankConfig}
            activeOpacity={0.85}
          >
            {busy ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {hasPremiumAccess
                  ? 'Premium active'
                  : hasBankConfig
                    ? 'Create transfer QR'
                    : 'Bank details not configured'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={[styles.renewalNote, { color: theme.textSecondary }]}>
            Premium lasts {PREMIUM_PERIOD_DAYS} days after an admin verifies your transfer.
            It does not renew automatically.
          </Text>
        </View>

        {pendingTransfer?.status === 'pending' && (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.secondaryButton}
            onPress={() => setQrVisible(true)}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.primary }]}>
              Continue transfer · {pendingTransfer.orderCode}
            </Text>
          </TouchableOpacity>
        )}

        {(pendingTransfer?.status === 'pending_review' || notice) && (
          <View
            style={[
              styles.noticeCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.noticeText, { color: theme.text }]}>
              {notice ??
                `Transfer ${pendingTransfer?.orderCode} is waiting for admin verification.`}
            </Text>
          </View>
        )}

        {(!hasBankConfig || error || actionError) && (
          <View
            style={[
              styles.errorCard,
              { backgroundColor: theme.backgroundElement, borderColor: '#fca5a5' },
            ]}
          >
            {!hasBankConfig && (
              <Text style={styles.errorText}>
                Configure EXPO_PUBLIC_VIETQR_BANK_ID, EXPO_PUBLIC_VIETQR_ACCOUNT_NO, and
                EXPO_PUBLIC_VIETQR_ACCOUNT_NAME to show a valid bank QR.
              </Text>
            )}
            {(actionError || error) && (
              <Text style={styles.errorText}>{actionError || error}</Text>
            )}
            {error && (
              <TouchableOpacity onPress={retry} accessibilityRole="button">
                <Text style={[styles.retryText, { color: theme.primary }]}>Retry status check</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={qrVisible && Boolean(pendingTransfer)}
        transparent
        animationType="slide"
        onRequestClose={closeQr}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={[styles.modalCard, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.modalEyebrow, { color: theme.primary }]}>
                SCAN TO TRANSFER
              </Text>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Premium · {formatCurrency(PREMIUM_PRICE)}
              </Text>

              {pendingTransfer && (
                <>
                  <Image
                    source={{ uri: pendingTransfer.qrUrl }}
                    style={styles.qrImage}
                    resizeMode="contain"
                    accessibilityLabel="VietQR bank transfer code"
                  />
                  <View style={styles.bankDetails}>
                    <View style={styles.bankDetailRow}>
                      <Text style={[styles.bankDetail, { color: theme.text }]}>
                        Bank: {BANK_CONFIG.bankId}
                      </Text>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Copy bank code"
                        onPress={() =>
                          void copyToClipboard('Bank code', BANK_CONFIG.bankId ?? '')
                        }
                      >
                        <Copy size={16} color={theme.primary} />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.bankDetailRow}>
                      <Text style={[styles.bankDetail, { color: theme.text }]}>
                        Account: {BANK_CONFIG.accountNumber}
                      </Text>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Copy account number"
                        onPress={() =>
                          void copyToClipboard(
                            'Account number',
                            BANK_CONFIG.accountNumber ?? ''
                          )
                        }
                      >
                        <Copy size={16} color={theme.primary} />
                      </TouchableOpacity>
                    </View>
                    <Text style={[styles.bankDetail, { color: theme.text }]}>
                      Name: {BANK_CONFIG.accountName}
                    </Text>
                    <View style={styles.bankDetailRow}>
                      <Text style={[styles.bankDetail, { color: theme.text }]}>
                        Transfer content: {pendingTransfer.orderCode}
                      </Text>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Copy transfer content"
                        onPress={() =>
                          void copyToClipboard('Transfer content', pendingTransfer.orderCode)
                        }
                      >
                        <Copy size={16} color={theme.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}

              <Text style={[styles.renewalNote, { color: theme.textSecondary }]}>
                After transferring, report it below. This only notifies the admin; it does not
                activate Premium automatically.
              </Text>

              {actionError && <Text style={styles.errorText}>{actionError}</Text>}

              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.primaryButton, { backgroundColor: theme.primary }]}
                onPress={handleReportTransfer}
                disabled={busy || pendingTransfer?.status !== 'pending'}
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryButtonText}>I have transferred</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={styles.secondaryButton}
                onPress={closeQr}
                disabled={busy}
              >
                <Text style={[styles.secondaryButtonText, { color: theme.textSecondary }]}>
                  Close
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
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
    gap: 16,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 8,
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 340,
  },
  historyLink: {
    marginTop: 12,
    minHeight: 40,
    justifyContent: 'center',
  },
  historyLinkText: {
    fontSize: 14,
    fontWeight: '700',
  },
  planCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  premiumCard: {
    borderWidth: 2,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  premiumTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  planName: {
    fontSize: 20,
    fontWeight: '800',
  },
  planPrice: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 5,
  },
  planBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  planBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  featureText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    marginTop: 4,
    paddingHorizontal: 16,
  },
  disabledButton: {
    opacity: 0.55,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  renewalNote: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  errorCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    lineHeight: 19,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  noticeCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    padding: 20,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  modalEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  qrImage: {
    width: 220,
    height: 220,
    borderRadius: 12,
  },
  bankDetails: {
    width: '100%',
    gap: 5,
  },
  bankDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bankDetail: {
    fontSize: 13,
    lineHeight: 19,
  },
});
