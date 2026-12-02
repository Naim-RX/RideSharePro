import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography } from '../../theme';

export default function SplashScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.wordmark}>
        <View style={styles.mark}><Text style={styles.markText}>R</Text></View>
        <Text accessibilityRole="header" style={styles.title}>RideShare Pro</Text>
        <Text style={styles.subtitle}>Motorcycle Ride Sharing</Text>
        <ActivityIndicator accessibilityLabel="Opening RideShare Pro" color={colors.primary} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.sm },
  wordmark: { alignItems: 'center', gap: spacing.xs },
  mark: { width: 56, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  markText: { ...typography.heading, color: colors.buttonText },
  title: { ...typography.title, color: colors.primary },
  subtitle: { ...typography.caption, color: colors.secondaryText },
});
