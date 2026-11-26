import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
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

export default function VerifyOTPScreen() {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  // Nhận email và uid truyền từ màn hình đăng ký sang
  const { email, uid } = useLocalSearchParams<{ email?: string; uid?: string }>();

  const handleVerify = async () => {
    if (!uid) {
      setError('Thiếu dữ liệu phiên đăng ký. Vui lòng đăng ký lại.');
      return;
    }

    if (otp.trim().length < 6) {
      setError('Vui lòng nhập đủ 6 chữ số OTP.');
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
          setError('Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.');
          setLoading(false);
          return;
        }

        if (String(data.otp) === otp.trim()) {
          // Cập nhật trạng thái verified trong bảng users thành true
          await updateDoc(doc(db, 'users', String(uid)), { verified: true });

          setLoading(false);
          Alert.alert('Thành công', 'Xác minh email thành công! Bạn có thể đăng nhập ngay bây giờ.', [
            { text: 'Đăng nhập', onPress: () => router.replace('/login') },
          ]);
        } else {
          setLoading(false);
          setError('Mã OTP không chính xác.');
        }
      } else {
        setLoading(false);
        setError('Không tìm thấy dữ liệu xác minh.');
      }
    } catch (err: any) {
      setLoading(false);
      setError(err?.message || 'Đã xảy ra lỗi khi xác minh.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={true}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color="#334155" />
          <Text style={styles.backText}>Quay lại</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <View style={styles.iconBadge}>
            <Ionicons name="shield-checkmark" size={32} color="#087ea4" />
          </View>

          <Text style={styles.title}>Security Verification</Text>
          <Text style={styles.subtitle}>
            Chúng tôi đã gửi mã OTP gồm 6 chữ số tới{'\n'}
            <Text style={styles.emailHighlight}>{email || 'email của bạn'}</Text>
          </Text>

          <TextInput
            style={styles.otpInput}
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
            <Text style={styles.footerText}>Chưa nhận được mã? </Text>
            <TouchableOpacity onPress={() => Alert.alert('Thông báo', 'Đã gửi lại mã OTP!')}>
              <Text style={styles.linkText}>Gửi lại mã</Text>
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
