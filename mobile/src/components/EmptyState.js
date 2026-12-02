import { StyleSheet, Text, View } from 'react-native';
import SecondaryButton from './SecondaryButton';
import { borders, colors, spacing, typography } from '../theme';

export default function EmptyState({ title = 'Nothing here yet', message, actionLabel, onAction }) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? <SecondaryButton title={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...borders.default, borderStyle: 'dashed', gap: spacing.xs, padding: spacing.sm, backgroundColor: colors.surface },
  title: { ...typography.subheading, color: colors.text },
  message: { ...typography.body, color: colors.secondaryText },
});
