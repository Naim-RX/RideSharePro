import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
for(const path of ['mobile/.env','mobile/.env.auth-test'])if(existsSync(path))process.loadEnvFile(path);
const make=()=>createClient(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const customer=make(),biker=make(),anon=make();let original,rideId;
const ok=r=>{assert.ok(!r.error,'Request failed: '+(r.error?.code||'unknown'));return r.data;};
const rate=(client,score,feedback=null)=>client.rpc('rate_ride',{p_ride_id:rideId,p_score:score,p_feedback:feedback});
try{
 for(const [role,client]of[['CUSTOMER',customer],['BIKER',biker]])ok(await client.auth.signInWithPassword({email:process.env[`AUTH_TEST_${role}_EMAIL`],password:process.env[`AUTH_TEST_${role}_PASSWORD`]}));
 assert.equal(ok(await customer.from('rides').select('id').in('status',['open','assigned','in_progress']).limit(1)).length,0,'pre-existing customer ride left unchanged');
 assert.equal(ok(await biker.rpc('get_my_active_assignment')).length,0,'pre-existing biker assignment left unchanged');
 original=ok(await biker.from('biker_profiles').select('is_online,motorcycle_model,plate_number').single());
 if(!original.motorcycle_model||!original.plate_number)ok(await biker.rpc('update_my_motorcycle',{p_model:'Rating test motorcycle',p_plate:`RATE-${crypto.randomUUID().slice(0,8)}`}));
 ok(await biker.rpc('set_biker_availability',{p_online:true}));
 rideId=ok(await customer.rpc('post_customer_ride',{p_request_key:crypto.randomUUID(),p_pickup_place_id:'rating-test-pickup',p_destination_place_id:'rating-test-destination',p_pickup_label:'Rating test pickup',p_destination_label:'Rating test destination',p_routing_mode:'DRIVE',p_expected_fare:180}));
 assert.equal((await rate(customer,5)).error?.code,'23514');
 const bidId=ok(await biker.rpc('submit_bid',{p_ride_id:rideId,p_amount:150}));ok(await customer.rpc('assign_ride',{p_ride_id:rideId,p_bid_id:bidId,p_expected_amount:150}));
 ok(await biker.rpc('transition_ride',{p_ride_id:rideId,p_status:'in_progress'}));ok(await biker.rpc('transition_ride',{p_ride_id:rideId,p_status:'completed'}));
 for(const score of [0,6,null])assert.equal((await rate(customer,score)).error?.code,'23514');assert.ok((await rate(customer,1.5)).error);assert.equal((await rate(customer,5,'x'.repeat(301))).error?.code,'23514');
 assert.equal((await rate(biker,5)).error?.code,'42501');assert.equal((await rate(anon,5)).error?.code,'42501');assert.equal((await anon.rpc('list_ride_history')).error?.code,'42501');
 console.log('PASS: incomplete ride, invalid scores/comment, biker/anonymous rating and anonymous history rejected');
 const baseline=ok(await customer.rpc('list_customer_bids',{p_ride_id:rideId}))[0];
 const results=await Promise.all([rate(customer,1,'Verification rating'),rate(customer,5,'Verification rating')]);assert.equal(results.filter(r=>!r.error).length,1);assert.equal(results.find(r=>r.error)?.error.code,'23505');
 const saved=ok(await customer.rpc('get_ride_rating',{p_ride_id:rideId}))[0];assert.ok([1,5].includes(saved.score));assert.equal((await rate(customer,3)).error?.code,'23505');
 assert.equal((await customer.from('ratings').update({score:2}).eq('ride_id',rideId)).error?.code,'42501');
 const summary=ok(await customer.rpc('list_customer_bids',{p_ride_id:rideId}))[0];assert.equal(Number(summary.rating_count),Number(baseline.rating_count)+1);
 const expected=((Number(baseline.average_rating)||0)*Number(baseline.rating_count)+saved.score)/Number(summary.rating_count);assert.ok(Math.abs(Number(summary.average_rating)-expected)<0.02);
 console.log('PASS: concurrent ratings create exactly one record; duplicate/direct writes denied; actual average/count updated');
 for(const client of [customer,biker]){
  const rows=ok(await client.rpc('list_ride_history'));assert.ok(rows.length<=20);const row=rows.find(r=>r.id===rideId);assert.ok(row);assert.equal(row.rating_score,saved.score);assert.equal(Number(row.agreed_fare),150);assert.ok(!('email' in row)&&!('mobile' in row)&&!('customer_id' in row));
  for(let i=1;i<rows.length;i++)assert.ok(rows[i-1].created_at>rows[i].created_at||(rows[i-1].created_at===rows[i].created_at&&rows[i-1].id>rows[i].id));
  if(rows.length===20){const last=rows.at(-1),next=ok(await client.rpc('list_ride_history',{p_before:last.created_at,p_before_id:last.id}));assert.ok(next.every(r=>!rows.some(first=>first.id===r.id)));}
 }
 console.log('PASS: customer and biker chronological history, page limit/cursor, agreed fare, saved rating and private projection verified');
}catch(error){console.error('FAIL: '+error.message);process.exitCode=1;}
finally{
 if(rideId){const row=await customer.from('rides').select('status').eq('id',rideId).single();if(row.error){console.error('FAIL: cleanup status check');process.exitCode=1;}else if(['open','assigned'].includes(row.data.status)){if((await customer.rpc('transition_ride',{p_ride_id:rideId,p_status:'cancelled'})).error)process.exitCode=1;}else if(row.data.status==='in_progress'){if((await biker.rpc('transition_ride',{p_ride_id:rideId,p_status:'completed'})).error)process.exitCode=1;}}
 if(original){await biker.rpc('set_biker_availability',{p_online:false});const vehicle=await biker.rpc('update_my_motorcycle',{p_model:original.motorcycle_model,p_plate:original.plate_number});const availability=await biker.rpc('set_biker_availability',{p_online:original.is_online});if(vehicle.error||availability.error){console.error('FAIL: biker restoration');process.exitCode=1;}else console.log('PASS: biker settings restored; completed verification ride/rating retained');}
 await customer.auth.signOut({scope:'local'});await biker.auth.signOut({scope:'local'});
}
