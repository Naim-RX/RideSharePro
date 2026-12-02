import { StyleSheet, Text, View } from 'react-native';
import SecondaryButton from './SecondaryButton';
import { borders, colors, spacing, typography } from '../theme';

export default function ErrorMessage({ message, onRetry }) {
  if (!message) return null;
  return <View style={styles.container}><Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.text}>{message}</Text>{onRetry ? <SecondaryButton title="Try again" onPress={onRetry} /> : null}</View>;
}

const styles = StyleSheet.create({
  container: { ...borders.default, borderColor: colors.danger, gap: spacing.xs, padding: spacing.sm, backgroundColor: colors.dangerSoft },
  text: { ...typography.body, color: colors.dangerText },
});
