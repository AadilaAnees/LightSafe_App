import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../theme/colors';

/**
 * E5 - Let us try that again
 * Shown when user taps "Having trouble?" on S3 (NIC verification).
 */
export default function VerificationRetryScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const handleRetake = () => {
    navigation.goBack();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 16, 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.kicker}>LIGHTSAFE / VERIFICATION</Text>
        <Text style={styles.title}>Let us try that again</Text>
        <Text style={styles.subtitle}>
          The identity photo was too unclear to verify.
        </Text>

        {/* Card 1 */}
        <View style={styles.infoCard}>
          <Text style={styles.cardTitle}>Use brighter light.</Text>
          <Text style={styles.cardBody}>
            Keep every NIC corner in the frame and avoid glare.
          </Text>
        </View>

        {/* Card 2 */}
        <View style={styles.infoCard}>
          <Text style={styles.cardTitle}>Your progress is saved</Text>
          <Text style={styles.cardBody}>
            You do not need to start from the beginning.
          </Text>
        </View>

        <View style={{ flex: 1, minHeight: 40 }} />

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={handleRetake}
          >
            <Text style={styles.primaryBtnText}>Retake photo</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
    marginBottom: 22,
    lineHeight: 20,
  },
  infoCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 6,
  },
  cardBody: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 20,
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
});
