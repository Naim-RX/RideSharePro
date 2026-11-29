import {getSupabase} from './supabase';
export function createAssignmentService(client=getSupabase()) {
  return {
    async select(rideId,bid) {
      const {data,error}=await client.rpc('assign_ride',{p_ride_id:rideId,p_bid_id:bid.id,p_expected_amount:bid.amount});
      if(error?.code==='42501')throw new Error('Only the owner can select a bid belonging to this ride.');
      if(error?.code==='22023')throw new Error('The fare changed. Cancel and refresh the bids before confirming again.');
      if(error?.code==='23514'||error?.code==='23505')throw new Error('The ride, bid or biker is no longer available. Cancel and refresh.');
      if(error||data!==rideId)throw new Error('Could not confirm assignment. Check your connection and retry the same selection.');
      return data;
    },
    async get(rideId) {
      const {data,error}=await client.rpc('get_ride_assignment',{p_ride_id:rideId});
      if(error)throw new Error('Could not load this assignment. Check your access and connection, then refresh.');
      return data?.[0] || null;
    },
    async active() {
      const {data,error}=await client.rpc('get_my_active_assignment');
      if(error)throw new Error('Could not check your current assignment. Refresh before accepting other work.');
      return data?.[0] || null;
    },
  };
}
