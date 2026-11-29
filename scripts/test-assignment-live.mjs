import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
for(const file of ['mobile/.env','mobile/.env.auth-test'])if(existsSync(file))process.loadEnvFile(file);
const make=()=>createClient(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const customer=make(),biker=make(),anon=make();let original,rideId;const channels=[],events=[];
async function join(client,table,filter){
  await client.realtime.setAuth((await client.auth.getSession()).data.session.access_token);
  const channel=client.channel(`assignment-${crypto.randomUUID()}`).on('postgres_changes',{event:'*',schema:'public',table,filter},e=>events.push({audience:client===customer?'customer':'biker',table,row:e.new}));channels.push([client,channel]);
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Realtime join timeout')),20000);channel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve();}if(status==='CHANNEL_ERROR'){clearTimeout(timer);reject(new Error('Realtime channel error'));}});});
}
try{
  for(const [role,client]of[['CUSTOMER',customer],['BIKER',biker]])assert.ok(!(await client.auth.signInWithPassword({email:process.env[`AUTH_TEST_${role}_EMAIL`],password:process.env[`AUTH_TEST_${role}_PASSWORD`]})).error,'test login failed');
  const active=await customer.from('rides').select('id').in('status',['open','assigned','in_progress']).limit(1);assert.ok(!active.error);assert.equal(active.data.length,0,'pre-existing active ride; stop without changing it');
  const snapshot=await biker.from('biker_profiles').select('is_online,motorcycle_model,plate_number').single();assert.ok(!snapshot.error);original=snapshot.data;
  if(!original.motorcycle_model||!original.plate_number)assert.ok(!(await biker.rpc('update_my_motorcycle',{p_model:'Assignment test motorcycle',p_plate:`ASSIGN-${crypto.randomUUID().slice(0,8)}`})).error);
  assert.ok(!(await biker.rpc('set_biker_availability',{p_online:true})).error);
  const created=await customer.rpc('post_customer_ride',{p_request_key:crypto.randomUUID(),p_pickup_place_id:'assignment-test-pickup',p_destination_place_id:'assignment-test-destination',p_pickup_label:'Assignment test pickup',p_destination_label:'Assignment test destination',p_routing_mode:'DRIVE',p_expected_fare:180});assert.ok(!created.error);rideId=created.data;
  const bid=await biker.rpc('submit_bid',{p_ride_id:rideId,p_amount:150});assert.ok(!bid.error);
  const params={p_ride_id:rideId,p_bid_id:bid.data,p_expected_amount:150};
  assert.equal((await anon.rpc('assign_ride',params)).error?.code,'42501');assert.equal((await biker.rpc('assign_ride',params)).error?.code,'42501');
  assert.equal((await customer.rpc('assign_ride',{...params,p_bid_id:crypto.randomUUID()})).error?.code,'42501');
  assert.equal((await customer.rpc('assign_ride',{...params,p_expected_amount:149})).error?.code,'22023');
  assert.equal((await customer.from('rides').select('status').eq('id',rideId).single()).data.status,'open');
  console.log('PASS: invalid bid, stale fare, anonymous and biker assignment rejected; ride unchanged');
  await join(customer,'bids',`ride_id=eq.${rideId}`);await join(customer,'ride_availability_events',`id=eq.${rideId}`);await join(biker,'ride_availability_events',`id=eq.${rideId}`);
  assert.ok(!(await biker.rpc('submit_bid',{p_ride_id:rideId,p_amount:150})).error);
  for(let i=0;i<40&&!events.some(e=>e.table==='bids'&&e.row.status==='pending');i++)await new Promise(resolve=>setTimeout(resolve,500));
  assert.ok(events.some(e=>e.table==='bids'&&e.row.status==='pending'),'customer pre-assignment subscription not receiving bid updates');
  const results=await Promise.all([customer.rpc('assign_ride',params),customer.rpc('assign_ride',params)]);assert.ok(results.every(r=>!r.error&&r.data===rideId),'concurrent duplicate selections failed');
  const record=await customer.from('rides').select('status,biker_id,accepted_bid_id,agreed_fare').eq('id',rideId).single();assert.ok(!record.error);assert.equal(record.data.status,'assigned');assert.equal(record.data.accepted_bid_id,bid.data);assert.equal(Number(record.data.agreed_fare),150);
  const summary=await customer.rpc('get_ride_assignment',{p_ride_id:rideId});assert.ok(!summary.error&&summary.data[0].biker_name);assert.ok(!('mobile' in summary.data[0]));
  const assigned=await biker.rpc('get_my_active_assignment');assert.ok(!assigned.error&&assigned.data[0].id===rideId);
  assert.equal((await biker.from('biker_profiles').select('is_online').single()).data.is_online,false);
  assert.equal((await customer.from('rides').update({agreed_fare:1}).eq('id',rideId)).error?.code,'42501');
  console.log('PASS: concurrent selections resolve to one assignment; fare, participant summaries, offline status and direct-write denial verified');
  for(let i=0;i<40&&!((events.some(e=>e.audience==='customer'&&e.table==='bids'&&e.row.status==='accepted'))&&(events.some(e=>e.audience==='biker'&&e.table==='ride_availability_events'&&e.row.is_open===false)));i++)await new Promise(resolve=>setTimeout(resolve,500));
  assert.ok(events.some(e=>e.audience==='customer'&&e.table==='bids'&&e.row.status==='accepted'),'customer acceptance event missing');assert.ok(events.some(e=>e.audience==='biker'&&e.table==='ride_availability_events'&&e.row.is_open===false),'assigned offline biker event missing');
  console.log('PASS: actual customer bid acceptance and offline biker assignment Realtime events received');
}catch(error){console.error('FAIL: '+error.message);process.exitCode=1;}
finally{
  for(const [client,channel]of channels)await client.removeChannel(channel);
  if(rideId){const r=await customer.rpc('transition_ride',{p_ride_id:rideId,p_status:'cancelled'});if(r.error){console.error('FAIL: verification ride cleanup');process.exitCode=1;}else console.log('PASS: verification ride cancelled');}
  if(original){await biker.rpc('set_biker_availability',{p_online:false});const vehicle=await biker.rpc('update_my_motorcycle',{p_model:original.motorcycle_model,p_plate:original.plate_number});const availability=await biker.rpc('set_biker_availability',{p_online:original.is_online});if(vehicle.error||availability.error){console.error('FAIL: biker restoration');process.exitCode=1;}else console.log('PASS: original biker settings restored');}
  await customer.auth.signOut({scope:'local'});await biker.auth.signOut({scope:'local'});
}
