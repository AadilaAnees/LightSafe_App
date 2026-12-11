import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  listenToPendingRequests,
  listenToRequest,
  acceptRequest,
  markHelperCompleted,
  cancelRequest,
  sendMessage,
  listenToMessages,
} from '../services/requestService';
import { db, getUID } from '../services/firebase';
import { trackLiveLocation } from '../utils/geolocation';
import { getDistanceInKm } from '../utils/distance';
import { addKindnessPoints } from '../utils/rewardsStorage';
import colors from '../theme/colors';
import MeetingAreaMapPreview from '../components/MeetingAreaMapPreview';
import LiveHandoffMapView from '../components/LiveHandoffMapView';

function getNeedIcon(type = '') {
  const lower = type.toLowerCase();
  if (lower.includes('pain')) {
    return { family: 'MaterialCommunityIcons', name: 'pill' };
  }
  if (lower.includes('washroom')) {
    return { family: 'Ionicons', name: 'location-outline' };
  }
  return { family: 'Ionicons', name: 'bandage-outline' };
}

function formatDistanceAway(helperCoords, reqLocation) {
  if (helperCoords && reqLocation?.latitude != null && reqLocation?.longitude != null) {
    const km = getDistanceInKm(
      helperCoords.latitude,
      helperCoords.longitude,
      reqLocation.latitude,
      reqLocation.longitude
    );
    const meters = Math.max(20, Math.round(km * 1000));
    return meters >= 1000 ? `${km.toFixed(1)} km` : `${meters} m`;
  }
  return '180 m';
}

export default function HelperFlowScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const initialRequest = route?.params?.initialRequest || null;

  // step: 'READY' (H1) | 'REQUEST' (S13) | 'HEADING' (S14) | 'MAP' (M2) | 'CHAT' (H2) | 'WAITING' (H3) | 'UNASSIGNED' (H4) | 'POINTS' (S15)
  const [step, setStep] = useState(initialRequest ? 'REQUEST' : 'READY');
  const [isAvailable, setIsAvailable] = useState(true);
  const [helperCoords, setHelperCoords] = useState(null);
  const [incomingRequest, setIncomingRequest] = useState(
    initialRequest
      ? {
          id: initialRequest.id,
          type: initialRequest.type || 'Sanitary pad',
          location: initialRequest.location || null,
          isDemo: false,
        }
      : null
  );
  const [dismissedIds, setDismissedIds] = useState({});
  const [demoDismissed, setDemoDismissed] = useState(false);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [pointsBalance, setPointsBalance] = useState(250);
  const pointsAwardedRef = useRef(false);

  // Acquire helper location (Web + Native)
  useEffect(() => {
    if (Platform.OS === 'web') {
      const unsub = trackLiveLocation((coords) => setHelperCoords(coords));
      return () => unsub();
    }

    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        let loc = await Location.getCurrentPositionAsync({});
        setHelperCoords(loc.coords);
      } catch (e) {
        // Ignore location failure in simulator
      }
    })();
  }, []);

  // H1: Listen for live pending requests from Firestore
  useEffect(() => {
    if (step !== 'READY' || !isAvailable) return;

    const unsubscribe = listenToPendingRequests((docs) => {
      const myUid = getUID();
      const now = Date.now();
      const twoHoursAgo = now - 2 * 60 * 60 * 1000;
      const valid = docs.filter((req) => {
        if (!req.location) return false;
        if (req.requesterId === myUid) return false;
        if (dismissedIds[req.id]) return false;
        if (req.createdAt?.toMillis && req.createdAt.toMillis() < twoHoursAgo) return false;
        return true;
      });

      if (valid.length > 0) {
        setIncomingRequest({
          id: valid[0].id,
          type: valid[0].type || 'Sanitary pad',
          location: valid[0].location,
          isDemo: false,
        });
        setStep('REQUEST');
      }
    });

    // Offline demo fallback ONLY when Firebase db is NOT configured
    let demoTimer = null;
    if (!db && !demoDismissed) {
      demoTimer = setTimeout(() => {
        setIncomingRequest((prev) => {
          if (prev) return prev;
          return {
            id: 'demo_req_' + Date.now(),
            type: 'Sanitary pad',
            location: null,
            isDemo: true,
          };
        });
        setMessages([
          {
            id: 'h_m1',
            text: 'I am near the library stairs.',
            sender: 'requester',
            time: '2:15 PM',
          },
          {
            id: 'h_m2',
            text: 'I am on my way.',
            sender: 'helper',
            time: '2:16 PM',
          },
        ]);
        setStep((curr) => (curr === 'READY' ? 'REQUEST' : curr));
      }, 2200);
    }

    return () => {
      unsubscribe();
      if (demoTimer) clearTimeout(demoTimer);
    };
  }, [step, isAvailable, dismissedIds, demoDismissed]);

  // Listen to live messages when matched with a real request
  useEffect(() => {
    if (!incomingRequest || incomingRequest.isDemo) return;
    const unsub = listenToMessages(incomingRequest.id, (msgs) => {
      const myUid = getUID();
      setMessages(
        msgs.map((m) => ({
          id: m.id,
          text: m.text,
          sender: m.senderId === myUid ? 'helper' : 'requester',
          time: m.createdAt?.toDate
            ? m.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'Now',
        }))
      );
    });
    return () => unsub();
  }, [incomingRequest]);

  // Monitor request document during S14 / M2 / H2 / H3 (requester cancellation or completion)
  useEffect(() => {
    if (!incomingRequest || incomingRequest.isDemo) return;
    if (step !== 'HEADING' && step !== 'MAP' && step !== 'CHAT' && step !== 'WAITING') return;

    const completeAndAwardPoints = async () => {
      if (pointsAwardedRef.current) return;
      pointsAwardedRef.current = true;
      const updated = await addKindnessPoints(50);
      setPointsBalance(updated);
      setStep('POINTS');
    };

    const unsub = listenToRequest(incomingRequest.id, (data) => {
      if (!data) {
        if (step === 'WAITING') {
          completeAndAwardPoints();
        } else {
          Alert.alert('Request Closed', 'The requester closed this request.');
          setIncomingRequest(null);
          setStep('READY');
        }
        return;
      }

      if (data.status === 'cancelled') {
        Alert.alert('Request Cancelled', 'The requester cancelled this request.');
        setIncomingRequest(null);
        setStep('READY');
        return;
      }

      if (data.requesterCompleted || data.status === 'completed') {
        if (step === 'WAITING' || step === 'CHAT') {
          completeAndAwardPoints();
        }
      }
    });

    return () => unsub();
  }, [step, incomingRequest]);

  // Offline demo fallback for H3 -> S15
  useEffect(() => {
    if (step !== 'WAITING') return;
    if (db && incomingRequest && !incomingRequest.isDemo) return;

    const timer = setTimeout(async () => {
      if (pointsAwardedRef.current) return;
      pointsAwardedRef.current = true;
      const updated = await addKindnessPoints(50);
      setPointsBalance(updated);
      setStep('POINTS');
    }, 2800);
    return () => clearTimeout(timer);
  }, [step, incomingRequest]);

  const handleTurnOffAvailability = () => {
    setIsAvailable(false);
    navigation.goBack();
  };

  // S13: Accept request -> S14 Heading to her
  const handleAcceptRequest = async () => {
    if (incomingRequest && !incomingRequest.isDemo) {
      try {
        await acceptRequest(incomingRequest.id, helperCoords);
      } catch (err) {
        Alert.alert('Notice', 'This request may have already been accepted by another sister.');
        setIncomingRequest(null);
        setStep('READY');
        return;
      }
    }
    setStep('HEADING');
  };

  // S13: Not now -> back to H1 Ready
  const handleDeclineRequest = () => {
    if (incomingRequest) {
      if (incomingRequest.isDemo) {
        setDemoDismissed(true);
      } else {
        setDismissedIds((prev) => ({ ...prev, [incomingRequest.id]: true }));
      }
    }
    setIncomingRequest(null);
    setStep('READY');
  };

  // S14 or H2: I cannot make it -> H4 You are unassigned
  const handleCannotMakeIt = async () => {
    if (incomingRequest && !incomingRequest.isDemo) {
      await cancelRequest(incomingRequest.id, 'helper');
    }
    setStep('UNASSIGNED');
  };

  // H2: Send chat message
  const handleSendMessage = () => {
    if (!chatInput || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');

    if (incomingRequest && !incomingRequest.isDemo) {
      sendMessage(incomingRequest.id, text).catch((err) => {
        console.warn('sendMessage error:', err.message);
      });
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: 'h_msg_' + Date.now(),
          text,
          sender: 'helper',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  };

  // H2: I delivered help -> H3 Waiting for confirmation (or S15 if requester already confirmed)
  const handleDeliveredHelp = async () => {
    if (incomingRequest && !incomingRequest.isDemo) {
      try {
        const res = await markHelperCompleted(incomingRequest.id);
        if (res?.bothCompleted && !pointsAwardedRef.current) {
          pointsAwardedRef.current = true;
          const updated = await addKindnessPoints(50);
          setPointsBalance(updated);
          setStep('POINTS');
          return;
        }
      } catch (err) {
        console.warn('markHelperCompleted notice:', err.message);
      }
    }
    setStep('WAITING');
  };

  // S15 / H4: Back to Home (S6)
  const handleBackToHome = () => {
    navigation.replace('MainTabs');
  };

  const distanceLabel = formatDistanceAway(helperCoords, incomingRequest?.location);

  // ---------------------------------------------------------------------------
  // H1 - Available to help
  // ---------------------------------------------------------------------------
  if (step === 'READY') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / HELPER</Text>
          <Text style={styles.screenTitle}>Available to help</Text>
          <Text style={styles.screenSubtitle}>
            We will let you know when someone nearby needs support.
          </Text>

          <View style={styles.toggleCard}>
            <Text style={styles.toggleLabel}>Available to help</Text>
            <Switch
              value={isAvailable}
              onValueChange={(val) => {
                if (!val) {
                  handleTurnOffAvailability();
                } else {
                  setIsAvailable(true);
                }
              }}
              trackColor={{ false: '#E7D6DF', true: colors.brandPink }}
              thumbColor={colors.white}
            />
          </View>

          <View style={styles.paleInfoCard}>
            <Text style={styles.paleInfoTitle}>
              Accept only when you can help safely.
            </Text>
            <Text style={styles.paleInfoBody}>
              You can turn availability off whenever you need to.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={handleTurnOffAvailability}
            >
              <Text style={styles.secondaryBtnText}>Turn off availability</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // S13 - Nearby request
  // ---------------------------------------------------------------------------
  if (step === 'REQUEST') {
    const needType = incomingRequest?.type || 'Sanitary pad';
    const iconInfo = getNeedIcon(needType);

    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / HELPER</Text>
          <Text style={styles.screenTitle}>Nearby request</Text>
          <Text style={styles.screenSubtitle}>
            A verified member could use your help.
          </Text>

          <View style={styles.chipPill}>
            <Text style={styles.chipText}>NEW REQUEST</Text>
          </View>

          <View style={styles.requestSummaryCard}>
            <View style={styles.requestIconBox}>
              {iconInfo.family === 'Ionicons' ? (
                <Ionicons name={iconInfo.name} size={24} color={colors.nearBlack} />
              ) : (
                <MaterialCommunityIcons
                  name={iconInfo.name}
                  size={24}
                  color={colors.nearBlack}
                />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.requestNeedTitle}>{needType}</Text>
              <Text style={styles.requestNeedSub}>
                About {distanceLabel} from you
              </Text>
            </View>
          </View>

          <View style={styles.whiteCard}>
            <Text style={styles.whiteCardTitle}>
              Only accept if you can help safely.
            </Text>
            <Text style={styles.whiteCardBody}>
              Her identity stays private. Her location is shared after accepting so you can reach her safely.
            </Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.85}
              onPress={handleAcceptRequest}
            >
              <Text style={styles.primaryBtnText}>Accept request</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={handleDeclineRequest}
            >
              <Text style={styles.secondaryBtnText}>Not now</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // M2 - Helper route (View map)
  // ---------------------------------------------------------------------------
  if (step === 'MAP') {
    return (
      <LiveHandoffMapView
        mode="helper"
        userCoords={helperCoords}
        partnerCoords={incomingRequest?.location}
        distanceLabel={`${distanceLabel} away`}
        onBack={() => setStep('HEADING')}
        onOpenChat={() => setStep('CHAT')}
      />
    );
  }

  // ---------------------------------------------------------------------------
  // S14 - Heading to her
  // ---------------------------------------------------------------------------
  if (step === 'HEADING') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / HELPER</Text>
          <Text style={styles.screenTitle}>Heading to her</Text>
          <Text style={styles.screenSubtitle}>You accepted the request.</Text>

          <MeetingAreaMapPreview
            onOpenFullMap={() => setStep('MAP')}
          />

          <View style={styles.whiteCard}>
            <Text style={styles.whiteCardTitle}>About {distanceLabel} away</Text>
            <Text style={styles.whiteCardBody}>
              Ask where she would feel comfortable meeting and coordinate in chat.
            </Text>
          </View>

          <View style={[styles.chipPill, { marginTop: 14 }]}>
            <Text style={styles.chipText}>PRIVATE HANDOFF</Text>
          </View>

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
              onPress={handleCannotMakeIt}
            >
              <Text style={styles.secondaryBtnText}>I cannot make it</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // H2 - Private chat (No suggested word chips; Map <-> Chat switch button)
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
            <Text style={styles.kicker}>LIGHTSAFE / HELPER</Text>
            <View style={styles.chatHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.screenTitle}>Private chat</Text>
                <Text style={[styles.screenSubtitle, { marginBottom: 14 }]}>
                  Anonymous member · Temporary conversation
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
                Coordinate a comfortable meeting place.
              </Text>
            </View>

            <View style={styles.chatMessagesContainer}>
              {messages.length === 0 ? (
                <Text style={styles.emptyChatHint}>
                  Send a short message to let her know where you are.
                </Text>
              ) : (
                messages.map((item) => {
                  const isHelper = item.sender === 'helper';
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.chatBubbleWrapper,
                        isHelper ? styles.chatBubbleRight : styles.chatBubbleLeft,
                      ]}
                    >
                      <View
                        style={[
                          styles.chatBubble,
                          isHelper ? styles.chatBubbleHelper : styles.chatBubbleRequester,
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
                placeholder="Type a short message.."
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
              This chat is deleted after the requester confirms help.
            </Text>

            <View style={{ flex: 1, minHeight: 30 }} />

            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.primaryBtn}
                activeOpacity={0.85}
                onPress={handleDeliveredHelp}
              >
                <Text style={styles.primaryBtnText}>I delivered help</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBtn}
                activeOpacity={0.85}
                onPress={handleCannotMakeIt}
              >
                <Text style={styles.secondaryBtnText}>I cannot make it</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // ---------------------------------------------------------------------------
  // H3 - Waiting for confirmation
  // ---------------------------------------------------------------------------
  if (step === 'WAITING') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / HELPER</Text>
          <Text style={styles.screenTitle}>Waiting for confirmation</Text>
          <Text style={styles.screenSubtitle}>
            The requester will confirm when help is received.
          </Text>

          <View style={styles.whiteCard}>
            <Text style={styles.whiteCardTitle}>Thank you for being there.</Text>
            <Text style={styles.whiteCardBody}>
              The temporary chat stays open until the requester confirms.
            </Text>
          </View>

          <View style={[styles.chipPill, { marginTop: 16 }]}>
            <Text style={styles.chipText}>WAITING</Text>
          </View>

          <View style={{ flex: 1, minHeight: 40 }} />

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              activeOpacity={0.85}
              onPress={() => setStep('CHAT')}
            >
              <Text style={styles.secondaryBtnText}>Back to chat</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // H4 - You are unassigned
  // ---------------------------------------------------------------------------
  if (step === 'UNASSIGNED') {
    return (
      <View style={[styles.screenContainer, { paddingTop: insets.top + 12 }]}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.kicker}>LIGHTSAFE / HELPER</Text>
          <Text style={styles.screenTitle}>You are unassigned</Text>
          <Text style={styles.screenSubtitle}>
            The requester will be matched with another sister.
          </Text>

          <View style={styles.paleInfoCard}>
            <Text style={styles.paleInfoTitle}>Thanks for letting us know.</Text>
            <Text style={styles.paleInfoBody}>
              No points are awarded for this request.
            </Text>
          </View>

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
  // S15 - Kindness earned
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
        <Text style={styles.kicker}>LIGHTSAFE / THANK YOU</Text>
        <Text style={styles.screenTitle}>Kindness earned</Text>
        <Text style={styles.screenSubtitle}>You helped a sister today.</Text>

        <View style={styles.pointsCard}>
          <Text style={styles.pointsNumber}>+50</Text>
          <Text style={styles.pointsLabel}>Kindness Points</Text>
          <Text style={styles.pointsBalance}>
            Your new balance: {pointsBalance} points
          </Text>
        </View>

        <View style={styles.whiteCard}>
          <Text style={styles.whiteCardTitle}>A small act matters</Text>
          <Text style={styles.whiteCardBody}>
            Your help made today easier for someone.
          </Text>
        </View>

        <Text style={styles.pointsFootnote}>
          Your points and help history are saved in Rewards.
        </Text>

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
    marginBottom: 18,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.nearBlack,
    letterSpacing: 0.6,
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
    marginBottom: 16,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  paleInfoCard: {
    backgroundColor: colors.palePink,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
  },
  paleInfoTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.nearBlack,
    lineHeight: 22,
    marginBottom: 6,
  },
  paleInfoBody: {
    fontSize: 13,
    color: colors.mutedText,
    lineHeight: 19,
  },

  requestSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.palePink,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  requestIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  requestNeedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.nearBlack,
  },
  requestNeedSub: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 2,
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
    lineHeight: 22,
    marginBottom: 6,
  },
  whiteCardBody: {
    fontSize: 13,
    color: colors.mutedText,
    lineHeight: 19,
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
  chatBubbleRequester: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatBubbleHelper: {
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

  pointsCard: {
    backgroundColor: colors.brandPink,
    borderRadius: 22,
    padding: 24,
    marginBottom: 16,
    shadowColor: colors.brandPink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  pointsNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.nearBlack,
    letterSpacing: -0.5,
  },
  pointsLabel: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.nearBlack,
    marginTop: 4,
  },
  pointsBalance: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.nearBlack,
    marginTop: 8,
  },
  pointsFootnote: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 14,
    lineHeight: 19,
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
