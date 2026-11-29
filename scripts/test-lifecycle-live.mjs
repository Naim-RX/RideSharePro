import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
for(const path of ['mobile/.env','mobile/.env.auth-test'])if(existsSync(path))process.loadEnvFile(path);
const make=()=>createClient(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const customer=make(),biker=make(),anon=make(),rides=[],channels=[],observed=[];let original;
const ok=(result)=>{assert.ok(!result.error,'RPC failed: '+(result.error?.code||'unknown'));return result.data;};
async function post(){const id=ok(await customer.rpc('post_customer_ride',{p_request_key:crypto.randomUUID(),p_pickup_place_id:'lifecycle-test-pickup',p_destination_place_id:'lifecycle-test-destination',p_pickup_label:'Lifecycle test pickup',p_destination_label:'Lifecycle test destination',p_routing_mode:'DRIVE',p_expected_fare:180}));rides.push(id);return id;}
const transition=(client,id,status)=>client.rpc('transition_ride',{p_ride_id:id,p_status:status});
const details=async(client,id)=>ok(await client.rpc('get_ride_details',{p_ride_id:id}))[0];
async function assign(id){ok(await biker.rpc('set_biker_availability',{p_online:true}));const bid=ok(await biker.rpc('submit_bid',{p_ride_id:id,p_amount:150}));ok(await customer.rpc('assign_ride',{p_ride_id:id,p_bid_id:bid,p_expected_amount:150}));}
async function join(client,id,role){
  await client.realtime.setAuth((await client.auth.getSession()).data.session.access_token);
  const channel=client.channel(`lifecycle-${crypto.randomUUID()}`).on('postgres_changes',{event:'*',schema:'public',table:'ride_availability_events',filter:`id=eq.${id}`},()=>{void details(client,id).then(row=>observed.push({role,status:row.status})).catch(()=>{});});channels.push([client,channel]);
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Realtime join timeout')),20000);channel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve();}if(status==='CHANNEL_ERROR'){clearTimeout(timer);reject(new Error('Realtime channel error'));}});});
}
async function waitStatus(status){for(let i=0;i<60&&!['customer','biker'].every(role=>observed.some(e=>e.role===role&&e.status===status));i++)await new Promise(resolve=>setTimeout(resolve,500));assert.ok(['customer','biker'].every(role=>observed.some(e=>e.role===role&&e.status===status)),'both participants did not receive '+status);}
try{
  for(const [role,client]of[['CUSTOMER',customer],['BIKER',biker]])ok(await client.auth.signInWithPassword({email:process.env[`AUTH_TEST_${role}_EMAIL`],password:process.env[`AUTH_TEST_${role}_PASSWORD`]}));
  const existing=ok(await customer.from('rides').select('id').in('status',['open','assigned','in_progress']).limit(1));assert.equal(existing.length,0,'pre-existing active ride left unchanged');
  assert.equal(ok(await biker.rpc('get_my_active_assignment')).length,0,'pre-existing biker assignment left unchanged');
  original=ok(await biker.from('biker_profiles').select('is_online,motorcycle_model,plate_number').single());
  if(!original.motorcycle_model||!original.plate_number)ok(await biker.rpc('update_my_motorcycle',{p_model:'Lifecycle test motorcycle',p_plate:`LIFE-${crypto.randomUUID().slice(0,8)}`}));
  let id=await post();const cancelled=await Promise.all([transition(customer,id,'cancelled'),transition(customer,id,'cancelled')]);cancelled.forEach(ok);const first=await details(customer,id);ok(await transition(customer,id,'cancelled'));assert.equal((await details(customer,id)).cancelled_at,first.cancelled_at);
  console.log('PASS: open cancellation and concurrent duplicate cancellations preserve the original timestamp');
  id=await post();await assign(id);ok(await transition(customer,id,'cancelled'));assert.equal((await details(customer,id)).status,'cancelled');assert.equal((await details(biker,id)).status,'cancelled');
  console.log('PASS: customer can cancel an assigned ride; both participant summaries persist cancellation');
  id=await post();ok(await biker.rpc('set_biker_availability',{p_online:true}));await join(customer,id,'customer');await join(biker,id,'biker');
  // Allow the server's Postgres bindings to initialize; assignment is the first synchronization event.
  await new Promise(resolve=>setTimeout(resolve,1200));await assign(id);await waitStatus('assigned');
  assert.equal((await transition(customer,id,'in_progress')).error?.code,'23514');assert.equal((await transition(biker,id,'completed')).error?.code,'23514');assert.equal((await transition(biker,id,'cancelled')).error?.code,'23514');
  assert.equal((await transition(anon,id,'cancelled')).error?.code,'42501');assert.equal((await customer.from('rides').update({status:'completed'}).eq('id',id)).error?.code,'42501');
  (await Promise.all([transition(biker,id,'in_progress'),transition(biker,id,'in_progress')])).forEach(ok);const started=await details(biker,id);assert.ok(started.started_at);ok(await transition(biker,id,'in_progress'));assert.equal((await details(customer,id)).started_at,started.started_at);await waitStatus('in_progress');
  assert.equal((await transition(customer,id,'cancelled')).error?.code,'23514');
  (await Promise.all([transition(biker,id,'completed'),transition(biker,id,'completed')])).forEach(ok);const completed=await details(customer,id);assert.ok(completed.completed_at);ok(await transition(biker,id,'completed'));assert.equal((await details(biker,id)).completed_at,completed.completed_at);await waitStatus('completed');
  assert.equal((await transition(biker,id,'in_progress')).error?.code,'23514');assert.equal((await transition(customer,id,'cancelled')).error?.code,'23514');
  console.log('PASS: assigned -> in_progress -> completed, concurrent duplicates, immutable replay timestamps, terminal restrictions and direct-write denial');
  console.log('PASS: actual Realtime notifications refresh assigned, in_progress and completed for customer and biker');
  id=await post();await assign(id);const race=await Promise.all([transition(customer,id,'cancelled'),transition(biker,id,'in_progress')]);assert.equal(race.filter(r=>!r.error).length,1);assert.equal(race.find(r=>r.error)?.error.code,'23514');const final=await details(customer,id);assert.ok(['cancelled','in_progress'].includes(final.status));if(final.status==='in_progress')ok(await transition(biker,id,'completed'));
  console.log('PASS: simultaneous start/cancellation has one winner with no conflicting terminal state');
}catch(error){console.error('FAIL: '+error.message);process.exitCode=1;}
finally{
  for(const [client,channel]of channels)await client.removeChannel(channel);
  for(const id of rides){const r=await customer.from('rides').select('status').eq('id',id).single();if(r.error){console.error('FAIL: test ride cleanup read');process.exitCode=1;continue;}if(['open','assigned'].includes(r.data.status)){if((await transition(customer,id,'cancelled')).error){console.error('FAIL: test cancellation cleanup');process.exitCode=1;}}else if(r.data.status==='in_progress'){if((await transition(biker,id,'completed')).error){console.error('FAIL: test completion cleanup');process.exitCode=1;}}}
  if(original){await biker.rpc('set_biker_availability',{p_online:false});const vehicle=await biker.rpc('update_my_motorcycle',{p_model:original.motorcycle_model,p_plate:original.plate_number});const availability=await biker.rpc('set_biker_availability',{p_online:original.is_online});if(vehicle.error||availability.error){console.error('FAIL: biker restoration');process.exitCode=1;}else console.log('PASS: verification rides closed and original biker settings restored');}
  await customer.auth.signOut({scope:'local'});await biker.auth.signOut({scope:'local'});
}
