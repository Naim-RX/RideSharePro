import { Text, View, StyleSheet } from 'react-native';
import StatusBadge from './StatusBadge';
import { borders, colors, shadows, spacing, typography } from '../theme';

export default function AssignmentCard({ assignment }) {
  return <View style={styles.card}>
    <View style={styles.top}><StatusBadge status={assignment.status} /></View>
    {assignment.customer_name ? <View style={styles.block}><Text style={styles.label}>Customer</Text><Text style={styles.title}>{assignment.customer_name}</Text></View> : null}
    {assignment.biker_name ? <View style={styles.block}><Text style={styles.label}>Assigned biker</Text><Text style={styles.title}>{assignment.biker_name}</Text></View> : null}
    {assignment.motorcycle_model ? <Text style={styles.text}>{assignment.motorcycle_model}</Text> : null}
    <Text style={styles.fare}>{assignment.agreed_fare != null ? 'Agreed fare' : 'Expected fare'}: BDT {Number(assignment.agreed_fare ?? assignment.expected_fare).toFixed(2)}</Text>
    <View style={styles.block}><Text style={styles.label}>Pickup</Text><Text style={styles.text}>{assignment.pickup_label}</Text></View>
    <View style={styles.block}><Text style={styles.label}>Destination</Text><Text style={styles.text}>{assignment.destination_label}</Text></View>
    {['created_at', 'assigned_at', 'started_at', 'completed_at', 'cancelled_at'].filter(key => assignment[key]).map(key => <Text key={key} style={styles.meta}>{key.replace('_at', '').replace(/^./, letter => letter.toUpperCase())}: {new Date(assignment[key]).toLocaleString()}</Text>)}
  </View>;
}

const styles = StyleSheet.create({
  card: { ...borders.default, ...shadows.card, padding: spacing.sm, gap: spacing.sm, backgroundColor: colors.surface },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  block: { gap: spacing.xxs },
  label: { ...typography.label, color: colors.secondaryText },
  title: { ...typography.subheading, color: colors.text },
  text: { ...typography.body, color: colors.text },
  fare: { ...typography.heading, color: colors.primary },
  meta: { ...typography.caption, color: colors.secondaryText },
});
