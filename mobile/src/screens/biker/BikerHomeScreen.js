import { useCallback, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import AssignmentCard from '../../components/AssignmentCard';
import { createAssignmentService } from '../../services/assignmentService';
import { EmptyState, ErrorMessage, LoadingIndicator, ProfileHeader, RideCard, SecondaryButton, StatusBadge } from '../../components';
import AppIcon from '../../components/AppIcon';
import { useAuth } from '../../context/AuthContext';
import { bikerRideCard, createBikerService, subscribeBiker } from '../../services/bikerService';
import { borders, colors, shadows, spacing, typography } from '../../theme';

export default function BikerHomeScreen({ navigation }) {
  const { session, profile } = useAuth(); const uid = session.user.id;
  const [online, setOnline] = useState(false); const [ready, setReady] = useState(false); const [rides, setRides] = useState([]);
  const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [more, setMore] = useState(false); const [connected, setConnected] = useState(true);
  const version = useRef(0); const switching = useRef(false); const alive = useRef(false);
  const [assignment, setAssignment] = useState(null);
  const load = useCallback(async (cursor = null) => {
    if (switching.current) return;
    const current = ++version.current; setLoading(true); setError('');
    try {
      const service = createBikerService(); const [status, currentAssignment] = await Promise.all([service.status(uid), createAssignmentService().active()]);
      if (current !== version.current || !alive.current) return;
      setOnline(status.is_online); setReady(true); setAssignment(currentAssignment);
      const data = status.is_online ? await service.list(false, cursor) : [];
      if (current === version.current && alive.current) { setRides(previous => cursor ? [...previous, ...data.filter(row => !previous.some(old => old.id === row.id))] : data); setMore(data.length === 20); }
    } catch (e) { if (current === version.current && alive.current) { setError(e.message); setRides([]); setReady(false); setOnline(false); } }
    finally { if (current === version.current && alive.current) setLoading(false); }
  }, [uid]);
  useFocusEffect(useCallback(() => {
    alive.current = true; load();
    const unsubscribe = subscribeBiker(uid, () => load(), value => { setConnected(value); if (!value) { version.current++; setRides([]); setLoading(false); setReady(false); } });
    const app = AppState.addEventListener('change', state => { if (state === 'active') load(); });
    return () => { alive.current = false; version.current++; unsubscribe(); app.remove(); };
  }, [uid, load]));
  async function toggle(value) {
    if (switching.current) return; switching.current = true; version.current++; setBusy(true); setError(''); setRides([]);
    let issue;
    try { await createBikerService().availability(value); if (alive.current) setOnline(value); }
    catch (e) { issue = e.message; }
    finally { switching.current = false; if (alive.current) { setBusy(false); await load(); if (issue) setError(issue); } }
  }
  const availabilityDisabled = busy || loading || !ready || Boolean(assignment);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return <Screen>
    <ProfileHeader name={profile?.full_name} eyebrow={greeting} subtitle={online ? 'You are online and ready for new requests.' : 'Go online when you are ready to receive requests.'} onAvatarPress={() => navigation.navigate('Profile')} />
    <View style={[styles.availability, online && styles.availabilityOnline]}>
      <View style={styles.availabilityCopy}>
        <View style={styles.availabilityTitleRow}>
          <Text style={styles.availabilityTitle}>Your availability</Text>
          <StatusBadge label={online ? 'Online' : 'Offline'} tone={online ? 'success' : 'neutral'} />
        </View>
        <Text style={styles.hint}>{assignment ? 'Finish or complete your active ride before changing availability.' : online ? 'Open requests appear below while you stay online.' : 'Add motorcycle details in Profile first, then go online.'}</Text>
      </View>
      <Switch accessibilityLabel="Biker availability" accessibilityState={{ disabled: availabilityDisabled }} value={online} onValueChange={toggle} disabled={availabilityDisabled} trackColor={{ true: colors.primarySoft, false: colors.border }} thumbColor={online ? colors.primary : colors.secondary} style={styles.switch} />
    </View>
    {assignment ? <View style={styles.section}>
      <View style={styles.sectionHeading}><Text accessibilityRole="header" style={styles.sectionTitle}>Active ride</Text><AppIcon name="vehicle" color={colors.primary} /></View>
      <AssignmentCard assignment={assignment} />
      <SecondaryButton title="View assignment" onPress={() => navigation.navigate('Assignment', { rideId: assignment.id })} />
    </View> : null}
    {!connected ? <ErrorMessage message="Live updates disconnected. Refresh to check current availability." /> : null}
    <ErrorMessage message={error} onRetry={() => load()} />
    {loading || busy ? <LoadingIndicator label="Checking available rides…" /> : null}
    <View style={styles.sectionHeading}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Ride requests</Text>
      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Offers')} style={styles.offersLink}>
        <Text style={styles.offersText}>My offers</Text><AppIcon name="chevron" color={colors.primary} size={16} />
      </Pressable>
    </View>
    {!loading && !online && !error && !assignment ? <EmptyState title="You are offline" message="Go online to browse and send fare offers." /> : null}
    {!loading && online && !rides.length && !error ? <EmptyState title="No available rides" message="New open requests will appear here while you are online." /> : null}
    {online && !assignment ? rides.map(ride => <RideCard key={ride.id} ride={bikerRideCard(ride)} actionLabel="View Details" disabled={busy || !ready} onPress={() => navigation.navigate('BikerRideDetails', { rideId: ride.id })} />) : null}
    {more && online ? <SecondaryButton title="Load more" disabled={loading || busy} onPress={() => load(rides.at(-1))} /> : null}
    <SecondaryButton title="Refresh rides" onPress={() => load()} disabled={loading || busy} />
  </Screen>;
}

const styles = StyleSheet.create({
  availability: { ...borders.default, ...shadows.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, padding: spacing.sm, backgroundColor: colors.surface },
  availabilityOnline: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  availabilityCopy: { flex: 1, gap: spacing.xs },
  availabilityTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  availabilityTitle: { ...typography.subheading, color: colors.text },
  hint: { ...typography.caption, color: colors.secondaryText },
  section: { gap: spacing.sm },
  sectionTitle: { ...typography.subheading, color: colors.text },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  offersLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 40 },
  offersText: { ...typography.label, color: colors.primary },
  switch: { minHeight: 48, minWidth: 48 },
});
