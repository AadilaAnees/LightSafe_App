import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import Svg, { Ellipse, Path, Line } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../theme/colors';

export default function FaceRecognitionScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const [verifying, setVerifying] = useState(false);

  const handleFinish = () => {
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      navigation.navigate('VerificationSuccess', route?.params || {});
    }, 1200);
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
        {/* Top Breadcrumb Kicker */}
        <Text style={styles.kicker}>LIGHTSAFE / FACE CHECK</Text>

        {/* Heading */}
        <Text style={styles.title}>A simple face check</Text>
        <Text style={styles.subtitle}>
          Follow the prompts on screen. This takes a moment.
        </Text>

        {/* Step Pill */}
        <View style={styles.stepBadge}>
          <Text style={styles.stepBadgeText}>STEP 3 OF 3</Text>
        </View>

        {/* Center Graphic */}
        <View style={styles.graphicContainer}>
          <View style={styles.outerCircle}>
            <View style={styles.innerCircle}>
              {verifying ? (
                <ActivityIndicator size="large" color={colors.brandPink} />
              ) : (
                <Svg width={120} height={120} viewBox="0 0 120 120">
                  {/* Vertical alignment guide */}
                  <Line
                    x1="60"
                    y1="10"
                    x2="60"
                    y2="20"
                    stroke="#A39A9F"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  <Line
                    x1="60"
                    y1="95"
                    x2="60"
                    y2="110"
                    stroke="#A39A9F"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  {/* Head ellipse */}
                  <Ellipse
                    cx="60"
                    cy="45"
                    rx="22"
                    ry="28"
                    stroke="#5B5259"
                    strokeWidth="2"
                    fill="none"
                  />
                  {/* Shoulders arc */}
                  <Path
                    d="M 28 95 C 32 72, 88 72, 92 95"
                    stroke="#5B5259"
                    strokeWidth="2"
                    fill="none"
                  />
                </Svg>
              )}
            </View>
          </View>
        </View>

        {/* Prompt Card */}
        <View style={styles.promptCard}>
          <Text style={styles.promptAction}>
            Look forward → Turn left → Smile
          </Text>
          <Text style={styles.promptNote}>
            Your photo is never shown to another member.
          </Text>
        </View>

        {/* Spacer */}
        <View style={{ flex: 1, minHeight: 30 }} />

        {/* Bottom Actions */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={handleFinish}
            disabled={verifying}
          >
            <Text style={styles.primaryBtnText}>
              {verifying ? "Verifying..." : "Finish verification"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            activeOpacity={0.85}
            onPress={() => navigation.goBack()}
            disabled={verifying}
          >
            <Text style={styles.secondaryBtnText}>Back</Text>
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
    marginBottom: 16,
    lineHeight: 20,
  },
  stepBadge: {
    backgroundColor: colors.palePink,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginBottom: 20,
  },
  stepBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.nearBlack,
    letterSpacing: 0.6,
  },
  graphicContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 18,
  },
  outerCircle: {
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.palePink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCircle: {
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: colors.white,
    borderWidth: 2.5,
    borderColor: colors.brandPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptCard: {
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
    marginTop: 10,
    marginBottom: 20,
  },
  promptAction: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 8,
  },
  promptNote: {
    fontSize: 13,
    color: colors.mutedText,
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
