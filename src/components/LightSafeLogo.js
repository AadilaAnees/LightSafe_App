import React from 'react';
import { View, Image, StyleSheet } from 'react-native';

export default function LightSafeLogo({ size = 180, emblemOnly = false }) {
  const source = emblemOnly
    ? require('../../assets/emblem_transparent.png')
    : require('../../assets/logo_transparent.png');

  return (
    <View style={styles.container}>
      <Image
        source={source}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
