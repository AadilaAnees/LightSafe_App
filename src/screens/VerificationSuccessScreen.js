import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../services/firebase';
import colors from '../theme/colors';

export default function VerificationSuccessScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { email, password, phone, nic } = route?.params || {};
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !db || !email || !password) return;

    let cancelled = false;
    (async () => {
      setSavingAccount(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (!cancelled && cred?.user?.uid) {
          await setDoc(
            doc(db, 'users', cred.user.uid),
            {
              email,
              phone: phone || '',
              nic: nic || '',
              verified: true,
              createdAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      } catch (err) {
        // Ignore if email already exists during repeated testing
        console.warn('Account registration sync notice:', err.message);
      } finally {
        if (!cancelled) setSavingAccount(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [email, password, phone, nic]);

  const handleGoHome = () => {
    navigation.replace('MainTabs');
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
        <Text style={styles.kicker}>LIGHTSAFE / VERIFIED</Text>

        <Text style={styles.title}>You are verified</Text>
        <Text style={styles.subtitle}>
          Welcome, sister. You are ready to request or offer help.
        </Text>

        <View style={styles.graphicContainer}>
          <View style={styles.checkCircle}>
            <Svg width={46} height={46} viewBox="0 0 24 24" fill="none">
              <Path
                d="M 4 12 L 9.5 17.5 L 20 6.5"
                stroke={colors.nearBlack}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
        </View>

        <View style={styles.calloutCard}>
          <Text style={styles.calloutTitle}>Your identity stays private.</Text>
          <Text style={styles.calloutBody}>
            Choose when you are available to help.{'\n'}
            Request help whenever you need it.
          </Text>
        </View>

        <View style={{ flex: 1, minHeight: 40 }} />

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={handleGoHome}
            disabled={savingAccount}
          >
            {savingAccount ? (
              <ActivityIndicator color={colors.nearBlack} />
            ) : (
              <Text style={styles.primaryBtnText}>Go to Home</Text>
            )}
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
    marginBottom: 24,
    lineHeight: 20,
  },
  graphicContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 24,
  },
  checkCircle: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: colors.brandPink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  calloutCard: {
    backgroundColor: colors.palePink,
    borderRadius: 20,
    padding: 22,
    marginVertical: 12,
  },
  calloutTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 10,
  },
  calloutBody: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 22,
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
