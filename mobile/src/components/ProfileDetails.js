import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {useAuth} from '../context/AuthContext';
import {createAccountService} from '../services/accountService';
import { ErrorMessage } from './index';
import AppIcon from './AppIcon';
import { borders, colors, spacing, typography } from '../theme';

const titles = { customer: 'Customer', biker: 'Rider', admin: 'Administrator' };

export default function ProfileDetails({ navigation, role }) {
  const auth = useAuth();
  const [profile, setProfile] = useState(auth.profile || {});
  const [error, setError] = useState('');
  const version = useRef(0);
  const load = useCallback(async () => {
    const current = ++version.current;
    try {
      const value = await createAccountService().profile(auth.session.user.id);
      if (current === version.current) { setProfile(value); setError(''); }
    } catch (issue) {
      if (current === version.current) setError(issue.message);
    }
  }, [auth.session.user.id]);
  useFocusEffect(useCallback(() => { load(); return () => { version.current++; }; }, [load]));

  const accountRole = role || profile.role;
  const actions = [
    { title: 'Edit profile', icon: 'edit', route: 'EditProfile' },
    ...(accountRole === 'customer' ? [{ title: 'Ride history', icon: 'history', route: 'History' }] : []),
    ...(accountRole === 'biker' ? [{ title: 'Ride history', icon: 'history', route: 'RideHistory' }] : []),
    ...(['customer', 'biker'].includes(accountRole) ? [{ title: 'Complaints', icon: 'complaints', route: 'Complaints' }] : []),
  ];

  return <View style={styles.container}>
    <View style={styles.infoCard}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Account information</Text>
      <InfoRow label="Personal information" value={profile.full_name} />
      <InfoRow label="Email address" value={auth.session.user.email} />
      <InfoRow label="Mobile number" value={profile.mobile} />
      <InfoRow label="Account type" value={titles[accountRole] || accountRole} />
    </View>
    <View style={styles.menuCard}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Account</Text>
      {actions.map((action, index) => <Pressable
        key={action.route}
        accessibilityRole="button"
        onPress={() => navigation.navigate(action.route)}
        style={[styles.menuItem, index < actions.length - 1 && styles.divider]}
      >
        <View style={styles.menuIcon}><AppIcon name={action.icon} color={colors.primary} /></View>
        <Text style={styles.menuLabel}>{action.title}</Text>
        <AppIcon name="chevron" color={colors.secondaryText} size={16} />
      </Pressable>)}
    </View>
    <ErrorMessage message={error} onRetry={load} />
  </View>;
}

function InfoRow({ label, value }) {
  return <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || 'Not provided'}</Text>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  infoCard: { ...borders.default, padding: spacing.md, gap: spacing.sm, backgroundColor: colors.surface },
  sectionTitle: { ...typography.subheading, color: colors.text, marginBottom: spacing.xxs },
  infoRow: { gap: spacing.xxs },
  infoLabel: { ...typography.label, color: colors.secondaryText },
  infoValue: { ...typography.body, color: colors.text },
  menuCard: { ...borders.default, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, backgroundColor: colors.surface },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  menuIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  menuLabel: { ...typography.body, color: colors.text, flex: 1 },
});
