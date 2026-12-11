import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../theme/colors';
import { validateEmail, validatePhone, validateOTP } from '../utils/validation';

export default function RegisterDetailsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const otpInputRef = useRef(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [timer, setTimer] = useState(30);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const clearError = (field) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleContinue = () => {
    const newErrors = {};

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) newErrors.email = emailCheck.error;

    if (!password || password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }

    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) newErrors.phone = phoneCheck.error;

    const otpCheck = validateOTP(otpCode);
    if (!otpCheck.valid) newErrors.otp = otpCheck.error;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    navigation.navigate('VerifyOTP', {
      email: emailCheck.normalized,
      password,
      phone: phoneCheck.normalized,
    });
  };

  const otpDigits = Array.from({ length: 6 }, (_, i) => otpCode[i] || '');

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.kicker}>LIGHTSAFE / ACCOUNT</Text>

          <Text style={styles.title}>Your number, your space</Text>
          <Text style={styles.subtitle}>
            Enter your details and one-time code to keep your account secure.
          </Text>

          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>STEP 1 OF 3</Text>
          </View>

          {/* Email Field */}
          <Text style={styles.fieldLabel}>Email address</Text>
          <View style={[styles.inputCard, errors.email && styles.inputCardError]}>
            <TextInput
              style={styles.textInput}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                clearError('email');
              }}
              placeholder="name@gmail.com"
              placeholderTextColor={colors.mutedText}
            />
          </View>
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}

          {/* Password Field */}
          <Text style={styles.fieldLabel}>Create password</Text>
          <View style={[styles.inputCard, errors.password && styles.inputCardError]}>
            <TextInput
              style={styles.textInput}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={(val) => {
                setPassword(val);
                clearError('password');
              }}
              placeholder="Minimum 6 characters"
              placeholderTextColor={colors.mutedText}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.mutedText}
              />
            </TouchableOpacity>
          </View>
          {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}

          {/* Phone Field */}
          <Text style={styles.fieldLabel}>Phone number</Text>
          <View style={[styles.inputCard, errors.phone && styles.inputCardError]}>
            <TextInput
              style={styles.textInput}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(val) => {
                setPhone(val);
                clearError('phone');
              }}
              placeholder="0771234567 or +94 771234567"
              placeholderTextColor={colors.mutedText}
            />
          </View>
          {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}

          {/* Code Verification Card */}
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.codeCard, errors.otp && styles.inputCardError]}
            onPress={() => otpInputRef.current?.focus()}
          >
            <Text style={styles.codeCardTitle}>Enter your 6-digit code</Text>

            <View style={styles.codeSlotsRow}>
              {otpDigits.map((digit, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.codeSlot,
                    digit ? styles.codeSlotFilled : null,
                  ]}
                >
                  <Text style={styles.codeDigit}>{digit || '•'}</Text>
                </View>
              ))}
            </View>

            <TextInput
              ref={otpInputRef}
              value={otpCode}
              onChangeText={(val) => {
                const numeric = val.replace(/[^0-9]/g, '').slice(0, 6);
                setOtpCode(numeric);
                clearError('otp');
              }}
              keyboardType="number-pad"
              maxLength={6}
              style={styles.hiddenOtpInput}
            />

            <TouchableOpacity
              onPress={() => timer === 0 && setTimer(30)}
              disabled={timer > 0}
            >
              <Text style={styles.resendText}>
                {timer > 0
                  ? `Resend code in 00:${timer < 10 ? `0${timer}` : timer}`
                  : 'Resend code now'}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
          {errors.otp && <Text style={styles.errorText}>{errors.otp}</Text>}

          <Text style={styles.footnote}>
            Your phone number is never shared with another member.
          </Text>

          <View style={{ flex: 1, minHeight: 28 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={handleContinue}
            >
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.secondaryBtnText}>Back</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
    letterSpacing: 1,
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.nearBlack,
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 14,
    color: colors.mutedText,
    marginTop: 6,
    marginBottom: 14,
    lineHeight: 20,
  },
  stepBadge: {
    backgroundColor: colors.palePink,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginBottom: 18,
  },
  stepBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.nearBlack,
    letterSpacing: 0.6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 6,
    marginTop: 4,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    height: 50,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    marginBottom: 10,
  },
  inputCardError: {
    borderColor: colors.error,
    borderWidth: 1.5,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: colors.nearBlack,
    padding: 0,
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    fontWeight: '600',
    marginBottom: 10,
    marginTop: -4,
  },
  codeCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginTop: 6,
    marginBottom: 10,
  },
  codeCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 14,
  },
  codeSlotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  codeSlot: {
    width: 44,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeSlotFilled: {
    borderColor: colors.brandPink,
    backgroundColor: '#FFF5F9',
  },
  codeDigit: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  hiddenOtpInput: {
    position: 'absolute',
    opacity: 0,
    height: 1,
    width: 1,
  },
  resendText: {
    fontSize: 13,
    color: colors.mutedText,
    fontWeight: '500',
  },
  footnote: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 8,
    lineHeight: 18,
  },
  buttonContainer: {
    width: '100%',
    marginTop: 'auto',
  },
  primaryBtn: {
    backgroundColor: colors.brandPink,
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnText: {
    color: colors.nearBlack,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: colors.white,
    height: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: colors.nearBlack,
    fontSize: 16,
    fontWeight: '700',
  },
});
