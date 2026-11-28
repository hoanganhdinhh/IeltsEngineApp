import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updateProfile,
  updatePassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../../firebaseConfig';
import { THEME_STORAGE_KEY, type ThemeMode } from '../../constants/theme';
import { useTheme } from '../../hooks/use-theme';
import { setAppColorScheme } from '../../hooks/use-color-scheme';

type AppLanguage = 'en' | 'vi';

const LANGUAGE_STORAGE_KEY = '@ieltsfinal/settings-language';

export default function SettingsScreen() {
  const user = auth.currentUser;
  const theme = useTheme();

  // State hiển thị & chỉnh sửa thông tin
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>('en');
  const [languageReady, setLanguageReady] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [savingTheme, setSavingTheme] = useState(false);
  const [themePickerVisible, setThemePickerVisible] = useState(false);
  const [logoutConfirmationVisible, setLogoutConfirmationVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const currentUser = auth.currentUser;

    const loadProfileName = async () => {
      if (!currentUser) return;

      try {
        const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
        const profileName = snapshot.data()?.name;

        if (isMounted && typeof profileName === 'string' && profileName.trim()) {
          setDisplayName(profileName.trim());
        }
      } catch (error) {
        console.error('Error loading profile name:', error);
        if (isMounted) {
          Alert.alert('Error', 'Could not load your profile name.');
        }
      }
    };

    void loadProfileName();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadLanguage = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (isMounted && (savedLanguage === 'en' || savedLanguage === 'vi')) {
          setLanguage(savedLanguage);
        }
      } catch (error) {
        console.error('Error loading language preference:', error);
        Alert.alert('Error', 'Could not load your language preference.');
      } finally {
        if (isMounted) {
          setLanguageReady(true);
        }
      }
    };

    const loadThemeMode = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (
          isMounted &&
          (savedTheme === 'system' || savedTheme === 'light' || savedTheme === 'dark')
        ) {
          setThemeMode(savedTheme);
        }
      } catch (error) {
        console.error('Error loading appearance preference:', error);
        Alert.alert('Error', 'Could not load your appearance preference.');
      }
    };

    void loadLanguage();
    void loadThemeMode();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSelectLanguage = async (selectedLanguage: AppLanguage) => {
    setSavingLanguage(true);
    try {
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, selectedLanguage);
      setLanguage(selectedLanguage);
      setLanguagePickerVisible(false);
    } catch (error) {
      console.error('Error saving language preference:', error);
      Alert.alert('Error', 'Could not save your language preference.');
    } finally {
      setSavingLanguage(false);
    }
  };

  const handleSelectThemeMode = async (selectedMode: ThemeMode) => {
    setSavingTheme(true);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, selectedMode);
      setAppColorScheme(selectedMode);
      setThemeMode(selectedMode);
      setThemePickerVisible(false);
    } catch (error) {
      console.error('Error saving appearance preference:', error);
      Alert.alert('Error', 'Could not save your appearance preference.');
    } finally {
      setSavingTheme(false);
    }
  };

  const handleOpenSystemSettings = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Unavailable', 'System app settings are available on a mobile device.');
      return;
    }

    try {
      await Linking.openSettings();
    } catch (error) {
      console.error('Error opening system settings:', error);
      Alert.alert('Error', 'Could not open this app’s system settings.');
    }
  };

  // 1. Cập nhật tên hiển thị trên Firebase
  const handleUpdateProfile = async () => {
    if (!displayName.trim()) {
      Alert.alert('Error', 'Full name cannot be empty.');
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      Alert.alert('Session expired', 'Please sign in again to update your profile.');
      return;
    }

    setSavingProfile(true);
    try {
      const trimmedName = displayName.trim();
      await updateProfile(currentUser, {
        displayName: trimmedName,
      });
      await setDoc(
        doc(db, 'users', currentUser.uid),
        { name: trimmedName },
        { merge: true }
      );
      setDisplayName(trimmedName);
      Alert.alert('Success', 'Account information has been updated.');
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Could not update profile at this time.');
    } finally {
      setSavingProfile(false);
    }
  };

  // 2. Đổi mật khẩu mới
  const handleChangePassword = async () => {
    if (!currentPassword) {
      Alert.alert('Missing Password', 'Enter your current password to continue.');
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert('Weak Password', 'New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Confirm password does not match the new password.');
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      Alert.alert('Session expired', 'Please sign in again to change your password.');
      return;
    }

    if (!currentUser.email) {
      Alert.alert('Unavailable', 'This account does not have an email address for password verification.');
      return;
    }

    if (!currentUser.providerData.some((provider) => provider.providerId === 'password')) {
      Alert.alert('Unavailable', 'This account is not configured to sign in with a password.');
      return;
    }

    setSavingPassword(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Success', 'New password has been set.');
    } catch (error) {
      console.error('Error changing password:', error);
      const errorCode =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof error.code === 'string'
          ? error.code
          : null;

      if (
        errorCode === 'auth/wrong-password' ||
        errorCode === 'auth/invalid-credential' ||
        errorCode === 'auth/invalid-login-credentials'
      ) {
        Alert.alert('Incorrect Password', 'Your current password is incorrect.');
      } else if (errorCode === 'auth/requires-recent-login') {
        Alert.alert(
          'Security Notice',
          'For security reasons, you need to sign out and sign in again before changing your password.'
        );
      } else {
        Alert.alert('Error', 'Could not change password. Please try again.');
      }
    } finally {
      setSavingPassword(false);
    }
  };

  // 3. Đăng xuất tài khoản
  const handleLogout = () => {
    setLogoutError(null);
    setLogoutConfirmationVisible(true);
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await signOut(auth);
      setLogoutConfirmationVisible(false);
    } catch (error) {
      console.error('Error logging out:', error);
      setLogoutError('Could not log out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  };

  const avatarLetter = (displayName.trim() || user?.email || 'U').charAt(0).toUpperCase();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]}>
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={[styles.container, { backgroundColor: theme.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageHeader}>
          {/* <Text style={styles.eyebrow}>YOUR ACCOUNT</Text> */}
          <Text style={[styles.header, { color: theme.text }]}>Settings</Text>
          {/* <Text style={styles.subtitle}>Manage your profile and account security.</Text> */}
        </View>

        <View style={styles.profileCard}>
          <View style={styles.profileTopRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{avatarLetter}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.userNameText} numberOfLines={1}>
                {displayName.trim() || 'Welcome back'}
              </Text>
              <Text style={styles.userEmailText} numberOfLines={1}>
                {user?.email || 'No email address'}
              </Text>
            </View>
          </View>

          <View style={styles.profileFooter}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>IELTS LEARNER</Text>
            <Text style={styles.userIdText}>ID {user?.uid?.slice(0, 8) || '—'}</Text>
          </View>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.sectionHeading}>
            {/* <View style={styles.sectionNumber}>
              <Text style={styles.sectionNumberText}>01</Text>
            </View> */}
            <View style={styles.sectionHeadingText}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Personal information</Text>
              <Text style={[styles.sectionDescription, { color: theme.textSecondary }]}>Keep your profile up to date.</Text>
            </View>
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>EMAIL ADDRESS</Text>
          <TextInput
            style={[
              styles.input,
              styles.disabledInput,
              { backgroundColor: theme.backgroundSelected, borderColor: theme.border, color: theme.textSecondary },
            ]}
            value={user?.email || 'No email address'}
            editable={false}
            accessibilityLabel="Email address"
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>FULL NAME</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            placeholder="Enter your full name"
            placeholderTextColor="#94a3b8"
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
            returnKeyType="done"
            accessibilityLabel="Full name"
          />

          <TouchableOpacity
            style={[styles.primaryBtn, savingProfile && styles.btnDisabled]}
            onPress={handleUpdateProfile}
            disabled={savingProfile}
            activeOpacity={0.85}
          >
            {savingProfile ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Save Information</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.sectionHeading}>
            {/* <View style={[styles.sectionNumber, styles.securityNumber]}>
              <Text style={[styles.sectionNumberText, styles.securityNumberText]}>02</Text>
            </View> */}
            <View style={styles.sectionHeadingText}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Change password</Text>
              <Text style={[styles.sectionDescription, { color: theme.textSecondary }]}>Use at least 8 characters.</Text>
            </View>
          </View>

          <Text style={[styles.label, { color: theme.textSecondary }]}>CURRENT PASSWORD</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            placeholder="Enter your current password"
            placeholderTextColor="#94a3b8"
            secureTextEntry
            value={currentPassword}
            onChangeText={setCurrentPassword}
            textContentType="password"
            autoCapitalize="none"
            accessibilityLabel="Current password"
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>NEW PASSWORD</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            placeholder="Enter new password"
            placeholderTextColor="#94a3b8"
            secureTextEntry
            value={newPassword}
            onChangeText={setNewPassword}
            textContentType="newPassword"
            autoCapitalize="none"
            accessibilityLabel="New password"
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>CONFIRM NEW PASSWORD</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: theme.input, borderColor: theme.border, color: theme.text },
            ]}
            placeholder="Confirm your new password"
            placeholderTextColor="#94a3b8"
            secureTextEntry
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            textContentType="newPassword"
            autoCapitalize="none"
            accessibilityLabel="Confirm new password"
          />

          <TouchableOpacity
            style={[styles.secondaryBtn, savingPassword && styles.btnDisabled]}
            onPress={handleChangePassword}
            disabled={savingPassword}
            activeOpacity={0.85}
          >
            {savingPassword ? (
              <ActivityIndicator color="#17466a" />
            ) : (
              <Text style={styles.secondaryBtnText}>Update Password</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.sectionHeading}>
            {/* <View style={[styles.sectionNumber, styles.preferenceNumber]}>
              <Text style={[styles.sectionNumberText, styles.preferenceNumberText]}>03</Text>
            </View> */}
            <View style={styles.sectionHeadingText}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>App preferences</Text>
              <Text style={[styles.sectionDescription, { color: theme.textSecondary }]}>Personalize your app experience.</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setLanguagePickerVisible(true)}
            disabled={!languageReady || savingLanguage}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            {/* <View style={styles.menuBadge}>
              <Text style={styles.menuBadgeText}>
                {languageReady ? language.toUpperCase() : '…'}
              </Text>
            </View> */}
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: theme.text }]}>Language</Text>
              <Text style={[styles.menuSubtitle, { color: theme.textSecondary }]}>Choose your preferred language</Text>
            </View>
            <Text style={[styles.menuValue, { color: theme.textSecondary }]}>
              {languageReady ? (language === 'vi' ? 'Tiếng Việt' : 'English') : 'Loading'}
            </Text>
            <Text style={[styles.menuChevron, { color: theme.textSecondary }]}>›</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setThemePickerVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            {/* <View style={[styles.menuBadge, styles.appearanceBadge]}>
              <Text style={[styles.menuBadgeText, styles.appearanceBadgeText]}>Aa</Text>
            </View> */}
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: theme.text }]}>Appearance</Text>
              <Text style={[styles.menuSubtitle, { color: theme.textSecondary }]}>Choose your app theme</Text>
            </View>
            <Text style={[styles.menuValue, { color: theme.textSecondary }]}>
              {themeMode === 'system' ? 'System' : themeMode === 'light' ? 'Light' : 'Dark'}
            </Text>
            <Text style={[styles.menuChevron, { color: theme.textSecondary }]}>›</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />
          <View style={[styles.menuRow, styles.unavailableMenuRow]}>
            {/* <View style={[styles.menuBadge, styles.legalBadge]}>
              <Text style={[styles.menuBadgeText, styles.legalBadgeText]}>P</Text>
            </View> */}
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: theme.text } ]}>Privacy Policy</Text>
              <Text style={[styles.menuSubtitle, { color: theme.textSecondary }]}>Official link not added yet</Text>
            </View>
            <Text style={styles.pendingLabel}>COMING SOON</Text>
          </View>

          <View style={styles.menuDivider} />
          <View style={[styles.menuRow, styles.unavailableMenuRow]}>
            {/* <View style={[styles.menuBadge, styles.legalBadge]}>
              <Text style={[styles.menuBadgeText, styles.legalBadgeText]}>T</Text>
            </View> */}
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: theme.text }]}>Terms of Service</Text>
              <Text style={[styles.menuSubtitle, { color: theme.textSecondary }]}>Official link not added yet</Text>
            </View>
            <Text style={styles.pendingLabel}>COMING SOON</Text>
          </View>

          <View style={styles.menuDivider} />
          <TouchableOpacity
            style={styles.menuRow}
            onPress={handleOpenSystemSettings}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            {/* <View style={[styles.menuBadge, styles.systemBadge]}>
              <Text style={[styles.menuBadgeText, styles.systemBadgeText]}>OS</Text>
            </View> */}
            <View style={styles.menuCopy}>
              <Text style={[styles.menuTitle, { color: theme.text }]}>System Settings</Text>
              <Text style={[styles.menuSubtitle, { color: theme.textSecondary }]}>Open device permissions and app controls</Text>
            </View>
            <Text style={[styles.menuChevron, { color: theme.textSecondary }]}>›</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
          onPress={handleLogout}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Text style={styles.logoutBtnText}>Log out</Text>
        </TouchableOpacity>
        <Text style={[styles.footerText, { color: theme.textSecondary }]}>Your learning journey, at your pace.</Text>

        <Modal
          visible={languagePickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setLanguagePickerVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              onPress={() => setLanguagePickerVisible(false)}
              activeOpacity={1}
              accessibilityLabel="Close language selection"
            />
            <View style={[styles.languageModal, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Choose language</Text>
              <Text style={[styles.modalDescription, { color: theme.textSecondary }]}>
                Your preference will be saved on this device.
              </Text>

              {(['en', 'vi'] as const).map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.languageOption,
                    { backgroundColor: theme.input, borderColor: theme.border },
                    language === option && styles.selectedLanguageOption,
                  ]}
                  onPress={() => void handleSelectLanguage(option)}
                  disabled={savingLanguage}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: language === option, disabled: savingLanguage }}
                >
                  <View
                    style={[
                      styles.languageOptionBadge,
                      language === option && styles.selectedLanguageOptionBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.languageOptionBadgeText,
                        language === option && styles.selectedLanguageOptionBadgeText,
                      ]}
                    >
                      {option.toUpperCase()}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.languageOptionText,
                      { color: theme.text },
                      language === option && styles.selectedLanguageOptionText,
                    ]}
                  >
                    {option === 'vi' ? 'Tiếng Việt' : 'English'}
                  </Text>
                  {savingLanguage && language !== option ? (
                    <ActivityIndicator size="small" color="#17466a" />
                  ) : (
                    <Text style={styles.languageCheck}>
                      {language === option ? '✓' : ''}
                    </Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Modal>

        <Modal
          visible={themePickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setThemePickerVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              onPress={() => setThemePickerVisible(false)}
              activeOpacity={1}
              accessibilityLabel="Close appearance selection"
            />
            <View style={[styles.languageModal, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Appearance</Text>
              <Text style={[styles.modalDescription, { color: theme.textSecondary }]}>
                Choose how the app looks on this device.
              </Text>

              {([
                { value: 'system', label: 'Use device settings', badge: 'AUTO' },
                { value: 'light', label: 'Light', badge: 'L' },
                { value: 'dark', label: 'Dark', badge: 'D' },
              ] as const).map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.languageOption,
                    { backgroundColor: theme.input, borderColor: theme.border },
                    themeMode === option.value && styles.selectedLanguageOption,
                  ]}
                  onPress={() => void handleSelectThemeMode(option.value)}
                  disabled={savingTheme}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: themeMode === option.value,
                    disabled: savingTheme,
                  }}
                >
                  <View
                    style={[
                      styles.languageOptionBadge,
                      themeMode === option.value && styles.selectedLanguageOptionBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.languageOptionBadgeText,
                        themeMode === option.value && styles.selectedLanguageOptionBadgeText,
                      ]}
                    >
                      {option.badge}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.languageOptionText,
                      { color: theme.text },
                      themeMode === option.value && styles.selectedLanguageOptionText,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {savingTheme && themeMode !== option.value ? (
                    <ActivityIndicator size="small" color="#17466a" />
                  ) : (
                    <Text style={styles.languageCheck}>
                      {themeMode === option.value ? '✓' : ''}
                    </Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Modal>

        <Modal
          visible={logoutConfirmationVisible}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (!loggingOut) setLogoutConfirmationVisible(false);
          }}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              onPress={() => setLogoutConfirmationVisible(false)}
              disabled={loggingOut}
              activeOpacity={1}
              accessibilityLabel="Cancel logout"
            />
            <View
              style={[styles.languageModal, { backgroundColor: theme.backgroundElement }]}
              accessibilityViewIsModal
            >
              <Text style={[styles.modalTitle, { color: theme.text }]}>Log out?</Text>
              <Text style={[styles.modalDescription, { color: theme.textSecondary }]}>
                Are you sure you want to log out of your account?
              </Text>
              {logoutError ? (
                <Text style={styles.logoutErrorText}>{logoutError}</Text>
              ) : null}
              <View style={styles.logoutModalActions}>
                <TouchableOpacity
                  style={[styles.logoutModalButton, { backgroundColor: theme.input }]}
                  onPress={() => setLogoutConfirmationVisible(false)}
                  disabled={loggingOut}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={[styles.logoutModalButtonText, { color: theme.text }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.logoutModalButton, styles.logoutConfirmButton]}
                  onPress={() => void handleConfirmLogout()}
                  disabled={loggingOut}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  {loggingOut ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={[styles.logoutModalButtonText, styles.logoutConfirmText]}>
                      Log out
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f3f6fa',
  },
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 38,
  },
  pageHeader: {
    marginBottom: 20,
  },
  eyebrow: {
    color: '#52738d',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 5,
  },
  header: {
    fontSize: 30,
    fontWeight: '800',
    color: '#122b40',
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 5,
    color: '#718296',
    fontSize: 14,
  },
  profileCard: {
    backgroundColor: '#173e5a',
    padding: 18,
    borderRadius: 20,
    marginBottom: 18,
    shadowColor: '#163750',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.13,
    shadowRadius: 12,
    elevation: 4,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: '#d9edf7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 25,
    fontWeight: '800',
    color: '#17466a',
  },
  profileInfo: {
    flex: 1,
  },
  userNameText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  userEmailText: {
    fontSize: 14,
    color: '#c4d5e0',
  },
  profileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
    marginTop: 16,
    paddingTop: 13,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#73d6b3',
    marginRight: 7,
  },
  statusText: {
    color: '#d4e4ed',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  userIdText: {
    color: '#a9c1d0',
    fontSize: 11,
    marginLeft: 'auto',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 18,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e7edf2',
    shadowColor: '#173e5a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 19,
  },
  sectionNumber: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e9f2f8',
    marginRight: 11,
  },
  sectionNumberText: {
    color: '#17466a',
    fontWeight: '800',
    fontSize: 12,
  },
  securityNumber: {
    backgroundColor: '#e9f5f1',
  },
  securityNumberText: {
    color: '#28745f',
  },
  preferenceNumber: {
    backgroundColor: '#f5f0e5',
  },
  preferenceNumberText: {
    color: '#93713c',
  },
  sectionHeadingText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#18364e',
  },
  sectionDescription: {
    color: '#8291a0',
    fontSize: 12,
    marginTop: 3,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingVertical: 8,
  },
  unavailableMenuRow: {
    opacity: 0.62,
  },
  menuBadge: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e9f2f8',
    marginRight: 11,
  },
  menuBadgeText: {
    color: '#17466a',
    fontSize: 11,
    fontWeight: '800',
  },
  legalBadge: {
    backgroundColor: '#f3eef8',
  },
  legalBadgeText: {
    color: '#73558c',
  },
  appearanceBadge: {
    backgroundColor: '#f5f0e5',
  },
  appearanceBadgeText: {
    color: '#93713c',
  },
  systemBadge: {
    backgroundColor: '#e9f5f1',
  },
  systemBadgeText: {
    color: '#28745f',
  },
  menuCopy: {
    flex: 1,
    marginRight: 6,
  },
  menuTitle: {
    color: '#18364e',
    fontSize: 13,
    fontWeight: '700',
  },
  menuSubtitle: {
    color: '#8291a0',
    fontSize: 10,
    marginTop: 3,
  },
  menuValue: {
    color: '#52738d',
    fontSize: 11,
    fontWeight: '600',
  },
  menuChevron: {
    color: '#98a7b3',
    fontSize: 24,
    marginLeft: 8,
    marginTop: -3,
  },
  pendingLabel: {
    color: '#977d59',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e9eef2',
    marginLeft: 49,
  },
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(13, 35, 51, 0.48)',
  },
  languageModal: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#102d42',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 8,
  },
  modalTitle: {
    color: '#18364e',
    fontSize: 20,
    fontWeight: '800',
  },
  modalDescription: {
    color: '#8291a0',
    fontSize: 12,
    marginTop: 5,
    marginBottom: 8,
  },
  languageOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#edf1f4',
    backgroundColor: '#f8fafb',
  },
  selectedLanguageOption: {
    borderColor: '#bad1e0',
    backgroundColor: '#edf5fa',
  },
  languageOptionBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e9eef2',
    marginRight: 11,
  },
  selectedLanguageOptionBadge: {
    backgroundColor: '#d8eaf4',
  },
  languageOptionBadgeText: {
    color: '#718296',
    fontSize: 11,
    fontWeight: '800',
  },
  selectedLanguageOptionBadgeText: {
    color: '#17466a',
  },
  languageOptionText: {
    flex: 1,
    color: '#42586a',
    fontSize: 14,
    fontWeight: '600',
  },
  selectedLanguageOptionText: {
    color: '#17466a',
    fontWeight: '700',
  },
  languageCheck: {
    color: '#28745f',
    fontSize: 18,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#738393',
    marginBottom: 7,
  },
  input: {
    backgroundColor: '#f7f9fb',
    borderWidth: 1,
    borderColor: '#e4eaf0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    color: '#18364e',
    marginBottom: 16,
  },
  disabledInput: {
    backgroundColor: '#f0f3f6',
    color: '#81909e',
    borderColor: '#edf0f3',
  },
  primaryBtn: {
    backgroundColor: '#17466a',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 1,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryBtn: {
    backgroundColor: '#edf6f3',
    borderWidth: 1,
    borderColor: '#d7ebe4',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#28745f',
    fontWeight: '700',
    fontSize: 14,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  logoutBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1.2,
    borderColor: '#f0d7d4',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 2,
  },
  logoutBtnText: {
    color: '#bd5048',
    fontWeight: '700',
    fontSize: 14,
  },
  logoutModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  logoutModalButton: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  logoutModalButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  logoutConfirmButton: {
    backgroundColor: '#bd5048',
  },
  logoutConfirmText: {
    color: '#ffffff',
  },
  logoutErrorText: {
    color: '#bd5048',
    fontSize: 13,
    lineHeight: 18,
  },
  footerText: {
    color: '#97a4b0',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 17,
  },
});
