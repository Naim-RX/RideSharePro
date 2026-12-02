import { forwardRef, useId, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { borders, colors, sizes, spacing, typography } from '../theme';

const TextField = forwardRef(function TextField({ label, error, helperText, leading, trailing, onFocus, onBlur, editable = true, multiline = false, ...props }, ref) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.container}>
      <Text nativeID={id} style={styles.label}>{label}</Text>
      <View style={[styles.field, focused && borders.focused, error && borders.invalid, !editable && styles.disabled]}>
        {leading}
        <TextInput
          {...props}
          ref={ref}
          editable={editable}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityLabelledBy={id}
          accessibilityHint={error || helperText}
          placeholderTextColor={colors.secondaryText}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={[styles.input, multiline && styles.multiline]}
        />
        {trailing}
      </View>
      {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
});

export default TextField;

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { ...typography.label, color: colors.text },
  field: { ...borders.default, minHeight: sizes.inputHeight, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.sm },
  input: { ...typography.body, flex: 1, minWidth: 0, minHeight: sizes.inputHeight, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, color: colors.text },
  disabled: { backgroundColor: colors.mutedSurface },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  error: { ...typography.caption, color: colors.dangerText },
  helper: { ...typography.caption, color: colors.secondaryText },
});
