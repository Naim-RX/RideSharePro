import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export default function LoadingIndicator({ label = 'Loading…' }) {
  return <View accessibilityLiveRegion="polite" style={styles.container}><ActivityIndicator accessibilityRole="progressbar" accessibilityLabel={label} color={colors.primary} /><Text style={styles.label}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  container: { alignSelf: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center', gap: spacing.xs },
  label: { ...typography.body, color: colors.secondaryText },
});
