import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithCredential,
} from 'firebase/auth';
import { auth } from '../../firebaseConfig';
import { useTheme } from '../hooks/use-theme';

// Bắt buộc gọi dòng này để tự động đóng cửa sổ trình duyệt sau khi đăng nhập xong
WebBrowser.maybeCompleteAuthSession();

function GoogleSignInButton({
  androidClientId,
  disabled,
  onLoadingChange,
  onIdToken,
}: {
  androidClientId: string | undefined;
  disabled: boolean;
  onLoadingChange: (loading: boolean) => void;
  onIdToken: (idToken: string) => Promise<void>;
}) {
  const theme = useTheme();
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: '109228339858-vg9ol961908j5j4bulelvekp9lqboppb.apps.googleusercontent.com',
    iosClientId: '109228339858-vg9ol961908j5j4bulelvekp9lqboppb.apps.googleusercontent.com',
    androidClientId: '109228339858-vg9ol961908j5j4bulelvekp9lqboppb.apps.googleusercontent.com',
  });

  const handlePress = async () => {
    if (!request || disabled) return;

    onLoadingChange(true);
    try {
      const result = await promptAsync();
      if (result.type === 'success') {
        await onIdToken(result.params.id_token);
      }
    } catch (error) {
      console.error('Error signing in with Google:', error);
      Alert.alert('Error', 'Could not authenticate with Google.');
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.googleBtn,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}
      disabled={!request || disabled}
      onPress={handlePress}
    >
      <Text style={[styles.googleBtnText, { color: theme.text }]}>
        G  Continue with Google
      </Text>
    </TouchableOpacity>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

  const handleGoogleIdToken = async (idToken: string) => {
    const credential = GoogleAuthProvider.credential(idToken);
    await signInWithCredential(auth, credential);
    router.replace('/');
  };

  // Đăng nhập / Đăng ký bằng Email & Mật khẩu
  const handleFirebaseAuth = async () => {
    if (!email.trim() || !password.trim() || (isRegister && !fullName.trim())) {
      Alert.alert('Error', 'Please fill in all required fields.');
      return;
    }

    if (password.length < 8) {
      Alert.alert('Weak Password', 'Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(userCredential.user, {
          displayName: fullName.trim(),
        });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      router.replace('/');
    } catch (error) {
      let message = 'An error occurred. Please try again.';
      const errorCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? error.code
          : undefined;
      if (errorCode === 'auth/email-already-in-use') {
        message = 'This email is already in use.';
      } else if (
        errorCode === 'auth/invalid-credential' ||
        errorCode === 'auth/wrong-password' ||
        errorCode === 'auth/user-not-found'
      ) {
        message = 'Invalid email or password.';
      }
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <Text style={[styles.logoText, { color: theme.primary }]}>IELTS Engine</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {isRegister ? 'Create your account to practice Writing & Speaking' : 'Login to continue practicing Writing & Speaking'}
        </Text>

        {isRegister && (
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>Full Name</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
              ]}
              placeholder="Dinh Nguyen Hoang Anh"
              placeholderTextColor="#94a3b8"
              value={fullName}
              onChangeText={setFullName}
            />
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Email</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            placeholder="example@gmail.com"
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: theme.text }]}>Password</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            placeholder="Minimum 8 characters"
            placeholderTextColor="#94a3b8"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {/* Nút Đăng nhập Email */}
        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleFirebaseAuth}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>
              {isRegister ? 'Create Account' : 'Login'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Dải phân cách HOẶC */}
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={[styles.dividerText, { color: theme.textSecondary }]}>OR</Text>
          <View style={styles.dividerLine} />
        </View>

        {Platform.OS === 'android' && !androidClientId ? (
          <Text style={[styles.googleConfigNote, { color: theme.textSecondary }]}>
            Google sign-in needs an Android OAuth client ID. Configure
            EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID to enable it.
          </Text>
        ) : (
          <GoogleSignInButton
            androidClientId={androidClientId}
            disabled={loading}
            onLoadingChange={setLoading}
            onIdToken={handleGoogleIdToken}
          />
        )}

        {/* Chuyển đổi Đăng nhập / Đăng ký */}
        <TouchableOpacity
          style={styles.switchBtn}
          onPress={() => setIsRegister(!isRegister)}
        >
          <Text style={[styles.switchText, { color: theme.primary }]}>
            {isRegister
              ? 'Already have an account? Login'
              : 'Don’t have an account? Register'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  logoText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2563eb',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
  },
  submitBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  submitBtnDisabled: {
    backgroundColor: '#93c5fd',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  dividerText: {
    marginHorizontal: 10,
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  googleBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  googleBtnText: {
    color: '#1e293b',
    fontSize: 15,
    fontWeight: '700',
  },
  googleConfigNote: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
  },
  switchBtn: {
    marginTop: 18,
    alignItems: 'center',
  },
  switchText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '600',
  },
});
