import { useCallback, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import Screen from '../../components/Screen';
import { EmptyState, ErrorMessage, LoadingIndicator, PrimaryButton, ProfileHeader, RideCard, SecondaryButton } from '../../components';
import LocationField from '../../components/LocationField';
import { LocationPreviewMap } from '../../components/RouteMap';
import { useAuth } from '../../context/AuthContext';
import { createRideService, rideCardData } from '../../services/rideService';
import {subscribeBids} from '../../services/bidService';
import { borders, colors, shadows, spacing, typography } from '../../theme';

export default function CustomerHomeScreen({ navigation }) {
  const { session, profile } = useAuth(); const userId = session.user.id;
  const [pickup, setPickup] = useState(null); const [destination, setDestination] = useState(null);
  const [active, setActive] = useState([]); const [recent, setRecent] = useState([]); const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [validation, setValidation] = useState('');
  const generation = useRef(0);
  const load = useCallback(async () => {
    const current = ++generation.current; setLoading(true); setError('');
    try {
      const service = createRideService();
      const unresolved = await service.reconcile(userId);
      const [open, history] = await Promise.all([service.list(userId), service.list(userId, true)]);
      if (generation.current === current) {
        setActive(open); setRecent(history.slice(0, 3)); setPending(unresolved);
        if (open.length || unresolved) { setPickup(null); setDestination(null); }
      }
    } catch (e) { if (generation.current === current) setError(e.message); }
    finally { if (generation.current === current) setLoading(false); }
  }, [userId]);
  useFocusEffect(useCallback(() => { load(); return () => { generation.current++; }; }, [load]));
  const activeId=active[0]?.id;
  useFocusEffect(useCallback(()=>{if(!activeId)return undefined;return subscribeBids(userId,activeId,load,()=>{});},[userId,activeId,load]));
  function next() {
    if (!pickup || !destination || pickup.placeId === destination.placeId || (pickup.latitude === destination.latitude && pickup.longitude === destination.longitude)) {
      setValidation('Select different pickup and destination locations from the suggestions.'); return;
    }
    Keyboard.dismiss(); setValidation('');
    navigation.navigate('CustomerRoutePreview', { pickup, destination, requestKey: randomUUID() });
  }
  return <Screen>
    <ProfileHeader name={profile?.full_name} eyebrow="RIDE WITH CONFIDENCE" subtitle="Where are you going today?" />
    {active.length || pending ? null : <View style={styles.bookingPanel}>
      <Text accessibilityRole="header" style={styles.bookingTitle}>Where are you going?</Text>
      <Text style={styles.text}>Choose your route to preview the map, distance, and expected travel time.</Text>
      {Platform.OS !== 'android' || !Constants.expoConfig?.extra?.googleMapsAndroidConfigured ? <ErrorMessage message="Map preview is not configured on this device." /> : <>
        <LocationField key={`pickup-${active[0]?.id || 'new'}`} label="Pickup location" onChange={setPickup} disabled={loading || active.length > 0 || Boolean(pending) || Boolean(error)} />
        <LocationField key={`destination-${active[0]?.id || 'new'}`} label="Destination" onChange={setDestination} disabled={loading || active.length > 0 || Boolean(pending) || Boolean(error)} />
        {pickup && destination ? <LocationPreviewMap pickup={pickup} destination={destination} /> : null}
        <ErrorMessage message={validation} />
        <PrimaryButton title="Find a Ride" onPress={next} disabled={loading || !pickup || !destination || active.length > 0 || Boolean(pending) || Boolean(error)} />
      </>}
    </View>}
    {active.length > 0 ? <View style={styles.activeNotice}><Text style={styles.text}>You already have an active ride. Open it below to compare offers or check its status.</Text></View> : null}
    {loading ? <LoadingIndicator label="Loading your rides…" /> : null}
    <ErrorMessage message={error} onRetry={load} />
    {pending ? <View style={styles.group}><Text style={styles.text}>A previous ride request still needs confirmation. Resume it before booking another ride.</Text><SecondaryButton title="Resume posting" onPress={() => navigation.navigate('CustomerPostRide', { pending })} /></View> : null}
    <Text accessibilityRole="header" style={styles.heading}>Your active ride</Text>
    {active.map(ride => <RideCard key={ride.id} ride={rideCardData(ride)} actionLabel={ride.status==='open'?'View bids':'View assignment'} onPress={()=>navigation.navigate(ride.status==='open'?'CustomerBids':'Assignment',{rideId:ride.id})} />)}
    {!loading && !error && !active.length ? <EmptyState title="No active ride" message="Choose pickup and destination to book your next ride." /> : null}
    <Text accessibilityRole="header" style={styles.heading}>Recent destinations</Text>
    {recent.map(ride => <RideCard key={ride.id} ride={rideCardData(ride)} />)}
    {!loading && !error && !recent.length ? <EmptyState title="No recent rides" message="Completed and cancelled rides will appear here." /> : null}
    <SecondaryButton title="Refresh rides" onPress={load} disabled={loading} />
  </Screen>;
}
const styles = StyleSheet.create({ heading: { ...typography.subheading, color: colors.text }, bookingTitle: { ...typography.heading, color: colors.text }, text: { ...typography.body, color: colors.secondaryText }, group: { gap: spacing.sm }, bookingPanel: { ...borders.default, ...shadows.card, gap: spacing.sm, padding: spacing.sm, backgroundColor: colors.surface }, activeNotice: { ...borders.default, borderColor: colors.primary, padding: spacing.sm, backgroundColor: colors.primarySoft } });
