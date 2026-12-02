import { useCallback, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import { EmptyState, ErrorMessage, LoadingIndicator, ScreenHeader, SecondaryButton, StatusBadge } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { createBidService, subscribeBids } from '../../services/bidService';
import { borders, colors, shadows, spacing, typography } from '../../theme';

const groups = [
  { key: 'pending', title: 'Pending offers', statuses: ['pending'] },
  { key: 'accepted', title: 'Accepted offers', statuses: ['accepted'] },
  { key: 'closed', title: 'Rejected or expired', statuses: ['rejected', 'withdrawn'] },
];

function OfferCard({ bid, onOpen }) {
  const selected = bid.status === 'accepted';
  return <View style={[styles.card, selected && styles.selected]}>
    <View style={styles.cardTop}>
      <StatusBadge status={bid.status} />
      <Text style={styles.fare}>BDT {Number(bid.amount).toFixed(2)}</Text>
    </View>
    <View style={styles.location}><Text style={styles.label}>Pickup</Text><Text style={styles.body}>{bid.pickup_label}</Text></View>
    <View style={styles.location}><Text style={styles.label}>Destination</Text><Text style={styles.body}>{bid.destination_label}</Text></View>
    <Text style={styles.meta}>Ride: {bid.ride_status?.replaceAll('_', ' ')}</Text>
    {selected ? <SecondaryButton title="View assignment" onPress={onOpen} /> : null}
  </View>;
}

export default function BikerBidsScreen({ navigation }) {
  const uid = useAuth().session.user.id; const [bids, setBids] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [more, setMore] = useState(false); const [connected, setConnected] = useState(true); const version = useRef(0);
  const load = useCallback(async (cursor = null) => {
    const current = ++version.current; setLoading(true); setError('');
    try { const data = await createBidService().mine(cursor); if (current === version.current) { setBids(previous => cursor ? [...previous, ...data.filter(row => !previous.some(old => old.id === row.id))] : data); setMore(data.length === 20); } }
    catch (e) { if (current === version.current) { setError(e.message); setBids([]); setMore(false); } }
    finally { if (current === version.current) setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => {
    load(); const stop = subscribeBids(uid, null, () => load(), setConnected); const app = AppState.addEventListener('change', state => { if (state === 'active') load(); });
    return () => { version.current++; stop(); app.remove(); };
  }, [uid, load]));
  const leftover = bids.filter(bid => !groups.some(group => group.statuses.includes(bid.status)));
  return <Screen>
    <ScreenHeader title="My offers" subtitle="Track pending, accepted, and declined fare offers." />
    {!connected ? <ErrorMessage message="Live updates disconnected. Refresh to check your bid status." /> : null}
    {loading ? <LoadingIndicator label="Loading your bids…" /> : null}<ErrorMessage message={error} onRetry={() => load()} />
    {groups.map(group => {
      const items = bids.filter(bid => group.statuses.includes(bid.status));
      if (!items.length) return null;
      return <View key={group.key} style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{group.title}</Text>
        {items.map(bid => <OfferCard key={bid.id} bid={bid} onOpen={() => navigation.navigate('Assignment', { rideId: bid.ride_id })} />)}
      </View>;
    })}
    {leftover.map(bid => <OfferCard key={bid.id} bid={bid} onOpen={() => navigation.navigate('Assignment', { rideId: bid.ride_id })} />)}
    {!loading && !error && !bids.length ? <EmptyState title="No fare offers yet" message="Your submitted offers and their status will appear here." /> : null}
    <Text style={styles.note}>Pending offers are not confirmed bookings.</Text>
    {more ? <SecondaryButton title="Load more bids" disabled={loading} onPress={() => load(bids.at(-1))} /> : null}
    <SecondaryButton title="Refresh bids" disabled={loading} onPress={() => load()} />
  </Screen>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { ...typography.subheading, color: colors.text },
  card: { ...borders.default, ...shadows.card, padding: spacing.sm, gap: spacing.sm, backgroundColor: colors.surface },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  fare: { ...typography.heading, color: colors.primary },
  location: { gap: spacing.xxs },
  label: { ...typography.label, color: colors.secondaryText },
  body: { ...typography.body, color: colors.text },
  meta: { ...typography.caption, color: colors.secondaryText },
  note: { ...typography.caption, color: colors.secondaryText },
});
