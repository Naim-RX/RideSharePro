import { colors, typography } from '../theme';

// Both participant roles use the same labels, targets and keyboard behavior.
export const tabOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.secondaryText,
  tabBarLabelPosition: 'beside-icon',
  tabBarLabelStyle: { ...typography.label },
  tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 56 },
  tabBarHideOnKeyboard: true,
  tabBarIcon: () => null,
};
