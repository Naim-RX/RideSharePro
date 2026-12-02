import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import { ConfirmDialog, ErrorMessage, PrimaryButton, ScreenHeader, TextField } from '../../components';
import RouteSummary from '../../components/RouteSummary';
import { useAuth } from '../../context/AuthContext';
import { createRideService, validateDraft, validateFare } from '../../services/rideService';
import { borders, colors, shadows, spacing, typography } from '../../theme';

export default function CustomerPostRideScreen({ navigation, route }) {
  const params = route.params || {}; const { pickup, destination, estimate, pending, requestKey } = params;
  const { session } = useAuth();
  const [fare, setFare] = useState(pending?.fare || ''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(Boolean(pending)); const lock = useRef(false); const submittedDraft = useRef(pending || null);
  const [invalid, setInvalid] = useState('');
  const [confirming, setConfirming] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  async function post() {
    if (lock.current) return;
    if (!validateFare(fare)) { setInvalid('Enter a fare from BDT 0.01 to 999999.99, with at most two decimal places.'); return; }
    const draft = submittedDraft.current || { requestKey, pickupPlaceId: pickup?.placeId, destinationPlaceId: destination?.placeId,
      pickupLabel: pickup?.customerLabel, destinationLabel: destination?.customerLabel, mode: estimate?.mode, fare: fare.trim() };
    if (!validateDraft(draft)) { setError('Route details are missing. Return Home and confirm a new route.'); return; }
    lock.current = true; submittedDraft.current = draft; setAttempted(true); setBusy(true); setError(''); setInvalid('');
    try {
      await createRideService().submit(session.user.id, draft);
      if (alive.current) navigation.reset({ index: 0, routes: [{ name: 'customerAccount' }] });
    } catch (e) { if (alive.current) setError(e.message); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <Screen>
    <ScreenHeader title="Request a ride" subtitle="Set the fare you expect to pay. Bikers will send their offers." onBack={busy ? undefined : () => navigation.goBack()} />
    <View style={styles.card}><RouteSummary pickup={pickup || { label: pending?.pickupLabel || 'Pickup not selected' }} destination={destination || { label: pending?.destinationLabel || 'Destination not selected' }} estimate={estimate} /></View>
    <View style={styles.fareCard}><Text style={styles.fareHeading}>Your expected fare</Text><Text style={styles.fareHint}>Enter a fair amount in BDT. You will compare biker offers before assigning anyone.</Text><TextField label="Expected fare (BDT)" value={fare} onChangeText={value => { setFare(value); setInvalid(''); }} keyboardType="decimal-pad" editable={!busy && !attempted} error={invalid} maxLength={9} /></View>
    <ErrorMessage message={error} />
    {attempted && !busy ? <Text style={{ ...typography.caption, color: colors.secondaryText }}>Retry uses the same ride details so a connection failure cannot create a duplicate.</Text> : null}
    <PrimaryButton title={attempted && !busy ? 'Retry Post Ride' : 'Post Ride'} loading={busy} onPress={() => {
      Keyboard.dismiss();
      if (attempted || !validateFare(fare)) { void post(); return; }
      setConfirming(true);
    }} />
    <ConfirmDialog visible={confirming} title="Post this ride?" message={`Offer BDT ${Number(fare || 0).toFixed(2)} for this route? Bikers will be able to send you bids.`} confirmLabel="Confirm posting" onConfirm={() => { setConfirming(false); void post(); }} onCancel={() => setConfirming(false)} />
  </Screen>;
}
const styles = StyleSheet.create({ card: { ...borders.default, ...shadows.card, backgroundColor: colors.surface }, fareCard: { ...borders.default, ...shadows.card, gap: spacing.xs, padding: spacing.sm, backgroundColor: colors.surface }, fareHeading: { ...typography.subheading, color: colors.text }, fareHint: { ...typography.caption, color: colors.secondaryText } });
