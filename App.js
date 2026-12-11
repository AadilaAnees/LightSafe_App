import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

// Auth Stack Screens
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterDetailsScreen from './src/screens/RegisterDetailsScreen';
import VerifyOTPScreen from './src/screens/VerifyOTPScreen';
import FaceRecognitionScreen from './src/screens/FaceRecognitionScreen';
import VerificationSuccessScreen from './src/screens/VerificationSuccessScreen';
import VerificationRetryScreen from './src/screens/VerificationRetryScreen';
import PrivacyConcernScreen from './src/screens/PrivacyConcernScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';

// Core Dashboard Screens
import HomeScreen from './src/screens/HomeScreen';
import RequestFlowScreen from './src/screens/RequestFlowScreen';
import HelperFlowScreen from './src/screens/HelperFlowScreen';
import MapScreen from './src/screens/MapScreen';
import WellnessScreen from './src/screens/WellnessScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import MentorsScreen from './src/screens/MentorsScreen';
import ChatScreen from './src/screens/ChatScreen';
import RewardsScreen from './src/screens/RewardsScreen';
import HelperCompletionScreen from './src/screens/HelperCompletionScreen';
import AboutScreen from './src/screens/AboutScreen';
import PharmaciesScreen from './src/screens/PharmaciesScreen';

import colors from './src/theme/colors';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// Inject global styles on web to ensure full viewport height and prevent middle-screen floating
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const styleId = 'lightsafe-web-root-styles';
  if (!document.getElementById(styleId)) {
    const styleTag = document.createElement('style');
    styleTag.id = styleId;
    styleTag.textContent = `
      html, body, #root {
        height: 100% !important;
        min-height: 100% !important;
        min-height: -webkit-fill-available !important;
        margin: 0 !important;
        padding: 0 !important;
        background-color: ${colors.canvas} !important;
      }
      #root {
        display: flex !important;
        flex-direction: column !important;
      }
    `;
    document.head.appendChild(styleTag);
  }
}

function MainTabNavigator() {
  const isWeb = Platform.OS === 'web';
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.nearBlack,
        tabBarInactiveTintColor: colors.mutedText,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: -2,
        },
        tabBarStyle: isWeb
          ? {
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: colors.white,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              height: 72,
              paddingBottom: 12,
              paddingTop: 8,
              zIndex: 9999,
            }
          : {
              position: 'absolute',
              bottom: 16,
              left: 20,
              right: 20,
              elevation: 8,
              backgroundColor: colors.white,
              borderRadius: 28,
              height: 72,
              paddingBottom: 10,
              paddingTop: 8,
              borderWidth: 1,
              borderColor: colors.border,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.08,
              shadowRadius: 16,
            },
        tabBarIcon: ({ color, focused }) => {
          if (route.name === 'Home') {
            return (
              <View
                style={
                  focused
                    ? {
                        backgroundColor: colors.brandPink,
                        paddingHorizontal: 16,
                        paddingVertical: 4,
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }
                    : null
                }
              >
                <Ionicons
                  name={focused ? 'home-sharp' : 'home-outline'}
                  size={20}
                  color={focused ? colors.nearBlack : colors.nearBlack}
                />
              </View>
            );
          }
          if (route.name === 'Wellness') {
            return (
              <Ionicons
                name={focused ? 'heart' : 'heart-outline'}
                size={22}
                color={focused ? colors.brandPink : colors.nearBlack}
              />
            );
          }
          if (route.name === 'Rewards') {
            return (
              <Ionicons
                name={focused ? 'gift' : 'gift-outline'}
                size={22}
                color={focused ? colors.brandPink : colors.nearBlack}
              />
            );
          }
          if (route.name === 'Profile') {
            return (
              <Ionicons
                name={focused ? 'person' : 'person-outline'}
                size={22}
                color={focused ? colors.brandPink : colors.nearBlack}
              />
            );
          }
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Wellness" component={WellnessScreen} />
      <Tab.Screen name="Rewards" component={RewardsScreen} />
      <Tab.Screen name="Profile" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  // Register the PWA service worker on web platform only
  useEffect(() => {
    if (Platform.OS === 'web' && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/service-worker.js')
          .then((reg) => console.log('[SW] Registered, scope:', reg.scope))
          .catch((err) => console.warn('[SW] Registration failed:', err));
      });
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false }}>
          {/* Auth Stack */}
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="RegisterDetails" component={RegisterDetailsScreen} />
          <Stack.Screen name="VerifyOTP" component={VerifyOTPScreen} />
          <Stack.Screen name="VerificationRetry" component={VerificationRetryScreen} />
          <Stack.Screen name="FaceRecognition" component={FaceRecognitionScreen} />
          <Stack.Screen name="VerificationSuccess" component={VerificationSuccessScreen} />
          <Stack.Screen name="PrivacyConcern" component={PrivacyConcernScreen} />

          {/* Core App */}
          <Stack.Screen name="MainTabs" component={MainTabNavigator} />
          <Stack.Screen name="RequestFlow" component={RequestFlowScreen} />
          <Stack.Screen name="HelperFlow" component={HelperFlowScreen} />
          <Stack.Screen name="Mentors" component={MentorsScreen} />
          <Stack.Screen name="Chat" component={ChatScreen} />
          <Stack.Screen name="Rewards" component={RewardsScreen} />
          <Stack.Screen name="HelperCompletion" component={HelperCompletionScreen} />
          <Stack.Screen name="About" component={AboutScreen} />
          <Stack.Screen name="Pharmacies" component={PharmaciesScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </GestureHandlerRootView>
  );
}