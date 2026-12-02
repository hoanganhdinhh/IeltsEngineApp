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
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react-native';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithCredential,
} from 'firebase/auth';
import { auth } from '../../firebaseConfig';
import { REQUIRE_EMAIL_VERIFICATION } from '../constants/auth';
import { sendVerificationOtp } from '../services/otp';
import { Fonts } from '../constants/theme';
import { useTheme } from '../hooks/use-theme';

// Bắt buộc gọi dòng này để tự động đóng cửa sổ trình duyệt sau khi đăng nhập xong
WebBrowser.maybeCompleteAuthSession();

type GoogleClientIds = {
  webClientId: string | undefined;
  iosClientId: string | undefined;
  androidClientId: string | undefined;
};

function GoogleSignInButton({
  clientIds,
  disabled,
  onLoadingChange,
  onIdToken,
}: {
  clientIds: GoogleClientIds;
  disabled: boolean;
  onLoadingChange: (loading: boolean) => void;
  onIdToken: (idToken: string) => Promise<void>;
}) {
  const theme = useTheme();
  const [request, , promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: clientIds.webClientId,
    iosClientId: clientIds.iosClientId,
    androidClientId: clientIds.androidClientId,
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
        disabled && styles.buttonDisabled,
      ]}
      disabled={!request || disabled}
      onPress={handlePress}
      activeOpacity={0.78}
    >
      <View style={styles.googleMark}>
        <Text style={styles.googleMarkText}>G</Text>
      </View>
      <Text style={[styles.googleBtnText, { color: theme.text }]}>
        Continue with Google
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
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const googleClientIds: GoogleClientIds = {
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  };
  const activeGoogleClientId =
    Platform.OS === 'ios'
      ? googleClientIds.iosClientId
      : Platform.OS === 'android'
        ? googleClientIds.androidClientId
        : googleClientIds.webClientId;
  const activeGoogleClientEnvName =
    Platform.OS === 'ios'
      ? 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID'
      : Platform.OS === 'android'
        ? 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'
        : 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID';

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
        if (REQUIRE_EMAIL_VERIFICATION) {
          let sendFailed = false;
          try {
            await sendVerificationOtp(
              userCredential.user.uid,
              userCredential.user.email ?? email.trim()
            );
          } catch (error) {
            console.error('Failed to send verification OTP:', error);
            sendFailed = true;
          }

          router.replace({
            pathname: '/verifyotp',
            params: {
              email: userCredential.user.email ?? email.trim(),
              uid: userCredential.user.uid,
              sendFailed: sendFailed ? 'true' : 'false',
            },
          });
        } else {
          router.replace('/(tabs)');
        }
        return;
      }

      await signInWithEmailAndPassword(auth, email.trim(), password);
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.page}>
            <View style={styles.brandRow}>
              <View
                style={[
                  styles.brandMark,
                  { backgroundColor: theme.primary },
                ]}
              >
                <BookOpen size={27} color={theme.backgroundElement} strokeWidth={2.2} />
              </View>
              <View>
                <Text style={[styles.brandName, { color: theme.text }]}>IELTS ENGINE</Text>
                <Text style={[styles.brandEyebrow, { color: theme.textSecondary }]}>
                  YOUR STUDY COMPANION
                </Text>
              </View>
            </View>

            <View style={styles.hero}>
              <View style={[styles.heroPill, { backgroundColor: theme.backgroundSelected }]}>
                <Sparkles size={14} color={theme.primary} />
                <Text style={[styles.heroPillText, { color: theme.primary }]}>
                  PRACTICE WITH PURPOSE
                </Text>
              </View>
              <Text style={[styles.title, { color: theme.text }]}>
                {isRegister ? 'Your IELTS journey starts here.' : 'Welcome back.'}
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                {isRegister
                  ? 'Create an account and make every practice session count.'
                  : 'Pick up where you left off and keep moving toward your goal.'}
              </Text>
            </View>

            <View
              style={[
                styles.card,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            >
              <View style={[styles.modeSwitch, { backgroundColor: theme.input }]}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: !isRegister }}
                  style={[
                    styles.modeOption,
                    !isRegister && [
                      styles.modeOptionActive,
                      { backgroundColor: theme.backgroundElement },
                    ],
                  ]}
                  onPress={() => setIsRegister(false)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.modeText,
                      { color: !isRegister ? theme.text : theme.textSecondary },
                    ]}
                  >
                    Sign in
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: isRegister }}
                  style={[
                    styles.modeOption,
                    isRegister && [
                      styles.modeOptionActive,
                      { backgroundColor: theme.backgroundElement },
                    ],
                  ]}
                  onPress={() => setIsRegister(true)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.modeText,
                      { color: isRegister ? theme.text : theme.textSecondary },
                    ]}
                  >
                    Create account
                  </Text>
                </TouchableOpacity>
              </View>

              {isRegister && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: theme.text }]}>Full name</Text>
                  <View
                    style={[
                      styles.inputShell,
                      {
                        backgroundColor: theme.input,
                        borderColor: focusedField === 'name' ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <User size={18} color={theme.textSecondary} />
                    <TextInput
                      style={[styles.input, { color: theme.text }]}
                      placeholder="Your name"
                      placeholderTextColor={theme.textSecondary}
                      value={fullName}
                      onChangeText={setFullName}
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField(null)}
                      editable={!loading}
                      returnKeyType="next"
                    />
                  </View>
                </View>
              )}

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: theme.text }]}>Email address</Text>
                <View
                  style={[
                    styles.inputShell,
                    {
                      backgroundColor: theme.input,
                      borderColor: focusedField === 'email' ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Mail size={18} color={theme.textSecondary} />
                  <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder="you@example.com"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    editable={!loading}
                    returnKeyType="next"
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: theme.text }]}>Password</Text>
                <View
                  style={[
                    styles.inputShell,
                    {
                      backgroundColor: theme.input,
                      borderColor:
                        focusedField === 'password' ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Lock size={18} color={theme.textSecondary} />
                  <TextInput
                    style={[styles.input, { color: theme.text }]}
                    placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
                    placeholderTextColor={theme.textSecondary}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    editable={!loading}
                    returnKeyType="done"
                    onSubmitEditing={() => void handleFirebaseAuth()}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((visible) => !visible)}
                    hitSlop={8}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={theme.textSecondary} />
                    ) : (
                      <Eye size={18} color={theme.textSecondary} />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.submitBtn,
                  { backgroundColor: theme.primary },
                  loading && styles.buttonDisabled,
                ]}
                onPress={handleFirebaseAuth}
                disabled={loading}
                activeOpacity={0.84}
              >
                {loading ? (
                  <ActivityIndicator color={theme.backgroundElement} />
                ) : (
                  <>
                    <Text style={[styles.submitBtnText, { color: theme.backgroundElement }]}>
                      {isRegister ? 'Create my account' : 'Sign in'}
                    </Text>
                    <ArrowRight size={18} color={theme.backgroundElement} />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                <Text style={[styles.dividerText, { color: theme.textSecondary }]}>
                  OR CONTINUE WITH
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              </View>

              {!activeGoogleClientId ? (
                <View
                  style={[
                    styles.googleConfigNote,
                    { backgroundColor: theme.input, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.googleConfigText, { color: theme.textSecondary }]}>
                    Google sign-in needs {activeGoogleClientEnvName}. Configure it in
                    .env.local and restart Expo.
                  </Text>
                </View>
              ) : (
                <GoogleSignInButton
                  clientIds={googleClientIds}
                  disabled={loading}
                  onLoadingChange={setLoading}
                  onIdToken={handleGoogleIdToken}
                />
              )}
            </View>

            <Text style={[styles.footerNote, { color: theme.textSecondary }]}>
              Your learning progress, all in one place.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  page: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  brandEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginTop: 4,
  },
  hero: {
    marginTop: 30,
    marginBottom: 24,
  },
  heroPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginBottom: 14,
  },
  heroPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 9,
    maxWidth: 360,
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    shadowColor: '#122b40',
    shadowOpacity: 0.07,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
    gap: 17,
  },
  modeSwitch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    marginBottom: 2,
  },
  modeOption: {
    flex: 1,
    minHeight: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modeOptionActive: {
    shadowColor: '#122b40',
    shadowOpacity: 0.08,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  modeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  inputShell: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 13,
    fontSize: 15,
    fontFamily: Fonts.sans,
  },
  submitBtn: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 14,
    marginTop: 2,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  googleBtn: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
  },
  googleMark: {
    width: 23,
    height: 23,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  googleMarkText: {
    color: '#4285F4',
    fontSize: 14,
    fontWeight: '900',
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  googleConfigNote: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  googleConfigText: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 20,
  },
});
