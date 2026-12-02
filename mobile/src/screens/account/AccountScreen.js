import { StyleSheet, Text } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import Screen from '../../components/Screen';
import { ScreenHeader } from '../../components';
import ProfileDetails from '../../components/ProfileDetails';
import ProfileHero from '../../components/ProfileHero';
import LogoutAction from '../../components/LogoutAction';
import { colors, spacing, typography } from '../../theme';

export default function AccountScreen({ role,navigation }) {
  const auth = useAuth();
  const titles = { customer: 'Your profile', biker: 'Your profile', admin: 'Administrator profile' };
  return (
    <Screen>
      <ScreenHeader title={titles[role]} subtitle="Your account, all in one place." />
      <ProfileHero name={auth.profile?.full_name} email={auth.session.user.email} role={role} />
      {role === 'admin' ? <Text style={styles.secondary}>Use the administrator web application to manage RideShare Pro.</Text> : null}
      <ProfileDetails navigation={navigation} role={role} />
      <LogoutAction onLogout={auth.logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  secondary: { ...typography.body, color: colors.secondaryText, marginBottom: spacing.xs },
});
