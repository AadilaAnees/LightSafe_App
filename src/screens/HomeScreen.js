import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  ImageBackground,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import colors from '../theme/colors';
import { listenToPendingRequests } from '../services/requestService';
import { getUID } from '../services/firebase';

export default function HomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [availableToHelp, setAvailableToHelp] = useState(false);
  const [incomingRequest, setIncomingRequest] = useState(null);

  // Reset availability switch when returning to S6 Home
  useEffect(() => {
    const unsubFocus = navigation.addListener('focus', () => {
      setAvailableToHelp(false);
    });
    return unsubFocus;
  }, [navigation]);

  // Real-time listener for incoming nearby requests (works on Home just like earlier)
  useEffect(() => {
    const unsubscribe = listenToPendingRequests((docs) => {
      const myUid = getUID();
      const now = Date.now();
      const twoHoursAgo = now - 2 * 60 * 60 * 1000;

      const validNearby = docs.filter((req) => {
        if (!req.location) return false;
        if (req.requesterId === myUid) return false;
        if (req.createdAt?.toMillis && req.createdAt.toMillis() < twoHoursAgo) return false;
        return true;
      });

      if (validNearby.length > 0) {
        setIncomingRequest(validNearby[0]);
      } else {
        setIncomingRequest(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleOpenIncomingRequest = () => {
    if (!incomingRequest) return;
    const req = incomingRequest;
    setIncomingRequest(null);
    navigation.navigate('HelperFlow', { initialRequest: req });
  };

  return (
    <View style={[styles.screenContainer, { paddingTop: insets.top + 10 }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollInner,
          { paddingBottom: Math.max(insets.bottom + 90, 100) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Location Chip */}
        <View style={styles.locationChip}>
          <Ionicons name="location-sharp" size={15} color={colors.brandPink} />
          <Text style={styles.locationChipText}>Nearby · 1 km radius</Text>
        </View>

        {/* Good Morning Heading */}
        <Text style={styles.screenTitle}>Good morning</Text>
        <Text style={styles.screenSubtitle}>Help and care, right where you are.</Text>

        {/* Hero Card with Cafe & Pouch photo background */}
        <View style={styles.heroCardShadow}>
          <ImageBackground
            source={require('../../assets/home_hero_bg_darkened.png')}
            style={styles.heroCardBackground}
            imageStyle={{ borderRadius: 24 }}
            resizeMode="cover"
          >
            <View style={styles.heroCardContent}>
              <Text style={styles.heroCardTitle}>Need a sister nearby?</Text>
              <Text style={styles.heroCardSubtitle}>
                Get discreet help for a pad, pain relief, or washroom access.
              </Text>

              <TouchableOpacity
                style={styles.instantHelpBtn}
                activeOpacity={0.88}
                onPress={() => navigation.navigate('RequestFlow')}
              >
                <Text style={styles.instantHelpBtnText}>Instant Help</Text>
              </TouchableOpacity>
            </View>
          </ImageBackground>
        </View>

        {/* Verified Women Nearby Card */}
        <View style={styles.verifiedCard}>
          <Text style={styles.verifiedCardTitle}>Verified women nearby</Text>
          <Text style={styles.verifiedCardSubtitle}>
            Ready to help within your 1 km area
          </Text>
        </View>

        {/* Available to Help Toggle Card */}
        <TouchableOpacity
          style={styles.toggleCard}
          activeOpacity={0.85}
          onPress={() => {
            setAvailableToHelp(true);
            navigation.navigate('HelperFlow');
          }}
        >
          <Text style={styles.toggleLabel}>Available to help</Text>
          <Switch
            value={availableToHelp}
            onValueChange={(val) => {
              setAvailableToHelp(val);
              if (val) navigation.navigate('HelperFlow');
            }}
            trackColor={{ false: '#E7D6DF', true: colors.brandPink }}
            thumbColor={colors.white}
          />
        </TouchableOpacity>
        <Text style={styles.toggleFootnote}>
          You decide when you are available to help.
        </Text>

        {/* Incoming Help Request Modal for Volunteers */}
        {incomingRequest && (
          <View style={styles.incomingBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.incomingTitle}>Sister needs assistance nearby!</Text>
              <Text style={styles.incomingSub}>{incomingRequest.type}</Text>
            </View>
            <TouchableOpacity
              style={styles.incomingAcceptBtn}
              onPress={handleOpenIncomingRequest}
            >
              <Text style={styles.incomingAcceptText}>View</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollInner: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.nearBlack,
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  screenSubtitle: {
    fontSize: 14,
    color: colors.mutedText,
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 20,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.palePink,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  locationChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.nearBlack,
    marginLeft: 5,
  },
  heroCardShadow: {
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 18,
  },
  heroCardBackground: {
    width: '100%',
    minHeight: 250,
    borderRadius: 24,
  },
  heroCardContent: {
    padding: 22,
    backgroundColor: 'rgba(10, 14, 12, 0.45)',
    borderRadius: 24,
    minHeight: 250,
    justifyContent: 'space-between',
  },
  heroCardTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: -0.3,
    lineHeight: 32,
    width: '75%',
  },
  heroCardSubtitle: {
    fontSize: 14,
    color: '#E5E7EB',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 16,
    width: '80%',
  },
  instantHelpBtn: {
    backgroundColor: colors.brandPink,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  instantHelpBtnText: {
    color: colors.nearBlack,
    fontSize: 16,
    fontWeight: '700',
  },
  verifiedCard: {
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
    marginBottom: 14,
  },
  verifiedCardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.nearBlack,
  },
  verifiedCardSubtitle: {
    fontSize: 14,
    color: colors.mutedText,
    marginTop: 4,
  },
  toggleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  toggleFootnote: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 10,
    lineHeight: 18,
  },
  incomingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.palePink,
    padding: 16,
    borderRadius: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.brandPink,
  },
  incomingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  incomingSub: {
    fontSize: 12,
    color: colors.mutedText,
    marginTop: 2,
  },
  incomingAcceptBtn: {
    backgroundColor: colors.brandPink,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  incomingAcceptText: {
    color: colors.nearBlack,
    fontWeight: '700',
    fontSize: 13,
  },
});
