import {existsSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
for(const path of ['mobile/.env','mobile/.env.auth-test','admin/.env.admin-test'])if(existsSync(path))process.loadEnvFile(path);
const make=()=>createClient(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const customer=make(),biker=make(),admin=make(),anon=make();let adminId,originalBiker,originalCustomer,complaintId,adminReady=false;const identities=[];
const ok=r=>{assert.ok(!r.error,'Request failed: '+(r.error?.code||'unknown'));return r.data;};
async function login(client,role){return ok(await client.auth.signInWithPassword({email:process.env[`AUTH_TEST_${role}_EMAIL`],password:process.env[`AUTH_TEST_${role}_PASSWORD`]})).user;}
async function denied(client){for(const [name,args]of[['admin_access'],['admin_dashboard'],['admin_accounts',{p_role:'customer'}],['admin_rides'],['admin_complaints']])assert.equal((await client.rpc(name,args)).error?.code,'42501');}
try{
 for(const [client,role]of[[customer,'CUSTOMER'],[biker,'BIKER']]){
  const user=await login(client,role);identities.push(user);await denied(client);
  const originalRole=user.user_metadata?.role;if(originalRole){ok(await client.auth.updateUser({data:{role:'admin'}}));try{ok(await client.auth.refreshSession());await denied(client);}finally{const restored=ok(await client.auth.updateUser({data:{role:originalRole}}));assert.equal(restored.user.user_metadata.role,originalRole);ok(await client.auth.refreshSession());}}
 }
 await denied(anon);console.log('PASS: actual customer/biker/anonymous administrator access denied, including forged metadata');
 if(process.argv.includes('--denial-only'))console.log('PASS: refreshed-token non-admin denial verification completed without management writes');
 else if(!process.env.AUTH_TEST_ADMIN_EMAIL||!process.env.AUTH_TEST_ADMIN_PASSWORD){console.log('NOT RUN: hosted administrator operations; dedicated credentials not ready');}
 else{
  const user=await login(admin,'ADMIN');adminId=user.id;assert.match(adminId,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);const access=await admin.rpc('admin_access');
  if(access.error){
   const own=ok(await admin.from('profiles').select('id,role,account_status').eq('id',adminId).single());
   assert.equal(own.role,'customer','account is not eligible for customer-to-admin promotion');assert.equal(own.account_status,'active');
   assert.ok(user.email_confirmed_at,'dedicated email must be confirmed');
   assert.equal(ok(await admin.from('rides').select('id').eq('customer_id',adminId).limit(1)).length,0,'dedicated administrator must have no rides');
   assert.equal(ok(await admin.from('complaints').select('id').eq('reporter_id',adminId).limit(1)).length,0,'dedicated administrator must have no complaints');
   mkdirSync('.expo/verification/admin-private',{recursive:true});writeFileSync('.expo/verification/admin-private/provision.sql',`begin; select private.provision_admin('${adminId}'::uuid); commit;`);
   console.log('READY: confirmed inactive-in-app dedicated account checked; reviewed owner provisioning SQL prepared');
   console.log('NOT RUN: administrator management tests until trusted SQL promotion is applied');
  }else{
   adminReady=true;assert.equal(access.data.id,adminId);const stats=ok(await admin.rpc('admin_dashboard'));assert.ok(Object.values(stats).every(n=>Number.isInteger(n)&&n>=0));
   const counts=await Promise.all([admin.from('profiles').select('id',{count:'exact',head:true}).eq('role','customer'),admin.from('profiles').select('id',{count:'exact',head:true}).eq('role','biker'),admin.from('rides').select('id',{count:'exact',head:true}),admin.from('rides').select('id',{count:'exact',head:true}).eq('status','completed'),admin.from('rides').select('id',{count:'exact',head:true}).eq('status','cancelled'),admin.from('complaints').select('id',{count:'exact',head:true}).eq('status','pending')]);
   ['customers','bikers','rides','completed','cancelled','pending_complaints'].forEach((key,index)=>{ok(counts[index]);assert.equal(stats[key],counts[index].count,'dashboard count mismatch: '+key);});
   originalCustomer=ok(await customer.from('profiles').select('id,account_status,full_name').eq('id',identities[0].id).single());
   originalBiker=ok(await biker.from('biker_profiles').select('is_online,motorcycle_model,plate_number').single());
   const customerPage=ok(await admin.rpc('admin_accounts',{p_role:'customer',p_search:identities[0].id}));assert.equal(customerPage.length,1);assert.equal(customerPage[0].id,identities[0].id);
   const bikerPage=ok(await admin.rpc('admin_accounts',{p_role:'biker',p_search:identities[1].id}));assert.equal(bikerPage.length,1);const originalBikerStatus=bikerPage[0].account_status;
   for(const [id,status]of[[identities[0].id,originalCustomer.account_status],[identities[1].id,originalBikerStatus]]){
    try{ok(await admin.rpc('admin_set_account_status',{p_user_id:id,p_status:'suspended'}));const query=ok(await admin.rpc('admin_accounts',{p_role:id===identities[0].id?'customer':'biker',p_search:id,p_status:'suspended'}));assert.equal(query[0].account_status,'suspended');assert.equal((await (id===identities[0].id?customer:biker).rpc('list_my_complaints')).error?.code,'42501');}
    finally{ok(await admin.rpc('admin_set_account_status',{p_user_id:id,p_status:status}));}
   }
   complaintId=ok(await customer.rpc('create_complaint',{p_category:'account',p_description:'Administrator verification-only complaint.',p_ride_id:null,p_request_key:crypto.randomUUID()}));
   assert.equal(ok(await admin.rpc('admin_complaints',{p_search:complaintId,p_status:'pending'}))[0].id,complaintId);
   const before=ok(await admin.rpc('admin_dashboard'));ok(await admin.rpc('admin_review_complaint',{p_complaint_id:complaintId,p_status:'reviewing',p_note:'Administrator live verification review'}));
   assert.equal(ok(await admin.rpc('admin_dashboard')).pending_complaints,before.pending_complaints-1);
   ok(await admin.rpc('admin_review_complaint',{p_complaint_id:complaintId,p_status:'resolved',p_note:'Administrator live verification resolved'}));assert.equal(ok(await customer.rpc('list_my_complaints'))[0].status,'resolved');
   const rides=ok(await admin.rpc('admin_rides'));assert.ok(rides.length<=25);if(rides[0]){const detail=ok(await admin.rpc('admin_ride_detail',{p_ride_id:rides[0].id}));assert.equal(detail.id,rides[0].id);const filtered=ok(await admin.rpc('admin_rides',{p_search:rides[0].id,p_status:rides[0].status}));assert.equal(filtered[0].id,rides[0].id);}
   const audit=ok(await admin.from('admin_audit_logs').select('action').eq('admin_id',adminId).eq('target_id',complaintId));assert.equal(audit.filter(r=>r.action==='complaint_reviewed').length,2);
   mkdirSync('.expo/verification/admin-private',{recursive:true});writeFileSync('.expo/verification/admin-private/live-fixture.json',JSON.stringify({complaintId,customerId:identities[0].id,bikerId:identities[1].id}));
   console.log('PASS: hosted administrator gate, counts, account search/filter/suspension/reactivation, protected-operation denial, complaint review/resolution, ride details and audit records');
  }
 }
}catch(error){console.error('FAIL: '+error.message);process.exitCode=1;}
finally{
 if(adminReady&&originalBiker){const result=await biker.rpc('set_biker_availability',{p_online:originalBiker.is_online});if(result.error){console.error('FAIL: biker availability restoration');process.exitCode=1;}else console.log('PASS: test biker availability restored');}
 await customer.auth.signOut({scope:'local'});await biker.auth.signOut({scope:'local'});await admin.auth.signOut({scope:'local'});
 if(adminReady){assert.equal((await admin.rpc('admin_dashboard')).error?.code,'42501');console.log('PASS: administrator logout removes protected access');}
}
