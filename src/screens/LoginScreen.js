import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../services/firebase';
import { validateEmail } from '../utils/validation';
import colors from '../theme/colors';

function mapFirebaseAuthError(code) {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password. Please check your credentials.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return 'Unable to log in right now. Please try again.';
  }
}

export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    setErrorMsg('');

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.error);
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg('Please enter your password (at least 6 characters).');
      return;
    }

    if (!isFirebaseConfigured || !auth?.app) {
      Alert.alert(
        'Offline Mode',
        'Firebase is not configured. Please add your Firebase keys to .env.'
      );
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        emailCheck.normalized,
        password
      );

      if (db && cred?.user?.uid) {
        setDoc(
          doc(db, 'users', cred.user.uid),
          {
            email: cred.user.email,
            lastLoginAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
      }

      navigation.replace('MainTabs');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err?.code));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setErrorMsg('Enter your registered email address first to reset your password.');
      return;
    }

    try {
      if (isFirebaseConfigured && auth?.app) {
        await sendPasswordResetEmail(auth, emailCheck.normalized);
      }
      Alert.alert(
        'Reset Email Sent',
        `If an account exists for ${emailCheck.normalized}, a password reset link has been sent.`
      );
    } catch (err) {
      Alert.alert('Notice', mapFirebaseAuthError(err?.code));
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {navigation.canGoBack() && (
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={24} color={colors.nearBlack} />
            </TouchableOpacity>
          )}

          <View style={styles.content}>
            <Text style={styles.kicker}>LIGHTSAFE / ACCOUNT</Text>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.sub}>
              Log in to access your LightSafe safety network.
            </Text>

            <View style={styles.inputBox}>
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.mutedText}
                style={{ marginRight: 10 }}
              />
              <TextInput
                style={styles.input}
                placeholder="Email address (e.g. test1@gmail.com)"
                placeholderTextColor={colors.mutedText}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={(val) => {
                  setEmail(val);
                  if (errorMsg) setErrorMsg('');
                }}
              />
            </View>

            <View style={styles.inputBox}>
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.mutedText}
                style={{ marginRight: 10 }}
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={colors.mutedText}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={(val) => {
                  setPassword(val);
                  if (errorMsg) setErrorMsg('');
                }}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={colors.mutedText}
                />
              </TouchableOpacity>
            </View>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            <TouchableOpacity onPress={handleForgotPassword}>
              <Text style={styles.forgotTxt}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, loading && { opacity: 0.7 }]}
              onPress={handleLogin}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.nearBlack} />
              ) : (
                <Text style={styles.btnTxt}>Login</Text>
              )}
            </TouchableOpacity>

            <View style={styles.registerRow}>
              <Text style={{ color: colors.mutedText }}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('RegisterDetails')}>
                <Text style={styles.getStartedTxt}>Get Started</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { flexGrow: 1, paddingHorizontal: 25 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', marginBottom: 10 },
  content: { flex: 1, justifyContent: 'center', paddingBottom: 60 },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
    letterSpacing: 1,
    marginBottom: 8,
  },
  title: { fontSize: 28, fontWeight: '800', color: colors.nearBlack },
  sub: { fontSize: 14, color: colors.mutedText, marginBottom: 28, marginTop: 4 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 52,
    marginBottom: 14,
  },
  input: { flex: 1, color: colors.nearBlack, fontSize: 15 },
  errorText: {
    fontSize: 12,
    color: colors.error,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: -4,
  },
  forgotTxt: {
    alignSelf: 'flex-end',
    color: colors.brandPink,
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 25,
  },
  btn: {
    backgroundColor: colors.brandPink,
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnTxt: { color: colors.nearBlack, fontWeight: '700', fontSize: 16 },
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 25 },
  getStartedTxt: { color: colors.brandPink, fontWeight: '700' },
});
