import {getSupabase} from './supabase';
export function lifecycleAction(role,status){
  if(role==='customer' && ['open','assigned'].includes(status))return {status:'cancelled',label:'Cancel ride',message:'Cancel this ride? This cannot be undone.'};
  if(role==='biker' && status==='assigned')return {status:'in_progress',label:'Start ride',message:'Start this ride after meeting the customer at pickup?'};
  if(role==='biker' && status==='in_progress')return {status:'completed',label:'Complete ride',message:'Confirm that you have reached the destination and completed this ride?'};
  return null;
}
export function createLifecycleService(client=getSupabase()){
  return {
    async get(rideId){
      const {data,error}=await client.rpc('get_ride_details',{p_ride_id:rideId});
      if(error||!data?.[0])throw new Error('Could not load this ride. Check your access and connection, then refresh.');
      return data[0];
    },
    async transition(rideId,status){
      const {data,error}=await client.rpc('transition_ride',{p_ride_id:rideId,p_status:status});
      if(error?.code==='42501')throw new Error('Your account is not permitted to update this ride.');
      if(error?.code==='23514')throw new Error('This action is no longer available. Cancel and refresh the ride status.');
      if(error||data!==rideId)throw new Error('Could not confirm the change. Check your connection and retry the same action.');
      return data;
    },
  };
}
