import {getSupabase} from './supabase';
export function historyCard(row){return {status:row.status,pickupLabel:row.pickup_label,destinationLabel:row.destination_label,dateLabel:new Date(row.created_at).toLocaleString(),fareLabel:`BDT ${Number(row.agreed_fare??row.expected_fare).toFixed(2)}`,ratingLabel:row.rating_score?`Rated ${row.rating_score}/5`:row.status==='completed'?'Not yet rated':null};}
export function createHistoryService(client=getSupabase()){
  return {
    async list(cursor=null){const {data,error}=await client.rpc('list_ride_history',{p_before:cursor?.created_at||null,p_before_id:cursor?.id||null});if(error)throw new Error('Could not load ride history. Check your connection and retry.');return data||[];},
    async rating(rideId){const {data,error}=await client.rpc('get_ride_rating',{p_ride_id:rideId});if(error||!data?.[0])throw new Error('Could not check this rating. Refresh before submitting.');return data[0];},
    async rate(rideId,score,feedback){
      if(!Number.isInteger(score)||score<1||score>5||feedback.trim().length>300)throw new Error('Choose 1 to 5 stars and keep the comment within 300 characters.');
      const {data,error}=await client.rpc('rate_ride',{p_ride_id:rideId,p_score:score,p_feedback:feedback.trim()||null});
      if(error?.code==='23505')throw new Error('This ride has already been rated. Refresh to view your saved rating.');
      if(error?.code==='42501'||error?.code==='23514')throw new Error('Only your completed ride can receive a valid rating. Refresh and try again.');
      if(error||!data)throw new Error('Could not confirm the rating. Refresh to check whether it was saved before retrying.');return data;
    },
  };
}
