import AppIcon from '../components/AppIcon';
import { colors, typography } from '../theme';

const icons = { Home: 'home', History: 'history', Profile: 'profile' };

export const tabOptions = ({ route }) => ({
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.secondaryText,
  tabBarLabelPosition: 'below-icon',
  tabBarLabelStyle: { ...typography.label, fontSize: 12, lineHeight: 16 },
  tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 64, paddingTop: 6, elevation: 8 },
  tabBarHideOnKeyboard: true,
  tabBarIcon: ({ color, size }) => <AppIcon name={icons[route.name] || 'history'} color={color} size={size} />,
});
