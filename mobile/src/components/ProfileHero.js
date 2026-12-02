import { StyleSheet, Text, View } from 'react-native';
import StatusBadge from './StatusBadge';
import { colors, radius, spacing, typography } from '../theme';

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'R';
}

export default function ProfileHero({ name, email, role }) {
  return <View style={styles.card}>
    <View style={styles.avatar}><Text style={styles.initials}>{initials(name)}</Text></View>
    <Text accessibilityRole="header" style={styles.name}>{name || 'RideShare Pro member'}</Text>
    {email ? <Text style={styles.email}>{email}</Text> : null}
    <StatusBadge label={role === 'biker' ? 'Rider' : role === 'admin' ? 'Administrator' : 'Customer'} tone="info" />
  </View>;
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.xs, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  avatar: { width: 76, height: 76, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, marginBottom: spacing.xs },
  initials: { ...typography.title, color: colors.primary },
  name: { ...typography.heading, color: colors.text, textAlign: 'center' },
  email: { ...typography.body, color: colors.secondaryText, textAlign: 'center' },
});
