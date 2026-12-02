import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PrimaryButton from './PrimaryButton';
import SecondaryButton from './SecondaryButton';
import { borders, colors, shadows, sizes, spacing, typography } from '../theme';

export default function ConfirmDialog({ visible = false, title, message, onConfirm, onCancel, confirmLabel = 'Confirm', cancelLabel = 'Cancel', loading = false, disabled = false }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!loading) onCancel?.(); }}>
      <SafeAreaView style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <PrimaryButton title={confirmLabel} onPress={onConfirm} loading={loading} disabled={disabled || !onConfirm} />
          <SecondaryButton title={cancelLabel} onPress={onCancel} disabled={loading} />
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.sm, backgroundColor: colors.overlay },
  dialog: { ...borders.default, ...shadows.card, width: '100%', maxWidth: sizes.contentWidth, maxHeight: '90%', backgroundColor: colors.surface },
  content: { padding: spacing.md, gap: spacing.sm },
  title: { ...typography.heading, color: colors.text },
  message: { ...typography.body, color: colors.secondaryText },
});
