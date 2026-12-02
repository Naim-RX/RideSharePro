import { StyleSheet } from 'react-native';
import { borders, colors, shadows, sizes, spacing, typography } from '../../theme';

export default StyleSheet.create({
  form: { gap: spacing.sm },
  formCard: { ...borders.default, ...shadows.card, gap: spacing.sm, padding: spacing.sm, backgroundColor: colors.surface },
  hero: { gap: spacing.xs, paddingTop: spacing.md },
  eyebrow: { ...typography.caption, color: colors.primary, fontWeight: '700', letterSpacing: 0.8 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  footerText: { ...typography.body, color: colors.secondaryText },
  link: { minHeight: sizes.buttonHeight, justifyContent: 'center', paddingHorizontal: spacing.xs },
  linkText: { ...typography.button, color: colors.primary },
  note: { ...typography.caption, color: colors.secondaryText },
  notice: { ...typography.body, color: colors.primary },
});
