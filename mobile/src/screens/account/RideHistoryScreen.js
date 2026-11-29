import {useCallback,useRef,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import Screen from '../../components/Screen';
import {EmptyState,ErrorMessage,LoadingIndicator,RideCard,ScreenHeader,SecondaryButton} from '../../components';
import {createHistoryService,historyCard} from '../../services/historyService';
export default function RideHistoryScreen({navigation}){
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[more,setMore]=useState(false);const version=useRef(0);
  const load=useCallback(async(cursor=null)=>{
    const current=++version.current;setLoading(true);setError('');
    try{const data=await createHistoryService().list(cursor);if(current===version.current){setRows(previous=>cursor?[...previous,...data.filter(row=>!previous.some(old=>old.id===row.id))]:data);setMore(data.length===20);}}
    catch(e){if(current===version.current){setError(e.message);setMore(false);}}
    finally{if(current===version.current)setLoading(false);}
  },[]);
  useFocusEffect(useCallback(()=>{load();return()=>{version.current++;};},[load]));
  return <Screen><ScreenHeader title="Ride history" subtitle="Completed and cancelled rides, newest first." />
    {loading?<LoadingIndicator label="Loading history…" />:null}<ErrorMessage message={error} onRetry={()=>load()} />
    {rows.map(row=><RideCard key={row.id} ride={historyCard(row)} actionLabel="View Details" onPress={()=>navigation.navigate('Assignment',{rideId:row.id})} />)}
    {!loading&&!error&&!rows.length?<EmptyState title="No ride history" message="Your completed and cancelled rides will appear here." />:null}
    {more?<SecondaryButton title="Load more" disabled={loading} onPress={()=>load(rows.at(-1))} />:null}
    <SecondaryButton title="Refresh history" disabled={loading} onPress={()=>load()} />
  </Screen>;
}
