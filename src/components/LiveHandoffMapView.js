import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../theme/colors';
import WebMapFallback from './WebMapFallback';

let MapView = null;
let Marker = null;
let Polyline = null;
if (Platform.OS !== 'web') {
  const Maps = require('react-native-maps');
  MapView = Maps.default;
  Marker = Maps.Marker;
  Polyline = Maps.Polyline;
}

const DEFAULT_COORDS = { latitude: 6.9271, longitude: 79.8612 };

/**
 * Full-screen live map view for M1 (Requester meeting area) and M2 (Helper route).
 * Uses real MapView on native (Expo Go) and WebMapFallback (Leaflet) on web.
 */
export default function LiveHandoffMapView({
  mode = 'requester', // 'requester' (M1) | 'helper' (M2)
  userCoords,
  partnerCoords,
  distanceLabel = '180 m away',
  onBack,
  onOpenChat,
}) {
  const insets = useSafeAreaInsets();
  const isRequester = mode === 'requester';

  const myLoc =
    userCoords?.latitude != null && userCoords?.longitude != null
      ? { latitude: userCoords.latitude, longitude: userCoords.longitude }
      : DEFAULT_COORDS;

  const targetLoc =
    partnerCoords?.latitude != null && partnerCoords?.longitude != null
      ? { latitude: partnerCoords.latitude, longitude: partnerCoords.longitude }
      : {
          latitude: myLoc.latitude + 0.0014,
          longitude: myLoc.longitude + 0.0014,
        };

  const title = isRequester ? 'Meeting area' : 'Route to her';
  const subtitle = isRequester
    ? 'Plan a safe handoff with your matched sister.'
    : 'Live route to reach your matched sister.';
  const pillText = isRequester ? `About ${distanceLabel}` : `${distanceLabel} · Live route`;
  const sheetTitle = isRequester
    ? 'Meet somewhere comfortable'
    : 'Confirm before you travel';
  const sheetBody = isRequester
    ? 'Agree on a meeting point in private chat. Your location is shared to help you meet safely.'
    : 'Ask where she feels comfortable meeting and coordinate your arrival in chat.';

  const midLat = (myLoc.latitude + targetLoc.latitude) / 2;
  const midLng = (myLoc.longitude + targetLoc.longitude) / 2;
  const latDelta = Math.max(Math.abs(myLoc.latitude - targetLoc.latitude) * 2.4, 0.006);
  const lngDelta = Math.max(Math.abs(myLoc.longitude - targetLoc.longitude) * 2.4, 0.006);

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.backBtn}
            activeOpacity={0.8}
            onPress={onBack}
          >
            <Ionicons name="chevron-back" size={20} color={colors.nearBlack} />
          </TouchableOpacity>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      {/* Full Map Canvas */}
      <View style={styles.mapWrapper}>
        {Platform.OS === 'web' ? (
          <WebMapFallback
            userCoords={myLoc}
            focusCoords={targetLoc}
            style={styles.map}
          />
        ) : (
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: midLat,
              longitude: midLng,
              latitudeDelta: latDelta,
              longitudeDelta: lngDelta,
            }}
          >
            <Marker
              coordinate={myLoc}
              title="You"
              pinColor={colors.nearBlack}
            />
            <Marker
              coordinate={targetLoc}
              title={isRequester ? 'Sister Helper' : 'Sister in Need'}
              pinColor={colors.brandPink}
            />
            {Polyline && (
              <Polyline
                coordinates={[myLoc, targetLoc]}
                strokeColor={colors.brandPink}
                strokeWidth={3}
                lineDashPattern={[6, 4]}
              />
            )}
          </MapView>
        )}

        {/* Top-left floating badge */}
        <View style={styles.topFloatingPill}>
          <View style={styles.pillDot} />
          <Text style={styles.topFloatingPillText}>{pillText}</Text>
        </View>

        {/* Bottom Floating Card */}
        <View
          style={[
            styles.bottomSheet,
            { marginBottom: Math.max(insets.bottom + 12, 20) },
          ]}
        >
          <View style={styles.dragHandle} />
          <Text style={styles.sheetTitle}>{sheetTitle}</Text>
          <Text style={styles.sheetBody}>{sheetBody}</Text>

          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.85}
            onPress={onOpenChat}
          >
            <Text style={styles.primaryBtnText}>Open private chat</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: colors.canvas,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.nearBlack,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: colors.mutedText,
    marginTop: 6,
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  topFloatingPill: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.nearBlack,
    marginRight: 8,
  },
  topFloatingPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 14,
    right: 14,
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#C4B7BE',
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.nearBlack,
    marginBottom: 6,
  },
  sheetBody: {
    fontSize: 13,
    color: colors.mutedText,
    lineHeight: 19,
    marginBottom: 18,
  },
  primaryBtn: {
    backgroundColor: colors.brandPink,
    height: 52,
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
