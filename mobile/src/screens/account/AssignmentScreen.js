import { useCallback, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import { ConfirmDialog, EmptyState, ErrorMessage, LoadingIndicator, PrimaryButton, ScreenHeader, SecondaryButton } from '../../components';
import AssignmentCard from '../../components/AssignmentCard';
import RatingForm from '../../components/RatingForm';
import { useAuth } from '../../context/AuthContext';
import { createLifecycleService, lifecycleAction } from '../../services/lifecycleService';
import { createAssignmentService } from '../../services/assignmentService';
import { colors, spacing, typography } from '../../theme';
import { subscribeBids } from '../../services/bidService';

export default function AssignmentScreen({ navigation, route }) {
  const auth = useAuth(), uid = auth.session.user.id, requestedId = route.params?.rideId;
  const [pending, setPending] = useState(null), [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [actionError, setActionError] = useState('');
  const lock = useRef(false), alive = useRef(false);
  const [assignment, setAssignment] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [connected, setConnected] = useState(true); const version = useRef(0);
  const load = useCallback(async () => {
    const current = ++version.current; setLoading(true); setError('');
    try {
      const rideId = requestedId || (await createAssignmentService().active())?.id;
      if (!rideId) { if (current === version.current) { setAssignment(null); } return; }
      const value = await createLifecycleService().get(rideId);
      if (current === version.current) setAssignment(value);
    } catch (e) { if (current === version.current) { setAssignment(null); setError(e.message); } }
    finally { if (current === version.current) setLoading(false); }
  }, [requestedId]);
  useFocusEffect(useCallback(() => {
    alive.current = true; load(); const stop = subscribeBids(uid, requestedId || null, load, setConnected); const app = AppState.addEventListener('change', state => { if (state === 'active') load(); });
    return () => { alive.current = false; version.current++; stop(); app.remove(); };
  }, [uid, requestedId, load]));
  async function confirm() {
    if (lock.current || !pending || !assignment) return; lock.current = true; setBusy(true); setActionError(''); setNotice('');
    try { await createLifecycleService().transition(assignment.id, pending.status); if (alive.current) { setPending(null); setNotice(pending.status === 'cancelled' ? 'Ride cancelled.' : pending.status === 'completed' ? 'Ride completed.' : 'Ride started.'); await load(); } }
    catch (e) { if (alive.current) setActionError(e.message); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  const action = lifecycleAction(auth.profile.role, assignment?.status);
  const stacked = Boolean(requestedId);
  return <Screen>
    <ScreenHeader title={stacked ? 'Ride details' : 'Active ride'} subtitle={stacked ? undefined : 'Customer, fare, and ride actions for your current assignment.'} onBack={stacked ? () => navigation.goBack() : undefined} />
    {!connected ? <ErrorMessage message="Live updates disconnected. Refresh to check this assignment." /> : null}
    {loading ? <LoadingIndicator label="Loading assignment…" /> : null}<ErrorMessage message={error} onRetry={load} />
    {assignment ? <View style={styles.section}><AssignmentCard assignment={assignment} /></View> : !loading && !error ? <EmptyState title={stacked ? 'Ride unavailable' : 'No active ride'} message={stacked ? 'Refresh to check this ride.' : 'Accepted rides will appear here until you complete them.'} /> : null}
    {auth.profile.role === 'customer' && assignment?.status === 'completed' ? <RatingForm key={assignment.id} rideId={assignment.id} /> : null}
    {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
    {action ? <PrimaryButton title={action.label} disabled={loading || busy || !connected} onPress={() => { setPending(action); setActionError(''); }} /> : null}
    {auth.profile.role === 'customer' && assignment?.status === 'in_progress' ? <Text style={styles.text}>The ride has started. Customer cancellation is no longer available.</Text> : null}
    {auth.profile.role === 'biker' && assignment?.status === 'assigned' ? <Text style={styles.text}>Start the ride after you meet the customer at pickup. Contact is handled outside the app.</Text> : null}
    <ConfirmDialog visible={Boolean(pending)} title={pending?.label} message={`${pending?.message || ''}${actionError ? '\n\n' + actionError : ''}`} loading={busy} onConfirm={() => { void confirm(); }} onCancel={() => { if (!lock.current) setPending(null); }} />
    <SecondaryButton title="Refresh ride" onPress={load} disabled={loading || busy} />
  </Screen>;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  text: { ...typography.body, color: colors.secondaryText },
  notice: { ...typography.body, color: colors.success },
});
