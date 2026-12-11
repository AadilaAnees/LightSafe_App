import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Rect, Path, Circle, Line } from 'react-native-svg';
import colors from '../theme/colors';

/**
 * Stylized approximate meeting area map preview shared by S10 (Requester) and S14 (Helper).
 */
export default function MeetingAreaMapPreview({ onOpenFullMap }) {
  return (
    <View style={styles.mapCardContainer}>
      <Svg width="100%" height={170} viewBox="0 0 320 170">
        <Rect width="320" height="170" fill="#F4F8F4" />

        <Path d="M 20 10 L 80 10 L 80 60 L 20 60 Z" fill="#E7EFE6" />
        <Path d="M 100 10 L 190 10 L 190 70 L 100 70 Z" fill="#E7EFE6" />
        <Path d="M 210 10 L 300 10 L 300 50 L 210 50 Z" fill="#E7EFE6" />
        <Path d="M 20 80 L 80 80 L 80 150 L 20 150 Z" fill="#E7EFE6" />
        <Path d="M 100 90 L 170 90 L 170 160 L 100 160 Z" fill="#E7EFE6" />
        <Path d="M 190 70 L 300 70 L 300 160 L 190 160 Z" fill="#E7EFE6" />

        <Line x1="0" y1="70" x2="320" y2="70" stroke="#FFFFFF" strokeWidth="14" />
        <Line x1="90" y1="0" x2="90" y2="170" stroke="#FFFFFF" strokeWidth="14" />
        <Line x1="180" y1="0" x2="180" y2="170" stroke="#FFFFFF" strokeWidth="14" />

        <Path
          d="M 90 135 C 130 135, 150 110, 205 92"
          stroke={colors.brandPink}
          strokeWidth="3"
          strokeDasharray="4 4"
          fill="none"
        />

        <Circle cx="90" cy="135" r="7" fill={colors.nearBlack} />
        <Circle cx="90" cy="135" r="3" fill={colors.white} />

        <Circle
          cx="205"
          cy="92"
          r="28"
          fill="rgba(255, 29, 141, 0.15)"
          stroke="rgba(255, 29, 141, 0.4)"
          strokeWidth="1.5"
        />
        <Circle cx="205" cy="92" r="8" fill={colors.brandPink} />
        <Circle cx="205" cy="92" r="3" fill={colors.white} />
      </Svg>

      <View style={styles.mapFloatingChip}>
        <Text style={styles.mapFloatingChipText}>Approximate meeting area</Text>
      </View>

      <TouchableOpacity
        style={styles.mapFloatingBtn}
        activeOpacity={0.8}
        onPress={onOpenFullMap}
      >
        <Text style={styles.mapFloatingBtnText}>View map ↗</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  mapCardContainer: {
    backgroundColor: colors.white,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
    marginBottom: 20,
  },
  mapFloatingChip: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapFloatingChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.nearBlack,
  },
  mapFloatingBtn: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapFloatingBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.nearBlack,
  },
});
