import { useRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, sizes, spacing } from '../theme';

export default function Screen({ children, edges = ['top', 'bottom', 'left', 'right'], scrollRef }) {
  const internalRef = useRef(null);
  const scrollOffset = useRef(0);
  const ref = scrollRef || internalRef;
  function revealFocusedInput() {
    if (Platform.OS !== 'android' || !Keyboard.isVisible()) return;
    requestAnimationFrame(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const scroll = ref.current;
      const viewport = scroll?.getNativeScrollRef();
      if (!input || !viewport) return;
      input.measureInWindow((_x, y, _width, height) => {
        viewport.measureInWindow((_left, top, _w, viewportHeight) => {
          if (input !== TextInput.State.currentlyFocusedInput()) return;
          const bottom = Math.min(top + viewportHeight, Keyboard.metrics()?.screenY ?? Infinity);
          const overlap = y + height + spacing.sm - bottom;
          if (overlap > 0) scroll.scrollTo({ y: scrollOffset.current + overlap, animated: false });
        });
      });
    });
  }
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <KeyboardAvoidingView style={styles.avoid} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView ref={ref} contentContainerStyle={styles.content} onKeyboardDidShow={revealFocusedInput} onLayout={revealFocusedInput} onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  avoid: { flex: 1 },
  content: { width: '100%', maxWidth: sizes.contentWidth, alignSelf: 'center', padding: sizes.screenPadding, gap: spacing.md, flexGrow: 1 },
});
