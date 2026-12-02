import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ConfirmDialog from './ConfirmDialog';
import ErrorMessage from './ErrorMessage';
import AppIcon from './AppIcon';
import { borders, colors, spacing, typography } from '../theme';

export default function LogoutAction({ onLogout, disabled = false }) {
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setError('');
    try {
      await onLogout();
      setVisible(false);
    } catch (issue) {
      setError(issue.message || 'Could not log out. Please try again.');
    }
  }

  return <View style={styles.container}>
    <Pressable accessibilityRole="button" accessibilityLabel="Log out" onPress={() => setVisible(true)} disabled={disabled} style={styles.action}>
      <AppIcon name="logout" color={colors.dangerText} />
      <Text style={styles.label}>Log out</Text>
    </Pressable>
    {error ? <ErrorMessage message={error} /> : null}
    <ConfirmDialog
      visible={visible}
      title="Log out?"
      message="You will need to sign in again to access your account."
      confirmLabel="Log out"
      onConfirm={confirm}
      onCancel={() => setVisible(false)}
    />
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  action: { ...borders.default, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, backgroundColor: colors.surface, borderColor: colors.dangerSoft },
  label: { ...typography.button, color: colors.dangerText },
});
