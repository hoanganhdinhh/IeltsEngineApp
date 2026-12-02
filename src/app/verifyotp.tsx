import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { db } from '../../firebaseConfig';
import { sendVerificationOtp } from '../services/otp';
import { useTheme } from '../hooks/use-theme';

export default function VerifyOTPScreen() {
  const { email, uid, sendFailed } = useLocalSearchParams<{
    email?: string;
    uid?: string;
    sendFailed?: string;
  }>();
  const theme = useTheme();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(
    sendFailed === 'true' ? 'We could not send the code. Please try resending it.' : ''
  );
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const router = useRouter();
  // Nhận email và uid truyền từ màn hình đăng ký sang

  const handleResend = async () => {
    if (!uid || !email) {
      setError('Missing registration data. Please register again.');
      return;
    }

    setError('');
    setResending(true);
    try {
      await sendVerificationOtp(String(uid), String(email));
      setOtp('');
      Alert.alert('Sent', 'A new verification code has been sent to your email.');
    } catch (err) {
      console.error('Failed to resend verification OTP:', err);
      setError('Unable to send the code. Please try again later.');
    } finally {
      setResending(false);
    }
  };

  const handleVerify = async () => {
    if (!uid) {
      setError('Missing registration data. Please register again.');
      return;
    }

    if (otp.trim().length < 6) {
      setError('Please enter a 6-digit OTP code.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const docRef = doc(db, 'otp_verifications', String(uid));
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();

        if (Date.now() > data.expiresAt) {
          setError('OTP code expired.');
          setLoading(false);
          return;
        }

        if (String(data.otp) === otp.trim()) {
          // Cập nhật trạng thái verified trong bảng users thành true
          await setDoc(doc(db, 'users', String(uid)), { verified: true }, { merge: true });

          setLoading(false);
          Alert.alert('Success', 'Email verified successfully.', [
            { text: 'Continue', onPress: () => router.replace('/(tabs)') },
          ]);
        } else {
          setLoading(false);
          setError('OTP code is incorrect.');
        }
      } else {
        setLoading(false);
        setError('No verification data found.');
      }
    } catch (err: any) {
      setLoading(false);
      setError(err?.message || 'An error occurred while verifying the email.');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={true}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/login')}>
          <Ionicons name="arrow-back" size={22} color={theme.textSecondary} />
          <Text style={[styles.backText, { color: theme.textSecondary }]}>Back to login</Text>
        </TouchableOpacity>

        <View style={[
          styles.card,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
          <View style={styles.iconBadge}>
            <Ionicons name="shield-checkmark" size={32} color="#087ea4" />
          </View>

          <Text style={[styles.title, { color: theme.text }]}>Security Verification</Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            We have sent a 6-digit OTP code to{'\n'}
            <Text style={[styles.emailHighlight, { color: theme.text }]}>{email || 'email'}</Text>
          </Text>

          <TextInput
            style={[
              styles.otpInput,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            value={otp}
            onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, ''))}
            placeholder="••••••"
            placeholderTextColor="#cbd5e1"
            keyboardType="number-pad"
            maxLength={6}
            textContentType="oneTimeCode"
            autoFocus
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleVerify}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Verify Email</Text>
            )}
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: theme.textSecondary }]}>
              Haven&apos;t received the code?{' '}
            </Text>
            <TouchableOpacity
              onPress={handleResend}
              disabled={resending || loading}
              accessibilityRole="button"
            >
              <Text style={styles.linkText}>{resending ? 'Sending...' : 'Resend Code'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f6f8fa',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155',
  },
  card: {
    backgroundColor: '#ffffff',
    padding: 28,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  subtitle: {
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emailHighlight: {
    fontWeight: '700',
    color: '#0f172a',
  },
  otpInput: {
    width: '100%',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: 26,
    letterSpacing: 10,
    textAlign: 'center',
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 16,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 14,
  },
  button: {
    width: '100%',
    paddingVertical: 14,
    backgroundColor: '#087ea4',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    marginTop: 22,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: '#64748b',
  },
  linkText: {
    fontSize: 14,
    color: '#087ea4',
    fontWeight: '600',
  },
});
