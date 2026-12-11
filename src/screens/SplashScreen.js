import React, { useEffect } from 'react';
import { View, StyleSheet, Image, Dimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export default function SplashScreen({ navigation }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('Welcome');
    }, 2500);
    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor="#E0428C" translucent />
      <View style={styles.logoWrapper}>
        <Image
          source={require('../../assets/logo_transparent.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
    </View>
  );
}

const { width } = Dimensions.get('window');
const LOGO_WIDTH = Math.min(width * 0.62, 260);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0428C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoWrapper: {
    width: LOGO_WIDTH,
    height: LOGO_WIDTH * (1316 / 990),
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
});
