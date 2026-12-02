import { useEffect, useState } from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '../screens/auth/LoginScreen';
import RegistrationScreen from '../screens/auth/RegistrationScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';
import { colors } from '../theme';
import SplashScreen from '../screens/auth/SplashScreen';
import { hasCompletedOnboarding } from '../services/onboarding';

const Stack = createNativeStackNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: colors.primary, background: colors.background, card: colors.surface, text: colors.text, border: colors.border } };

export default function AuthNavigator() {
  const [onboardingReady, setOnboardingReady] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  useEffect(() => {
    let active = true;
    hasCompletedOnboarding().then((value) => {
      if (active) { setHasCompleted(value); setOnboardingReady(true); }
    }).catch(() => { if (active) setOnboardingReady(true); });
    return () => { active = false; };
  }, []);
  if (!onboardingReady) return <SplashScreen />;
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator
        initialRouteName={hasCompleted ? 'Login' : 'Onboarding'}
        screenOptions={{
          headerShown: false,
          animation: 'none',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Registration" component={RegistrationScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
