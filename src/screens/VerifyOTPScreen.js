import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../theme/colors';
import { validateNIC } from '../utils/validation';

export default function VerifyOTPScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const prevParams = route?.params || {};

  const [nic, setNic] = useState('');
  const [frontCaptured, setFrontCaptured] = useState(false);
  const [backCaptured, setBackCaptured] = useState(false);
  const [errors, setErrors] = useState({});

  const clearError = (field) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
  };

  const handleCaptureFront = () => {
    setFrontCaptured(true);
    clearError('capture');
    Alert.alert('NIC Front', 'NIC front captured successfully.');
  };

  const handleCaptureBack = () => {
    setBackCaptured(true);
    clearError('capture');
    Alert.alert('NIC Back', 'NIC back captured successfully.');
  };

  const handleContinue = () => {
    const newErrors = {};

    const nicCheck = validateNIC(nic);
    if (!nicCheck.valid) {
      newErrors.nic = nicCheck.error;
    }

    if (!frontCaptured || !backCaptured) {
      newErrors.capture = 'Please capture both the front and back of your NIC.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    navigation.navigate('FaceRecognition', {
      ...prevParams,
      nic: nicCheck.normalized,
    });
  };

  // Redirect to E5 - Let us try that again
  const handleHelp = () => {
    navigation.navigate('VerificationRetry');
  };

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
          <Text style={styles.kicker}>LIGHTSAFE / VERIFY ID</Text>

          <Text style={styles.title}>Confirm it is you</Text>
          <Text style={styles.subtitle}>
            We verify members to keep this a trusted space.
          </Text>

          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>STEP 2 OF 3</Text>
          </View>

          {/* NIC Number Input */}
          <Text style={styles.fieldLabel}>National ID (NIC) number</Text>
          <View style={[styles.inputCard, errors.nic && styles.inputCardError]}>
            <TextInput
              style={styles.textInput}
              autoCapitalize="characters"
              autoCorrect={false}
              value={nic}
              onChangeText={(val) => {
                setNic(val);
                clearError('nic');
              }}
              placeholder="12 digits or 9 digits + V/N (e.g. 981234567V)"
              placeholderTextColor={colors.mutedText}
            />
          </View>
          {errors.nic && <Text style={styles.errorText}>{errors.nic}</Text>}

          {/* NIC Front Card */}
          <TouchableOpacity
            style={[
              styles.captureCard,
              frontCaptured && styles.cardCaptured,
              errors.capture && !frontCaptured && styles.inputCardError,
            ]}
            activeOpacity={0.8}
            onPress={handleCaptureFront}
          >
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardLabel}>NIC front</Text>
              {frontCaptured && (
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              )}
            </View>
            <Text style={styles.cardAction}>
              {frontCaptured ? 'Captured — Tap to retake' : 'Tap to capture'}
            </Text>
            <Text style={styles.cardHint}>Use clear light and show all corners.</Text>
          </TouchableOpacity>

          {/* NIC Back Card */}
          <TouchableOpacity
            style={[
              styles.captureCard,
              backCaptured && styles.cardCaptured,
              errors.capture && !backCaptured && styles.inputCardError,
            ]}
            activeOpacity={0.8}
            onPress={handleCaptureBack}
          >
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardLabel}>NIC back</Text>
              {backCaptured && (
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              )}
            </View>
            <Text style={styles.cardAction}>
              {backCaptured ? 'Captured — Tap to retake' : 'Tap to capture'}
            </Text>
            <Text style={styles.cardHint}>Avoid glare and blurry photos.</Text>
          </TouchableOpacity>
          {errors.capture && <Text style={styles.errorText}>{errors.capture}</Text>}

          {/* Info Callout Card */}
          <View style={styles.infoCallout}>
            <Text style={styles.infoCalloutText}>
              Your NIC is used only to verify your account. Other members never see it.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 24 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={handleContinue}
            >
              <Text style={styles.primaryBtnText}>Continue to face check</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={handleHelp}
            >
              <Text style={styles.secondaryBtnText}>Having trouble?</Text>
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
    marginBottom: 14,
  },
  inputCardError: {
    borderColor: colors.error,
    borderWidth: 1.5,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: colors.nearBlack,
    padding: 0,
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: -6,
  },
  captureCard: {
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
    marginBottom: 14,
  },
  cardCaptured: {
    borderColor: colors.success,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  cardAction: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.nearBlack,
    marginTop: 8,
  },
  cardHint: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 4,
  },
  infoCallout: {
    backgroundColor: colors.palePink,
    borderRadius: 16,
    padding: 16,
    marginTop: 4,
    marginBottom: 18,
  },
  infoCalloutText: {
    fontSize: 13,
    color: colors.nearBlack,
    lineHeight: 19,
    fontWeight: '400',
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
