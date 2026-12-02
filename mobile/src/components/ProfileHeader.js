import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'R';
}

export default function ProfileHeader({ name, eyebrow = 'RideShare Pro', subtitle, onAvatarPress }) {
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text accessibilityRole="header" style={styles.name}>{name || 'Welcome'}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={onAvatarPress} disabled={!onAvatarPress} style={styles.avatar}>
        <Text style={styles.initials}>{initials(name)}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  copy: { flex: 1, gap: spacing.xxs },
  eyebrow: { ...typography.caption, color: colors.secondaryText },
  name: { ...typography.heading, color: colors.text },
  subtitle: { ...typography.body, color: colors.secondaryText },
  avatar: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  initials: { ...typography.button, color: colors.primary },
});
