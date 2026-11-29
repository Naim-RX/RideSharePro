import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
for(const file of ['mobile/.env','mobile/.env.auth-test'])if(existsSync(file))process.loadEnvFile(file);
const make=()=>createClient(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const customer=make(),biker=make(),anon=make(),snapshots=[];
const ok=r=>{assert.ok(!r.error,'Request failed: '+(r.error?.code||'unknown'));return r.data;};
const create=(client,category,description,ride=null,key=crypto.randomUUID())=>client.rpc('create_complaint',{p_category:category,p_description:description,p_ride_id:ride,p_request_key:key});
try{
 for(const [role,client]of[['CUSTOMER',customer],['BIKER',biker]]){
  const login=ok(await client.auth.signInWithPassword({email:process.env[`AUTH_TEST_${role}_EMAIL`],password:process.env[`AUTH_TEST_${role}_PASSWORD`]}));
  const original=ok(await client.from('profiles').select('id,full_name,mobile,gender,role,account_status').eq('id',login.user.id).single());snapshots.push([client,original]);
  const updated=ok(await client.rpc('update_my_profile',{p_full_name:`${role==='CUSTOMER'?'Customer':'Biker'} profile verification`,p_mobile:original.mobile,p_gender:original.gender}));assert.equal(updated.full_name,`${role==='CUSTOMER'?'Customer':'Biker'} profile verification`);assert.equal(updated.id,original.id);assert.equal(updated.role,original.role);assert.equal(updated.account_status,original.account_status);
  assert.equal((await client.rpc('update_my_profile',{p_full_name:'',p_mobile:original.mobile,p_gender:original.gender})).error?.code,'23514');
  assert.equal((await client.rpc('update_my_profile',{p_full_name:original.full_name,p_mobile:'123',p_gender:original.gender})).error?.code,'23514');
  for(const fields of [{role:'admin'},{id:crypto.randomUUID()},{account_status:'suspended'}])assert.equal((await client.from('profiles').update(fields).eq('id',original.id)).error?.code,'42501');
 }
 console.log('PASS: customer/biker profile updates, invalid fields and protected UID/role/account-status writes verified');
 const key=crypto.randomUUID(),description='Verification-only private account complaint.';
 const replies=await Promise.all([create(customer,'account',description,null,key),create(customer,'account',description,null,key)]);replies.forEach(ok);assert.equal(replies[0].data,replies[1].data);const id=replies[0].data;
 const row=ok(await customer.from('complaints').select('id,reporter_id,status,category,description').eq('id',id).single());assert.equal(row.reporter_id,snapshots[0][1].id);assert.equal(row.status,'pending');assert.equal(row.category,'account');
 assert.equal((await create(customer,'account','Different verification complaint.',null,key)).error?.code,'22023');
 assert.equal((await create(customer,'fare','Verification related ride complaint.')).error?.code,'23514');assert.equal((await create(customer,'fare','Verification unrelated ride complaint.',crypto.randomUUID())).error?.code,'42501');
 assert.equal((await create(customer,'account','short')).error?.code,'23514');assert.equal((await create(customer,'unknown',description)).error?.code,'23514');
 assert.deepEqual(ok(await biker.from('complaints').select('id').eq('id',id)),[]);
 assert.equal((await customer.from('complaints').update({status:'resolved'}).eq('id',id)).error?.code,'42501');assert.equal((await customer.rpc('admin_review_complaint',{p_complaint_id:id,p_status:'resolved',p_note:'Unauthorized status change'})).error?.code,'42501');
 assert.equal((await anon.rpc('list_my_complaints')).error?.code,'42501');assert.equal((await create(anon,'account',description)).error?.code,'42501');
 console.log('PASS: pending complaint ownership, concurrent retry deduplication, input checks, private access and admin-only statuses verified');
 for(const [client]of snapshots){
  const rides=ok(await client.rpc('list_complaint_rides'));assert.ok(rides.length<=20);
  const ride=rides.find(r=>/^(Bidding verification|Rating test|Lifecycle test|Assignment test)/.test(r.pickup_label));
  if(ride)ok(await create(client,'ride','Verification-only complaint for my test ride.',ride.id));else console.log('NOT RUN: related-ride submission; no known verification ride in first page');
  const list=ok(await client.rpc('list_my_complaints'));assert.ok(list.length<=20);assert.ok(list.every(c=>!('reporter_id' in c)&&!('handled_by' in c)));
  if(list.length===20){const last=list.at(-1),next=ok(await client.rpc('list_my_complaints',{p_before:last.created_at,p_before_id:last.id}));assert.ok(next.every(c=>!list.some(first=>first.id===c.id)));}
 }
 console.log('PASS: participant ride selection and bounded private complaint projections verified');
}catch(error){console.error('FAIL: '+error.message);process.exitCode=1;}
finally{
 for(const [client,profile]of snapshots){const restored=await client.rpc('update_my_profile',{p_full_name:profile.full_name,p_mobile:profile.mobile,p_gender:profile.gender});if(restored.error){console.error('FAIL: test profile restoration');process.exitCode=1;}else console.log('PASS: original test profile restored');}
 await customer.auth.signOut({scope:'local'});await biker.auth.signOut({scope:'local'});
 const result=await customer.rpc('list_my_complaints');if(result.error?.code!=='42501'){console.error('FAIL: logout access check');process.exitCode=1;}else console.log('PASS: logout removes access to protected complaints');
}
