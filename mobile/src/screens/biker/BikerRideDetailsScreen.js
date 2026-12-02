import { useCallback, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import { ConfirmDialog, ErrorMessage, LoadingIndicator, PrimaryButton, RideCard, ScreenHeader, SecondaryButton, TextField } from '../../components';
import RouteMap from '../../components/RouteMap';
import RouteSummary from '../../components/RouteSummary';
import { useAuth } from '../../context/AuthContext';
import { bikerRideCard, createBikerService, subscribeBiker } from '../../services/bikerService';
import { requestMap } from '../../services/mapsService';
import { validateFare } from '../../services/rideService';
import { decodePolyline } from '../../utils/polyline';
import { borders, colors, shadows, spacing, typography } from '../../theme';
import { createAssignmentService } from '../../services/assignmentService';

export default function BikerRideDetailsScreen({ route, navigation }) {
  const { session } = useAuth(); const rideId = route.params?.rideId;
  const [ride, setRide] = useState(null); const [estimate, setEstimate] = useState(null); const [fare, setFare] = useState('');
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [mapBusy, setMapBusy] = useState(false); const [error, setError] = useState(''); const [mapError, setMapError] = useState(''); const [notice, setNotice] = useState('');
  const [fareError, setFareError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const version = useRef(0); const alive = useRef(false); const bidLock = useRef(false); const mapAbort = useRef(null);
  const load = useCallback(async () => {
    const current = ++version.current; setLoading(true); setError('');
    try {
      const result = await createBikerService().detail(rideId);
      if (alive.current && current === version.current) {
        setRide(result);
        if (!result.proposed_fare && result.expected_fare != null) setFare(value => value || Number(result.expected_fare).toFixed(2));
      }
    } catch (e) {
      try {
        const assignment = await createAssignmentService().active();
        if (assignment?.id === rideId && alive.current && current === version.current) { navigation.replace('Assignment', { rideId }); return; }
      } catch { /* Preserve the original safe availability error. */ }
      if (alive.current && current === version.current) { setRide(null); setEstimate(null); mapAbort.current?.abort(); setMapBusy(false); setError(e.message); }
    }
    finally { if (alive.current && current === version.current) setLoading(false); }
  }, [rideId, navigation]);
  useFocusEffect(useCallback(() => {
    alive.current = true; load();
    const stop = subscribeBiker(session.user.id, load, connected => { if (!connected) { version.current++; setRide(null); setEstimate(null); mapAbort.current?.abort(); setMapBusy(false); setLoading(false); setError('Live availability disconnected. Refresh before bidding.'); } });
    return () => { alive.current = false; version.current++; mapAbort.current?.abort(); stop(); };
  }, [load, session.user.id]));
  async function preview() {
    mapAbort.current?.abort(); const controller = new AbortController(); mapAbort.current = controller; setMapBusy(true); setMapError(''); setEstimate(null);
    try {
      const data = await requestMap({ action: 'biker_route', rideId }, controller.signal);
      const coordinates = decodePolyline(data.encodedPolyline);
      if (!controller.signal.aborted && alive.current) setEstimate({ ...data, coordinates, pickup: data.pickup || coordinates[0], destination: data.destination || coordinates.at(-1) });
    } catch (e) { if (!controller.signal.aborted && alive.current) setMapError(e.message); }
    finally { if (!controller.signal.aborted && alive.current) setMapBusy(false); }
  }
  async function bid() {
    if (bidLock.current || !ride) return;
    if (!validateFare(fare)) { setFareError('Enter a positive BDT fare with at most two decimal places.'); return; }
    bidLock.current = true; setBusy(true); setError(''); setFareError(''); setNotice('');
    try { await createBikerService().bid(rideId, fare); if (alive.current) { setNotice('Bid submitted. Your fare offer is pending.'); await load(); } }
    catch (e) { if (alive.current) setError(e.message); }
    finally { bidLock.current = false; if (alive.current) setBusy(false); }
  }
  const mapsReady = Platform.OS === 'android' && Constants.expoConfig?.extra?.googleMapsAndroidConfigured;
  const offerLocked = Boolean(ride?.bid_status && ride.bid_status !== 'pending');
  return <Screen>
    <ScreenHeader title="Ride request" subtitle="Review the route and the customer’s expected fare before sending your offer." onBack={() => navigation.goBack()} />
    {loading ? <LoadingIndicator label="Checking this ride…" /> : null}{!ride ? <ErrorMessage message={error} onRetry={load} /> : null}
    {ride ? <>
      <RideCard ride={bikerRideCard(ride)} />
      <View style={styles.expected}><Text style={styles.expectedLabel}>Customer’s expected fare</Text><Text style={styles.expectedFare}>BDT {Number(ride.expected_fare).toFixed(2)}</Text></View>
      {ride.proposed_fare ? <View style={styles.currentOffer}><Text style={styles.offerLabel}>Your current offer</Text><Text style={styles.offerFare}>BDT {Number(ride.proposed_fare).toFixed(2)}</Text><Text style={styles.text}>{ride.bid_status}</Text></View> : null}
      {mapsReady ? <SecondaryButton title="Preview route" onPress={preview} loading={mapBusy} disabled={loading || busy || mapBusy} /> : <Text style={styles.text}>Map preview is not configured on this device.</Text>}
      <ErrorMessage message={mapError} />
      {estimate ? <><RouteMap pickup={estimate.pickup} destination={estimate.destination} coordinates={estimate.coordinates} /><RouteSummary pickup={{ label: ride.pickup_label }} destination={{ label: ride.destination_label }} estimate={estimate} /></> : null}
      <View style={styles.offerCard}>
        <Text style={styles.offerTitle}>Your fare offer</Text>
        <Text style={styles.offerHint}>The customer will compare this amount with other offers before selecting a biker.</Text>
        <TextField label="Proposed fare (BDT)" value={fare} onChangeText={value => { setFare(value); setFareError(''); }} keyboardType="decimal-pad" editable={!busy && !offerLocked} maxLength={9} error={fareError} helperText="Enter a positive amount with up to two decimal places." />
      </View>
      <ErrorMessage message={error} onRetry={load} />
      <PrimaryButton title="Submit Offer" onPress={() => {
        Keyboard.dismiss();
        if (!validateFare(fare)) { void bid(); return; }
        setConfirming(true);
      }} loading={busy} disabled={loading || !fare || offerLocked} />
      <ConfirmDialog visible={confirming} title="Send this bid?" message={`Offer BDT ${Number(fare || 0).toFixed(2)} for this ride? This is a fare offer, not a confirmed booking.`} confirmLabel="Confirm bid" onConfirm={() => { setConfirming(false); void bid(); }} onCancel={() => setConfirming(false)} />
      {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
    </> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  text: { ...typography.body, color: colors.secondaryText },
  notice: { ...typography.body, color: colors.success },
  expected: { ...borders.default, ...shadows.card, gap: spacing.xxs, padding: spacing.sm, backgroundColor: colors.surface },
  expectedLabel: { ...typography.label, color: colors.secondaryText },
  expectedFare: { ...typography.heading, color: colors.primary },
  offerCard: { ...borders.default, ...shadows.card, gap: spacing.xs, padding: spacing.sm, backgroundColor: colors.surface },
  offerTitle: { ...typography.subheading, color: colors.text },
  offerHint: { ...typography.caption, color: colors.secondaryText },
  currentOffer: { ...borders.default, borderColor: colors.primary, gap: spacing.xxs, padding: spacing.sm, backgroundColor: colors.primarySoft },
  offerLabel: { ...typography.label, color: colors.primary },
  offerFare: { ...typography.heading, color: colors.text },
});
