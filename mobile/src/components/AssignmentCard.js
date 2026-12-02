import {Text,View,StyleSheet} from 'react-native';
import StatusBadge from './StatusBadge';
import {borders,colors,shadows,spacing,typography} from '../theme';
export default function AssignmentCard({assignment}) {
  return <View style={styles.card}><StatusBadge status={assignment.status} />
    {assignment.customer_name?<><Text style={styles.title}>Customer</Text><Text style={styles.text}>{assignment.customer_name}</Text></>:null}
    {assignment.biker_name?<><Text style={styles.title}>Assigned biker</Text><Text style={styles.text}>{assignment.biker_name}</Text></>:null}
    {assignment.motorcycle_model?<Text style={styles.text}>{assignment.motorcycle_model}</Text>:null}
    <Text style={styles.title}>{assignment.agreed_fare!=null?'Agreed fare':'Expected fare'}: BDT {Number(assignment.agreed_fare??assignment.expected_fare).toFixed(2)}</Text>
    <Text style={styles.text}>Pickup: {assignment.pickup_label}</Text><Text style={styles.text}>Destination: {assignment.destination_label}</Text>
    {['created_at','assigned_at','started_at','completed_at','cancelled_at'].filter(key=>assignment[key]).map(key=><Text key={key} style={styles.meta}>{key.replace('_at','').replace(/^./,letter=>letter.toUpperCase())}: {new Date(assignment[key]).toLocaleString()}</Text>)}
  </View>;
}
const styles=StyleSheet.create({card:{...borders.default,...shadows.card,padding:spacing.sm,gap:spacing.xs,backgroundColor:colors.surface},title:{...typography.subheading,color:colors.text},text:{...typography.body,color:colors.text},meta:{...typography.caption,color:colors.secondaryText}});
