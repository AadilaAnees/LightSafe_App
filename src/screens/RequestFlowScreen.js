import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  TextInput,
  Platform,
  Animated,
  Easing,
  KeyboardAvoidingView,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import {
  createRequest,
  updateRequestRadius,
  listenToRequest,
  markRequesterCompleted,
  cancelRequest,
  deleteRequestSession,
  sendMessage,
  listenToMessages,
} from '../services/requestService';
import { db, getUID } from '../services/firebase';
import { trackLiveLocation } from '../utils/geolocation';
import { getDistanceInKm } from '../utils/distance';
import colors from '../theme/colors';
import MeetingAreaMapPreview from '../components/MeetingAreaMapPreview';
import LiveHandoffMapView from '../components/LiveHandoffMapView';

const NEED_OPTIONS = [
  {
    id: 'sanitary_pad',
    title: 'Sanitary pad',
    subtitle: 'A sister nearby can bring one',
    iconName: 'bandage-outline',
    iconFamily: 'Ionicons',
  },
  {
    id: 'pain_relief',
    title: 'Pain relief',
    subtitle: 'Ask for quick support',
    iconName: 'pill',
    iconFamily: 'MaterialCommunityIcons',
  },
  {
    id: 'washroom_access',
    title: 'Washroom access',
    subtitle: 'Find a nearby safe place',
    iconName: 'location-outline',
    iconFamily: 'Ionicons',
  },
];

// ---------------------------------------------------------------------------
// S9: Continuous Dynamic Pulsing Radar Circles (loops infinitely until matched)
// ---------------------------------------------------------------------------
function DynamicPulseCircles() {
  const wave1 = useRef(new Animated.Value(0)).current;
  const wave2 = useRef(new Animated.Value(0)).current;
  const wave3 = useRef(new Animated.Value(0)).current;
  const corePulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const loops = [];
    const timers = [];

    const startWave = (anim, delay) => {
      const t = setTimeout(() => {
        anim.setValue(0);
        const loop = Animated.loop(
          Animated.timing(anim, {
            toValue: 1,
            duration: 2400,
            easing: Easing.out(Easing.quad),
            useNativeDriver: useNative,
          })
        );
        loops.push(loop);
        loop.start();
      }, delay);
      timers.push(t);
    };

    startWave(wave1, 0);
    startWave(wave2, 800);
    startWave(wave3, 1600);

    const coreLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(corePulse, {
          toValue: 1.08,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: useNative,
        }),
        Animated.timing(corePulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: useNative,
        }),
      ])
    );
    loops.push(coreLoop);
    coreLoop.start();

    return () => {
      timers.forEach(clearTimeout);
      loops.forEach((l) => l.stop());
    };
  }, [wave1, wave2, wave3, corePulse]);

  const getWaveStyle = (anim, maxScale, startOpacity) => {
    const scale = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.95, maxScale],
    });
    const opacity = anim.interpolate({
      inputRange: [0, 0.15, 0.75, 1],
      outputRange: [startOpacity, startOpacity, startOpacity * 0.35, 0],
    });
    return {
      transform: [{ scale }],
      opacity,
    };
  };

  return (
    <View style={styles.pulseContainer}>
      <Animated.View
        style={[styles.pulseWave, styles.pulseWaveOuter, getWaveStyle(wave1, 2.35, 0.8)]}
      />
      <Animated.View
        style={[styles.pulseWave, styles.pulseWaveMiddle, getWaveStyle(wave2, 2.0, 0.85)]}
      />
      <Animated.View
        style={[styles.pulseWave, styles.pulseWaveInner, getWaveStyle(wave3, 1.65, 0.9)]}
      />

      <Animated.View style={[styles.pulseCore, { transform: [{ scale: corePulse }] }]}>
        <Ionicons name="people" size={44} color={colors.nearBlack} />
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// MAIN REQUEST FLOW COMPONENT (S7–S12, plus E1 & E2)
// ---------------------------------------------------------------------------
export default function RequestFlowScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  // step: 'CHOOSE_NEED' (S7) | 'REVIEW' (S8) | 'SEARCHING' (S9) | 'NO_SISTER' (E1) | 'CANCELLED' (E2) | 'HELPER_UNASSIGNED' (E3) | 'MATCHED' (S10) | 'MAP' (M1) | 'CHAT' (S11) | 'COMPLETE' (S12)
  const [step, setStep] = useState('CHOOSE_NEED');
  const [selectedNeed, setSelectedNeed] = useState(NEED_OPTIONS[0]);
  const [searchRadiusKm, setSearchRadiusKm] = useState(1);
  const [userCoords, setUserCoords] = useState(null);
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [helperLocation, setHelperLocation] = useState(null);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [rating, setRating] = useState(5);

  // Acquire device location (Web + Native)
  useEffect(() => {
    if (Platform.OS === 'web') {
      const unsub = trackLiveLocation((coords) => setUserCoords(coords));
      return () => unsub();
    }

    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        let loc = await Location.getCurrentPositionAsync({});
        setUserCoords(loc.coords);
      } catch (e) {
        // Fallback handled in requestService
      }
    })();
  }, []);

  // Real-time listener on own request document
  useEffect(() => {
    if (!activeRequestId || activeRequestId.startsWith('demo_')) return;

    const unsub = listenToRequest(activeRequestId, (data) => {
      if (!data) return;

      if (data.status === 'accepted') {
        if (data.helperLocation) {
          setHelperLocation(data.helperLocation);
        }
        setStep((curr) =>
          curr === 'SEARCHING' || curr === 'NO_SISTER' || curr === 'HELPER_UNASSIGNED'
            ? 'MATCHED'
            : curr
        );
      } else if (data.status === 'pending') {
        // Helper pressed "I cannot make it" -> transition requester to E3 (Finding someone else)
        setHelperLocation(null);
        setStep((curr) =>
          curr === 'MATCHED' || curr === 'MAP' || curr === 'CHAT'
            ? 'HELPER_UNASSIGNED'
            : curr
        );
      }
    });

    return () => unsub();
  }, [activeRequestId]);

  // Real-time chat messages listener
  useEffect(() => {
    if (!activeRequestId || activeRequestId.startsWith('demo_')) return;

    const unsub = listenToMessages(activeRequestId, (msgs) => {
      const myUid = getUID();
      setMessages(
        msgs.map((m) => ({
          id: m.id,
          text: m.text,
          sender: m.senderId === myUid ? 'user' : 'helper',
          time: m.createdAt?.toDate
            ? m.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Now',
        }))
      );
    });

    return () => unsub();
  }, [activeRequestId]);

  // S8: Send Request -> S9: Searching
  const handleSendRequest = async () => {
    setSearchRadiusKm(1);
    setStep('SEARCHING');

    try {
      const id = await createRequest(selectedNeed.title, userCoords, 1);
      setActiveRequestId(id);

      // Only auto-simulate match when Firebase is NOT configured (offline demo mode)
      if (!db || !id || id.startsWith('demo_')) {
        setMessages([
          {
            id: 'demo_m1',
            text: 'I can help. Where is easiest to meet?',
            sender: 'helper',
            time: '2:14 PM',
          },
          {
            id: 'demo_m2',
            text: 'I am near the library stairs.',
            sender: 'user',
            time: '2:15 PM',
          },
        ]);
        setTimeout(() => {
          setStep((curr) => (curr === 'SEARCHING' ? 'MATCHED' : curr));
        }, 3500);
      } else {
        setMessages([]);
      }
    } catch (err) {
      console.warn('createRequest failed:', err.message);
      Alert.alert('Connection Error', 'Could not broadcast request. Please try again.');
      setStep('REVIEW');
    }
  };

  // S9 / E1: Cancel Request -> E2: Request cancelled
  const handleCancelRequest = async () => {
    const reqId = activeRequestId;
    setActiveRequestId(null);
    setHelperLocation(null);
    setStep('CANCELLED');

    if (reqId && !reqId.startsWith('demo_')) {
      try {
        await cancelRequest(reqId, 'requester');
        await deleteRequestSession(reqId);
      } catch (e) {
        console.warn('Cancel cleanup notice:', e.message);
      }
    }
  };

  // E1: Widen to 2 km -> S9: Searching
  const handleWidenSearch = async () => {
    setSearchRadiusKm(2);
    if (activeRequestId && !activeRequestId.startsWith('demo_')) {
      await updateRequestRadius(activeRequestId, 2);
    }
    setStep('SEARCHING');
  };

  // S11: Send chat message
  const handleSendMessage = () => {
    if (!chatInput || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');

    if (activeRequestId && !activeRequestId.startsWith('demo_')) {
      sendMessage(activeRequestId, text).catch((err) => {
        console.warn('sendMessage error:', err.message);
      });
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: 'msg_' + Date.now(),
          text,
          sender: 'user',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  };

  // S11: "I got help" -> S12 Complete
  const handleGotHelp = async () => {
    const reqId = activeRequestId;
    setStep('COMPLETE');
    if (reqId && !reqId.startsWith('demo_')) {
      try {
        await markRequesterCompleted(reqId);
        // Delay purge slightly so Helper H3 listener reliably catches requesterCompleted
        setTimeout(() => {
          deleteRequestSession(reqId).catch(() => {});
        }, 1500);
      } catch (e) {
        console.warn('Completion cleanup notice:', e.message);
      }
    }
  };

  const handleBackToHome = () => {
    navigation.replace('MainTabs');
  };

  // Calculate display distance for S10
  const getDistanceInfo = () => {
    if (userCoords && helperLocation) {
      const km = getDistanceInKm(
        userCoords.latitude,
        userCoords.longitude,
        helperLocation.latitude,
        helperLocation.longitude
      );
      const meters = Math.max(20, Math.round(km * 1000));
      const distStr = meters >= 1000 ? `${km.toFixed(1)} km away` : `${meters} m away`;
      const mins = Math.max(1, Math.round(km / 0.08));
      return {
        distanceText: distStr,
        etaText: `About ${mins} minute${mins === 1 ? '' : 's'} to meet you`,
      };
    }
    return {
      distanceText: '180 m away',
      etaText: 'About 2 minutes to meet you',
    };
  };

  // ---------------------------------------------------------------------------
  // S7 - What do you need?
  // ---------------------------------------------------------------------------
  if (step === 'CHOOSE_NEED') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / INSTANT HELP</Text>
          <Text style={styles.screenTitle}>What do you need?</Text>
          <Text style={styles.screenSubtitle}>
            Choose one, then review your request.
          </Text>

          <View style={styles.chipPill}>
            <Text style={styles.chipText}>PRIVATE · WITHIN 1 KM</Text>
          </View>

          {NEED_OPTIONS.map((item) => {
            const isSelected = selectedNeed.id === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.needCard, isSelected && styles.needCardSelected]}
                activeOpacity={0.85}
                onPress={() => setSelectedNeed(item)}
              >
                <View style={styles.needIconBox}>
                  {item.iconFamily === 'Ionicons' ? (
                    <Ionicons name={item.iconName} size={24} color={colors.nearBlack} />
                  ) : (
                    <MaterialCommunityIcons
                      name={item.iconName}
                      size={24}
                      color={colors.nearBlack}
                    />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.needCardTitle}>{item.title}</Text>
                  <Text style={styles.needCardSubtitle}>{item.subtitle}</Text>
                </View>
              </TouchableOpacity>
            );
          })}

          <View style={styles.disclaimerCard}>
            <Text style={styles.disclaimerText}>
              Your name and phone number stay hidden throughout this request. Location is shared with your matched sister to help you meet safely.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryOutlineBtn}
              activeOpacity={0.85}
              onPress={() => setStep('REVIEW')}
            >
              <Text style={styles.primaryOutlineBtnText}>Review request</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 10 }]}
              activeOpacity={0.85}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.secondaryBtnText}>Back</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // S8 - Review your request
  // ---------------------------------------------------------------------------
  if (step === 'REVIEW') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / REVIEW</Text>
          <Text style={styles.screenTitle}>Review your request</Text>
          <Text style={styles.screenSubtitle}>Check the details before sending.</Text>

          <View style={styles.chipPill}>
            <Text style={styles.chipText}>ONLY VERIFIED WOMEN</Text>
          </View>

          <View style={styles.reviewNeedCard}>
            <Text style={styles.reviewNeedTitle}>{selectedNeed.title}</Text>
            <Text style={styles.reviewNeedSubtitle}>{selectedNeed.subtitle}</Text>
          </View>

          <View style={styles.reviewDetailsCard}>
            <Text style={styles.reviewDetailBold}>
              Verified women within 1 km see your need and approximate area.
            </Text>
            <Text style={styles.reviewDetailSub}>
              Your name and phone number stay private.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={handleSendRequest}
            >
              <Text style={styles.primaryBtnText}>Send request</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={() => setStep('CHOOSE_NEED')}
            >
              <Text style={styles.secondaryBtnText}>Change need</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // S9 - Finding a sister (Continuous Dynamic Pulse until matched or cancelled)
  // ---------------------------------------------------------------------------
  if (step === 'SEARCHING') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / SEARCHING</Text>
          <Text style={styles.screenTitle}>Finding a sister</Text>
          <Text style={styles.screenSubtitle}>
            Your anonymous request is reaching women nearby ({searchRadiusKm} km).
          </Text>

          <View style={styles.radarGraphicArea}>
            <DynamicPulseCircles />
          </View>

          <View style={[styles.chipPill, { alignSelf: 'center', marginVertical: 14 }]}>
            <Text style={styles.chipText}>SEARCHING NEARBY</Text>
          </View>

          <View style={styles.lookingCard}>
            <Text style={styles.lookingCardTitle}>Looking nearby</Text>
            <Text style={styles.lookingCardSubtitle}>
              You will see a match here when someone accepts.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 30 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={handleCancelRequest}
            >
              <Text style={styles.secondaryBtnText}>Cancel request</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 12 }]}
              activeOpacity={0.85}
              onPress={() => setStep('NO_SISTER')}
            >
              <Text style={styles.secondaryBtnText}>Search taking longer?</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // E1 - No sister nearby yet
  // ---------------------------------------------------------------------------
  if (step === 'NO_SISTER') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / SEARCH</Text>
          <Text style={styles.screenTitle}>No sister nearby yet</Text>
          <Text style={styles.screenSubtitle}>
            No one has accepted within your {searchRadiusKm} km area.
          </Text>

          <View style={styles.whiteCard}>
            <Text style={styles.whiteCardTitle}>You are still in control.</Text>
            <Text style={styles.whiteCardBody}>
              Try again, or choose to reach verified women a little farther away.
            </Text>
          </View>

          <View style={[styles.whiteCard, { marginTop: 14 }]}>
            <Text style={styles.whiteCardTitle}>Private by default</Text>
            <Text style={styles.whiteCardBody}>
              Widening the search still keeps your identity hidden.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={() => setStep('SEARCHING')}
            >
              <Text style={styles.primaryBtnText}>Try again</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={handleWidenSearch}
            >
              <Text style={styles.secondaryBtnText}>Widen to 2 km</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 12 }]}
              activeOpacity={0.85}
              onPress={handleCancelRequest}
            >
              <Text style={styles.secondaryBtnText}>Cancel request</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // E2 - Request cancelled
  // ---------------------------------------------------------------------------
  if (step === 'CANCELLED') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / PRIVATE</Text>
          <Text style={styles.screenTitle}>Request cancelled</Text>
          <Text style={styles.screenSubtitle}>Your request is closed.</Text>

          <View style={styles.paleInfoCard}>
            <Text style={styles.paleInfoTitle}>No chat was created.</Text>
            <Text style={styles.paleInfoBody}>
              Your request is no longer visible to helpers.
            </Text>
          </View>

          <Text style={styles.cancelledFootnote}>
            You can ask again whenever you need to.
          </Text>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={handleBackToHome}
            >
              <Text style={styles.primaryBtnText}>Back to Home</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // E3 - Finding someone else (when helper taps "I cannot make it")
  // ---------------------------------------------------------------------------
  if (step === 'HELPER_UNASSIGNED') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / UPDATE</Text>
          <Text style={styles.screenTitle}>Finding someone else</Text>
          <Text style={styles.screenSubtitle}>
            Your helper could not continue, so we are searching again.
          </Text>

          <View style={styles.whiteCard}>
            <Text style={styles.whiteCardTitle}>Searching automatically</Text>
            <Text style={styles.whiteCardBody}>
              Your request remains anonymous.
            </Text>
          </View>

          <View style={[styles.paleInfoCard, { marginTop: 14 }]}>
            <Text style={styles.paleInfoBody}>
              Stay here while we look again, or cancel the request at any time.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={() => setStep('SEARCHING')}
            >
              <Text style={styles.primaryBtnText}>Continue searching</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={handleCancelRequest}
            >
              <Text style={styles.secondaryBtnText}>Cancel request</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // M1 - Requester meeting area (View map)
  // ---------------------------------------------------------------------------
  if (step === 'MAP') {
    const { distanceText } = getDistanceInfo();
    return (
      <LiveHandoffMapView
        mode="requester"
        userCoords={userCoords}
        partnerCoords={helperLocation}
        distanceLabel={distanceText}
        onBack={() => setStep('MATCHED')}
        onOpenChat={() => setStep('CHAT')}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // S10 - Help is on the way (Map & Match View)
  // ---------------------------------------------------------------------------
  if (step === 'MATCHED') {
    const { distanceText, etaText } = getDistanceInfo();

    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / MATCH FOUND</Text>
          <Text style={styles.screenTitle}>Help is on the way</Text>
          <Text style={styles.screenSubtitle}>
            A verified sister accepted your request.
          </Text>

          <View style={styles.chipPill}>
            <Text style={styles.chipText}>MATCH FOUND</Text>
          </View>

          <View style={styles.sisterMatchedCard}>
            <Text style={styles.sisterMatchedHeading}>A sister nearby</Text>
            <Text style={styles.sisterMatchedDistance}>{distanceText}</Text>
            <Text style={styles.sisterMatchedSub}>{etaText}</Text>
          </View>

          <MeetingAreaMapPreview
            onOpenFullMap={() => setStep('MAP')}
          />

          <View style={{ flex: 1, minHeight: 30 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={() => setStep('CHAT')}
            >
              <Text style={styles.primaryBtnText}>Open private chat</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={() =>
                Alert.alert(
                  'Helper Status',
                  'If your helper cannot reach you, you can cancel this request and try again.',
                  [
                    { text: 'Keep Waiting', style: 'cancel' },
                    { text: 'Cancel Request', style: 'destructive', onPress: handleCancelRequest },
                  ]
                )
              }
            >
              <Text style={styles.secondaryBtnText}>Helper unavailable?</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // S11 - Private chat (No suggested chips; includes Map <-> Chat switch)
  // ---------------------------------------------------------------------------
  if (step === 'CHAT') {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollInner,
              { paddingBottom: Math.max(insets.bottom + 16, 24) },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.kicker}>LIGHTSAFE / PRIVATE CHAT</Text>
            <View style={styles.chatHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.screenTitle}>Private chat</Text>
                <Text style={[styles.screenSubtitle, { marginBottom: 14 }]}>
                  A sister nearby · Temporary conversation
                </Text>
              </View>
              <TouchableOpacity
                style={styles.switchMapBtn}
                activeOpacity={0.8}
                onPress={() => setStep('MAP')}
              >
                <Ionicons name="map-outline" size={16} color={colors.nearBlack} />
                <Text style={styles.switchMapBtnText}>Map</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.chatWarningBanner}>
              <Text style={styles.chatWarningText}>
                This chat disappears when help is complete.
              </Text>
            </View>

            <View style={styles.chatMessagesContainer}>
              {messages.length === 0 ? (
                <Text style={styles.emptyChatHint}>
                  Send a short message to coordinate where to meet safely.
                </Text>
              ) : (
                messages.map((item) => {
                  const isUser = item.sender === 'user';
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.chatBubbleWrapper,
                        isUser ? styles.chatBubbleRight : styles.chatBubbleLeft,
                      ]}
                    >
                      <View
                        style={[
                          styles.chatBubble,
                          isUser ? styles.chatBubbleUser : styles.chatBubbleSister,
                        ]}
                      >
                        <Text style={styles.chatBubbleText}>{item.text}</Text>
                        <Text style={styles.chatBubbleTime}>{item.time}</Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            <Text style={styles.messageFieldLabel}>Message</Text>
            <View style={styles.messageInputCard}>
              <TextInput
                style={styles.messageInput}
                placeholder="Type a short message..."
                placeholderTextColor={colors.mutedText}
                value={chatInput}
                onChangeText={setChatInput}
                onSubmitEditing={handleSendMessage}
              />
              <TouchableOpacity
                onPress={handleSendMessage}
                style={styles.messageSendIcon}
              >
                <Ionicons name="arrow-up-circle" size={32} color={colors.brandPink} />
              </TouchableOpacity>
            </View>

            <Text style={styles.chatPrivacyNote}>
              Approximate location sharing is off
            </Text>
            <Text style={styles.chatPrivacyNote}>
              Your phone number stays private
            </Text>

            <View style={{ flex: 1, minHeight: 30 }} />

            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.primaryBtn}
                activeOpacity={0.85}
                onPress={handleGotHelp}
              >
                <Text style={styles.primaryBtnText}>I got help</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ---------------------------------------------------------------------------
  // S12 - Help received
  // ---------------------------------------------------------------------------
  return (
    <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollInner,
          { paddingBottom: Math.max(insets.bottom + 16, 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.kicker}>LIGHTSAFE / COMPLETE</Text>
        <Text style={styles.screenTitle}>Help received</Text>
        <Text style={styles.screenSubtitle}>
          Your request is closed. Thank you for looking out for each other.
        </Text>

        <View style={styles.completeGraphicArea}>
          <View style={styles.completeCheckCircle}>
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

        <View style={styles.chatWipedCard}>
          <Text style={styles.chatWipedTitle}>Your temporary chat has been wiped.</Text>
          <Text style={styles.chatWipedSubtitle}>Your privacy stays with you.</Text>
        </View>

        <View style={styles.ratingCard}>
          <Text style={styles.ratingHeading}>How was the help?</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setRating(star)}
                style={{ padding: 4 }}
              >
                <Ionicons
                  name={star <= rating ? 'star' : 'star-outline'}
                  size={30}
                  color={colors.nearBlack}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ flex: 1, minHeight: 40 }} />

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={handleBackToHome}
          >
            <Text style={styles.primaryBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollInner: {
    flexGrow: 1,
    paddingHorizontal: 22,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
    letterSpacing: 1,
    marginBottom: 8,
    textTransform: 'uppercase',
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
  chipPill: {
    backgroundColor: colors.palePink,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    alignSelf: 'flex-start',
    marginBottom: 20,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.nearBlack,
    letterSpacing: 0.6,
  },

  whiteCard: {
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
  },
  whiteCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 6,
  },
  whiteCardBody: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 20,
  },

  paleInfoCard: {
    backgroundColor: colors.palePink,
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  paleInfoTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 6,
  },
  paleInfoBody: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 20,
  },
  cancelledFootnote: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 4,
  },

  needCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  needCardSelected: {
    borderColor: colors.brandPink,
    backgroundColor: '#FFF5F9',
  },
  needIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.palePink,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  needCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 3,
  },
  needCardSubtitle: {
    fontSize: 13,
    color: colors.mutedText,
  },
  disclaimerCard: {
    backgroundColor: colors.palePink,
    borderRadius: 16,
    padding: 16,
    marginTop: 6,
    marginBottom: 20,
  },
  disclaimerText: {
    fontSize: 13,
    color: colors.nearBlack,
    lineHeight: 19,
  },

  reviewNeedCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 16,
  },
  reviewNeedTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 6,
  },
  reviewNeedSubtitle: {
    fontSize: 14,
    color: colors.mutedText,
  },
  reviewDetailsCard: {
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
    marginBottom: 20,
  },
  reviewDetailBold: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.nearBlack,
    lineHeight: 20,
    marginBottom: 8,
  },
  reviewDetailSub: {
    fontSize: 13,
    color: colors.mutedText,
    lineHeight: 18,
  },

  radarGraphicArea: {
    height: 250,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 10,
  },
  pulseContainer: {
    width: 250,
    height: 250,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulseWave: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
  },
  pulseWaveOuter: {
    backgroundColor: colors.palePink,
  },
  pulseWaveMiddle: {
    backgroundColor: colors.softPink,
  },
  pulseWaveInner: {
    backgroundColor: colors.palePink,
  },
  pulseCore: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.brandPink,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  lookingCard: {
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
    marginBottom: 20,
  },
  lookingCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 4,
  },
  lookingCardSubtitle: {
    fontSize: 13,
    color: colors.mutedText,
    lineHeight: 18,
  },

  sisterMatchedCard: {
    backgroundColor: colors.brandPink,
    borderRadius: 22,
    padding: 22,
    marginBottom: 16,
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  sisterMatchedHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  sisterMatchedDistance: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.nearBlack,
    marginVertical: 4,
    letterSpacing: -0.5,
  },
  sisterMatchedSub: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.nearBlack,
  },

  chatHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  switchMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginLeft: 12,
  },
  switchMapBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.nearBlack,
    marginLeft: 5,
  },
  chatWarningBanner: {
    backgroundColor: colors.palePink,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  chatWarningText: {
    fontSize: 13,
    color: colors.nearBlack,
    fontWeight: '500',
  },
  chatMessagesContainer: {
    marginBottom: 16,
    minHeight: 80,
  },
  emptyChatHint: {
    fontSize: 13,
    color: colors.mutedText,
    fontStyle: 'italic',
    paddingVertical: 12,
  },
  chatBubbleWrapper: {
    marginBottom: 12,
  },
  chatBubbleLeft: {
    alignItems: 'flex-start',
  },
  chatBubbleRight: {
    alignItems: 'flex-end',
  },
  chatBubble: {
    maxWidth: '82%',
    padding: 14,
    borderRadius: 18,
  },
  chatBubbleSister: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatBubbleUser: {
    backgroundColor: colors.palePink,
    borderTopRightRadius: 4,
  },
  chatBubbleText: {
    fontSize: 14,
    color: colors.nearBlack,
    lineHeight: 20,
  },
  chatBubbleTime: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  messageFieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 6,
  },
  messageInputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    height: 50,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  messageInput: {
    flex: 1,
    fontSize: 14,
    color: colors.nearBlack,
  },
  messageSendIcon: {
    paddingLeft: 8,
  },
  chatPrivacyNote: {
    fontSize: 12,
    color: colors.mutedText,
    marginTop: 3,
  },

  completeGraphicArea: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  completeCheckCircle: {
    width: 126,
    height: 126,
    borderRadius: 63,
    backgroundColor: colors.brandPink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  chatWipedCard: {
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
  chatWipedTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 4,
  },
  chatWipedSubtitle: {
    fontSize: 14,
    color: colors.mutedText,
  },
  ratingCard: {
    backgroundColor: colors.palePink,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  ratingHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.nearBlack,
    marginBottom: 12,
  },
  starsRow: {
    flexDirection: 'row',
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
  primaryOutlineBtn: {
    backgroundColor: colors.white,
    height: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.brandPink,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryOutlineBtnText: {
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
