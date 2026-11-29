import {useCallback,useRef,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Pressable,Text,View,StyleSheet} from 'react-native';
import {ErrorMessage,LoadingIndicator,PrimaryButton,SecondaryButton,TextField} from './index';
import {createHistoryService} from '../services/historyService';
import {colors,spacing,typography} from '../theme';
export default function RatingForm({rideId}){
  const [record,setRecord]=useState(null),[score,setScore]=useState(0),[comment,setComment]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const version=useRef(0),alive=useRef(false),lock=useRef(false);
  const load=useCallback(async()=>{const current=++version.current;setLoading(true);setError('');try{const data=await createHistoryService().rating(rideId);if(current===version.current)setRecord(data);}catch(e){if(current===version.current){setRecord(null);setError(e.message);}}finally{if(current===version.current)setLoading(false);}},[rideId]);
  useFocusEffect(useCallback(()=>{alive.current=true;load();return()=>{alive.current=false;version.current++;};},[load]));
  async function submit(){
    if(lock.current)return;if(!score){setError('Choose a star rating from 1 to 5.');return;}
    lock.current=true;setBusy(true);setError('');
    try{await createHistoryService().rate(rideId,score,comment);if(alive.current){setNotice('Rating submitted.');await load();}}
    catch(e){if(alive.current)setError(e.message);}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  return <View style={styles.group}><Text accessibilityRole="header" style={styles.heading}>Biker rating</Text>
    {loading?<LoadingIndicator label="Checking rating…" />:null}<ErrorMessage message={error} />
    {notice?<Text accessibilityRole="alert" style={styles.text}>{notice}</Text>:null}
    {record?<><Text style={styles.text}>{record.biker_name}</Text>
      {record.score?<><Text style={styles.text}>Your rating: {record.score}/5</Text>{record.feedback?<Text style={styles.text}>{record.feedback}</Text>:null}</>:<>
        <View style={styles.stars}>{[1,2,3,4,5].map(value=><Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${value} ${value===1?'star':'stars'}`} accessibilityState={{checked:score===value,disabled:busy||loading}} disabled={busy||loading} onPress={()=>{setScore(value);setError('');}} style={styles.star}><Text style={styles.starText}>{value<=score?'★':'☆'}</Text></Pressable>)}</View>
        <TextField label="Comment (optional)" value={comment} onChangeText={setComment} maxLength={300} multiline editable={!busy&&!loading} helperText="Up to 300 characters." />
        <PrimaryButton title="Submit Rating" loading={busy} disabled={loading} onPress={()=>{void submit();}} />
      </>}
    </>:null}
    <SecondaryButton title="Refresh rating" disabled={loading||busy} onPress={load} />
  </View>;
}
const styles=StyleSheet.create({group:{gap:spacing.sm},heading:{...typography.subheading,color:colors.text},text:{...typography.body,color:colors.text},stars:{flexDirection:'row'},star:{width:48,height:48,alignItems:'center',justifyContent:'center'},starText:{fontSize:28,color:colors.primary}});
