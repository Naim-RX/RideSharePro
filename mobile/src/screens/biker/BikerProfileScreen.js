import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Screen from '../../components/Screen';
import { ErrorMessage, LoadingIndicator, PrimaryButton, ScreenHeader, StatusBadge, TextField } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { createBikerService } from '../../services/bikerService';
import { borders, colors, shadows, spacing, typography } from '../../theme';
import ProfileDetails from '../../components/ProfileDetails';
import ProfileHero from '../../components/ProfileHero';
import LogoutAction from '../../components/LogoutAction';

export default function BikerProfileScreen({ navigation }) {
  const auth = useAuth(); const [model, setModel] = useState(''); const [plate, setPlate] = useState(''); const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const lock = useRef(false);
  useFocusEffect(useCallback(() => {
    let active = true; setLoading(true);
    createBikerService().status(auth.session.user.id).then(data => { if (active) { setModel(data.motorcycle_model || ''); setPlate(data.plate_number || ''); setOnline(Boolean(data.is_online)); setError(''); } }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth.session.user.id]));
  async function save() {
    if (lock.current) return; lock.current = true; setBusy(true); setError(''); setNotice('');
    try { await createBikerService().motorcycle(model, plate); setNotice('Motorcycle details saved.'); }
    catch (e) { setError(e.message); } finally { setBusy(false); lock.current = false; }
  }
  return <Screen>
    <ScreenHeader title="Rider profile" subtitle="Your account and motorcycle details." />
    <ProfileHero name={auth.profile?.full_name} email={auth.session.user.email} role="biker" />
    <ProfileDetails navigation={navigation} role="biker" />
    <View style={styles.card}>
      <View style={styles.vehicleHeading}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Motorcycle</Text>
        <StatusBadge label={online ? 'Online' : 'Offline'} tone={online ? 'success' : 'neutral'} />
      </View>
      <Text style={styles.hint}>Customers see this model on your fare offers. You must save a model and plate before going online.</Text>
      {loading ? <LoadingIndicator label="Loading your motorcycle…" /> : null}
      <TextField label="Motorcycle model" value={model} onChangeText={setModel} editable={!busy && !loading} maxLength={80} />
      <TextField label="Plate number" value={plate} onChangeText={setPlate} editable={!busy && !loading} autoCapitalize="characters" maxLength={40} />
      <PrimaryButton title="Save motorcycle" onPress={save} loading={busy} disabled={loading} />
    </View>
    <ErrorMessage message={error} />
    {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
    <LogoutAction onLogout={auth.logout} disabled={busy} />
  </Screen>;
}

const styles = StyleSheet.create({
  card: { ...borders.default, ...shadows.card, gap: spacing.sm, padding: spacing.sm, backgroundColor: colors.surface },
  vehicleHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  sectionTitle: { ...typography.subheading, color: colors.text },
  hint: { ...typography.caption, color: colors.secondaryText },
  notice: { ...typography.body, color: colors.success },
});
