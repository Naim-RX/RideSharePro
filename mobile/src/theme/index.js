export const colors = {
  primary: '#087F5B',
  primaryPressed: '#066A4C',
  background: '#F5F7F6',
  surface: '#FFFFFF',
  text: '#172B24',
  secondary: '#64748B',
  secondaryText: '#526B62',
  border: '#DDE5E1',
  buttonText: '#FFFFFF',
  danger: '#DC2626',
  dangerText: '#B91C1C',
  success: '#16A34A',
  warning: '#B45309',
  primarySoft: '#DDF5E9',
  successSoft: '#DCFCE7',
  warningSoft: '#FFF7ED',
  dangerSoft: '#FEF2F2',
  mutedSurface: '#EEF3F0',
  overlay: 'rgba(23, 43, 36, 0.48)',
};

export const spacing = { xxs: 4, xs: 8, sm: 16, md: 24, lg: 32, xl: 40 };
export const radius = { sm: 8, md: 12, pill: 999 };
export const sizes = { buttonHeight: 48, inputHeight: 52, screenPadding: 16, contentWidth: 480 };

// No fontFamily override: Android and iOS use their system fonts.
export const typography = {
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  heading: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  subheading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24 },
  button: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 14, lineHeight: 20 },
};

export const borders = {
  default: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  focused: { borderColor: colors.primary, borderWidth: 2 },
  invalid: { borderColor: colors.danger },
};

export const shadows = {
  card: {
    shadowColor: '#172B24',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
};
