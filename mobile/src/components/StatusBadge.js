import { StyleSheet, Text, View } from 'react-native';
import { borders, colors, radius, spacing, typography } from '../theme';

const tones = {
  neutral: { backgroundColor: colors.background, color: colors.secondaryText },
  info: { backgroundColor: colors.primarySoft, color: colors.primary },
  success: { backgroundColor: colors.successSoft, color: colors.success },
  warning: { backgroundColor: colors.warningSoft, color: colors.warning },
  error: { backgroundColor: colors.dangerSoft, color: colors.dangerText },
};
const statuses = { open: 'info', assigned: 'info', in_progress: 'warning', pending: 'warning', reviewing:'info',resolved:'success', accepted: 'success', completed: 'success', cancelled: 'neutral', rejected: 'neutral', withdrawn: 'neutral', active: 'success', suspended: 'error' };

export default function StatusBadge({ status = 'open', label, tone }) {
  const appearance = tones[tone || statuses[status]] || tones.neutral;
  const text = label || status.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());
  return <View style={[styles.badge, { backgroundColor: appearance.backgroundColor }]}><Text style={[styles.label, { color: appearance.color }]}>{text}</Text></View>;
}

const styles = StyleSheet.create({
  badge: { ...borders.default, borderRadius: radius.pill, alignSelf: 'flex-start', paddingHorizontal: spacing.xs, paddingVertical: spacing.xxs },
  label: { ...typography.label },
});
