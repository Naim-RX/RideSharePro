import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export default function AppIcon({ name, color = colors.secondaryText, size = 20 }) {
  const scale = size / 20;
  const line = { borderColor: color };

  if (name === 'home') {
    return <View style={[styles.icon, { width: size, height: size }]}>
      <View style={[styles.roof, line, { width: 10 * scale, height: 10 * scale }]} />
      <View style={[styles.house, line, { width: 12 * scale, height: 10 * scale }]} />
      <View style={[styles.door, { backgroundColor: color, width: 3 * scale, height: 5 * scale }]} />
    </View>;
  }
  if (name === 'history') {
    return <View style={[styles.clock, line, { width: size * 0.82, height: size * 0.82, borderRadius: size, borderWidth: 1.8 * scale }]}>
      <View style={[styles.clockHand, { backgroundColor: color, height: 5 * scale, left: size * 0.39 }]} />
      <View style={[styles.clockMinute, { backgroundColor: color, width: 5 * scale, top: size * 0.4 }]} />
    </View>;
  }
  if (name === 'profile') {
    return <View style={[styles.icon, { width: size, height: size }]}>
      <View style={[styles.head, line, { width: 7 * scale, height: 7 * scale, borderRadius: size, borderWidth: 1.8 * scale }]} />
      <View style={[styles.shoulders, line, { width: 15 * scale, height: 8 * scale, borderTopLeftRadius: size, borderTopRightRadius: size, borderWidth: 1.8 * scale }]} />
    </View>;
  }
  if (name === 'pickup' || name === 'destination') {
    return <View style={[styles.locationRing, line, {
      width: 14 * scale,
      height: 14 * scale,
      borderRadius: name === 'pickup' ? size : 3 * scale,
      borderWidth: 1.8 * scale,
      transform: name === 'pickup' ? [{ rotate: '45deg' }] : undefined,
    }]}>
      <View style={[styles.locationDot, { width: 4 * scale, height: 4 * scale, borderRadius: size, backgroundColor: color }]} />
    </View>;
  }
  if (name === 'vehicle') {
    return <View style={[styles.vehicle, line, { width: size * 0.84, height: size * 0.44, borderWidth: 1.8 * scale, borderRadius: 4 * scale }]}>
      <View style={[styles.wheel, line, { width: 4 * scale, height: 4 * scale, left: 2 * scale, bottom: -3 * scale }]} />
      <View style={[styles.wheel, line, { width: 4 * scale, height: 4 * scale, right: 2 * scale, bottom: -3 * scale }]} />
    </View>;
  }
  if (name === 'logout') return <Text style={{ color, fontSize: size * 0.9, fontWeight: '700' }}>↪</Text>;
  if (name === 'chevron') return <View style={[styles.chevron, line, { width: size * 0.35, height: size * 0.35, borderTopWidth: 1.8 * scale, borderRightWidth: 1.8 * scale }]} />;
  if (name === 'complaints') {
    return <View style={[styles.alert, line, { width: size * 0.8, height: size * 0.8, borderRadius: size, borderWidth: 1.8 * scale }]}>
      <Text style={{ color, fontSize: size * 0.58, lineHeight: size * 0.72, fontWeight: '700' }}>!</Text>
    </View>;
  }
  if (name === 'edit') return <Text style={{ color, fontSize: size * 0.85, fontWeight: '700' }}>✎</Text>;
  return <View style={[styles.icon, { width: size, height: size }]} />;
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  roof: { position: 'absolute', top: 2, borderTopWidth: 1.8, borderLeftWidth: 1.8, transform: [{ rotate: '45deg' }] },
  house: { position: 'absolute', bottom: 1, borderTopWidth: 1.8, borderLeftWidth: 1.8, borderRightWidth: 1.8 },
  door: { position: 'absolute', bottom: 1 },
  clock: { alignItems: 'center', justifyContent: 'center' },
  clockHand: { position: 'absolute', top: 2, width: 1.6 },
  clockMinute: { position: 'absolute', height: 1.6, left: '50%' },
  head: { position: 'absolute', top: 1 },
  shoulders: { position: 'absolute', bottom: 0, borderBottomWidth: 0 },
  locationRing: { alignItems: 'center', justifyContent: 'center' },
  locationDot: {},
  vehicle: {},
  wheel: { position: 'absolute', borderRadius: 10, backgroundColor: colors.surface },
  alert: { alignItems: 'center', justifyContent: 'center' },
  chevron: { transform: [{ rotate: '45deg' }] },
});
