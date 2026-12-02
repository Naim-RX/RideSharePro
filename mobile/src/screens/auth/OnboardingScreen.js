import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import { PrimaryButton, SecondaryButton } from '../../components';
import { borders, colors, radius, spacing, typography } from '../../theme';
import { completeOnboarding } from '../../services/onboarding';

const steps = [
  ['01', 'Set your route', 'Choose your pickup and destination from Google Maps suggestions.'],
  ['02', 'Compare offers', 'Receive fare offers from available bikers and compare them clearly.'],
  ['03', 'Choose your ride', 'Select the offer that suits you and manage the ride in one place.'],
];

export default function OnboardingScreen({ navigation }) {
  const [saving, setSaving] = useState(false);
  const continueToLogin = async () => {
    if (saving) return;
    setSaving(true);
    try { await completeOnboarding(); } finally { navigation.replace('Login'); }
  };
  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.mark}><Text style={styles.markText}>R</Text></View>
        <Text accessibilityRole="header" style={styles.title}>Ride smarter across campus.</Text>
        <Text style={styles.subtitle}>RideShare Pro helps you request a motorcycle ride, compare fares, and choose with confidence.</Text>
      </View>
      <View style={styles.steps}>
        {steps.map(([number, title, detail]) => <View key={number} style={styles.step}><Text style={styles.number}>{number}</Text><View style={styles.stepCopy}><Text style={styles.stepTitle}>{title}</Text><Text style={styles.stepDetail}>{detail}</Text></View></View>)}
      </View>
      <View style={styles.actions}><PrimaryButton title="Get Started" onPress={() => { void continueToLogin(); }} loading={saving} /><SecondaryButton title="Skip" onPress={() => { void continueToLogin(); }} disabled={saving} /></View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.sm, paddingTop: spacing.lg },
  mark: { width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  markText: { ...typography.heading, color: colors.buttonText },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.secondaryText },
  steps: { gap: spacing.sm },
  step: { ...borders.default, flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, backgroundColor: colors.surface },
  number: { ...typography.label, color: colors.primary, paddingTop: spacing.xxs },
  stepCopy: { flex: 1, gap: spacing.xxs },
  stepTitle: { ...typography.subheading, color: colors.text },
  stepDetail: { ...typography.body, color: colors.secondaryText },
  actions: { marginTop: 'auto', gap: spacing.xs },
});
