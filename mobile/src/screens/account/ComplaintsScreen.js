import {useCallback,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {randomUUID} from 'expo-crypto';
import Screen from '../../components/Screen';
import OptionSelector from '../../components/OptionSelector';
import {EmptyState,ErrorMessage,LoadingIndicator,PrimaryButton,ScreenHeader,SecondaryButton,StatusBadge,TextField} from '../../components';
import {complaintCategories,createAccountService,validateComplaint} from '../../services/accountService';
import {borders,colors,spacing,typography} from '../../theme';
export default function ComplaintsScreen({navigation}){
 const [values,setValues]=useState({category:'',rideId:null,description:''}),[errors,setErrors]=useState({}),[rows,setRows]=useState([]),[rides,setRides]=useState([]),[chosen,setChosen]=useState(null),[picker,setPicker]=useState(false);
 const [loading,setLoading]=useState(true),[rideLoading,setRideLoading]=useState(false),[busy,setBusy]=useState(false),[more,setMore]=useState(false),[rideMore,setRideMore]=useState(false),[error,setError]=useState(''),[rideError,setRideError]=useState(''),[submitError,setSubmitError]=useState(''),[notice,setNotice]=useState('');
 const alive=useRef(false),version=useRef(0),rideVersion=useRef(0),lock=useRef(false),request=useRef(null);
 const load=useCallback(async(cursor=null)=>{const current=++version.current;setLoading(true);setError('');try{const data=await createAccountService().complaints(cursor);if(current===version.current){setRows(old=>cursor?[...old,...data.filter(row=>!old.some(previous=>previous.id===row.id))]:data);setMore(data.length===20);}}catch(e){if(current===version.current){setError(e.message);setMore(false);}}finally{if(current===version.current)setLoading(false);}},[]);
 useFocusEffect(useCallback(()=>{alive.current=true;load();return()=>{alive.current=false;version.current++;rideVersion.current++;};},[load]));
 async function loadRides(cursor=null){const current=++rideVersion.current;setRideLoading(true);setRideError('');try{const data=await createAccountService().rides(cursor);if(alive.current&&current===rideVersion.current){setRides(old=>cursor?[...old,...data.filter(row=>!old.some(previous=>previous.id===row.id))]:data);setRideMore(data.length===20);}}catch(e){if(alive.current&&current===rideVersion.current){setRideError(e.message);setRideMore(false);}}finally{if(alive.current&&current===rideVersion.current)setRideLoading(false);}}
 async function submit(){
  if(lock.current)return;const issues=validateComplaint(values);setErrors(issues);if(Object.keys(issues).length)return;
  const payload=JSON.stringify(values);if(request.current?.payload!==payload)request.current={payload,key:randomUUID()};
  lock.current=true;setBusy(true);setSubmitError('');setNotice('');
  try{await createAccountService().complain(values,request.current.key);if(alive.current){request.current=null;setValues({category:'',rideId:null,description:''});setChosen(null);setPicker(false);setNotice('Complaint submitted. Check its status below.');await load();}}
  catch(e){if(alive.current)setSubmitError(e.message);}finally{lock.current=false;if(alive.current)setBusy(false);}
 }
 const text={...typography.body,color:colors.text};
 return <Screen><ScreenHeader title="Complaints" subtitle="Your complaints are private to you and authorized administrators." onBack={()=>navigation.goBack()} />
  <OptionSelector label="Complaint category" options={complaintCategories} value={values.category} onChange={value=>{setValues(old=>({...old,category:value}));setErrors({});}} error={errors.category} disabled={busy} />
  <Text style={text}>Related ride: {chosen?`${chosen.pickup_label} → ${chosen.destination_label}`:'None selected'}</Text>
  <ErrorMessage message={errors.rideId} />
  <SecondaryButton title={picker?'Close ride selection':chosen?'Change related ride':'Select related ride'} disabled={busy} onPress={()=>{setPicker(old=>!old);if(!picker)void loadRides();}} />
  {picker?<View style={{gap:spacing.xs}}>
   <SecondaryButton title="No related ride" disabled={busy} onPress={()=>{setChosen(null);setValues(old=>({...old,rideId:null}));setPicker(false);}} />
   {rideLoading?<LoadingIndicator label="Loading your rides…" />:null}<ErrorMessage message={rideError} onRetry={()=>loadRides()} />
   {rides.map(ride=><SecondaryButton key={ride.id} title={`${new Date(ride.created_at).toLocaleString()}: ${ride.pickup_label} → ${ride.destination_label} (${ride.status})`} disabled={busy||rideLoading} onPress={()=>{setChosen(ride);setValues(old=>({...old,rideId:ride.id}));setPicker(false);setErrors({});}} />)}
   {!rideLoading&&!rideError&&!rides.length?<EmptyState title="No related rides" message="Ride-related complaints require one of your rides. For account issues choose Account." />:null}
   {rideMore?<SecondaryButton title="Load more rides" disabled={rideLoading} onPress={()=>loadRides(rides.at(-1))} />:null}
  </View>:null}
  <TextField label="Description" value={values.description} onChangeText={value=>setValues(old=>({...old,description:value}))} multiline numberOfLines={4} maxLength={2000} editable={!busy} error={errors.description} helperText="Describe what happened in 10–2000 characters." />
  <ErrorMessage message={submitError} /><PrimaryButton title="Submit Complaint" loading={busy} onPress={()=>{void submit();}} />
  {notice?<Text accessibilityRole="alert" style={text}>{notice}</Text>:null}
  <Text accessibilityRole="header" style={{...typography.subheading,color:colors.text}}>Previously submitted</Text>
  {loading?<LoadingIndicator label="Loading complaints…" />:null}<ErrorMessage message={error} onRetry={()=>load()} />
  {rows.map(row=><View key={row.id} style={{...borders.default,padding:spacing.sm,gap:spacing.xs,backgroundColor:colors.surface}}>
   <StatusBadge status={row.status} /><Text style={text}>{complaintCategories.find(c=>c.value===row.category)?.label||'Other'}</Text><Text style={text}>{new Date(row.created_at).toLocaleString()}</Text><Text style={text}>{row.description}</Text>
   {row.ride_id?<Text style={text}>{row.pickup_label} → {row.destination_label}</Text>:null}{row.resolution_note?<Text style={text}>Administrator response: {row.resolution_note}</Text>:null}
  </View>)}
  {!loading&&!error&&!rows.length?<EmptyState title="No complaints submitted" message="Submitted complaints and their status will appear here." />:null}
  {more?<SecondaryButton title="Load more complaints" disabled={loading||busy} onPress={()=>load(rows.at(-1))} />:null}
  <SecondaryButton title="Refresh complaints" disabled={loading||busy} onPress={()=>load()} />
 </Screen>;
}
