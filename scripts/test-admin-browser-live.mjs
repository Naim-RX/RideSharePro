import {existsSync,readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
for(const file of ['mobile/.env','admin/.env.admin-test'])if(existsSync(file))process.loadEnvFile(file);
assert.ok(process.env.AUTH_TEST_ADMIN_EMAIL&&process.env.AUTH_TEST_ADMIN_PASSWORD,'dedicated administrator credentials required');
const sdk=createClient(process.env.EXPO_PUBLIC_SUPABASE_URL,process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const ok=r=>{assert.ok(!r.error,'Request failed: '+(r.error?.code||'unknown'));return r.data;};let browser;
try{
 ok(await sdk.auth.signInWithPassword({email:process.env.AUTH_TEST_ADMIN_EMAIL,password:process.env.AUTH_TEST_ADMIN_PASSWORD}));const stats=ok(await sdk.rpc('admin_dashboard'));
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1365,height:900}});await page.goto(process.env.ADMIN_TEST_URL||'http://127.0.0.1:5175');await page.getByLabel('Email',{exact:true}).fill(process.env.AUTH_TEST_ADMIN_EMAIL);await page.getByLabel('Password',{exact:true}).fill(process.env.AUTH_TEST_ADMIN_PASSWORD);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Dashboard',exact:true}).waitFor();
 for(const [label,key]of[['Total customers','customers'],['Total bikers','bikers'],['Total rides','rides'],['Completed rides','completed'],['Cancelled rides','cancelled'],['Pending complaints','pending_complaints']]){const value=await page.locator('.stat').filter({hasText:label}).locator('strong').innerText();assert.equal(Number(value),stats[key]);}
 mkdirSync('.expo/verification/admin-private',{recursive:true});await page.screenshot({path:'.expo/verification/admin-private/dashboard-live.png',fullPage:true});console.log('PASS: actual browser administrator login and six dashboard counts match authorized API');
 if(existsSync('.expo/verification/admin-private/live-fixture.json')){
  const fixture=JSON.parse(readFileSync('.expo/verification/admin-private/live-fixture.json','utf8'));
  for(const [name,id]of[['Customers',fixture.customerId],['Bikers',fixture.bikerId],['Complaints',fixture.complaintId]]){await page.getByRole('button',{name,exact:true}).click();await page.getByLabel('Search',{exact:true}).fill(id);const response=page.waitForResponse(r=>r.url().includes('/rpc/'+(name==='Complaints'?'admin_complaints':'admin_accounts'))&&r.request().postDataJSON()?.p_search===id);await page.getByRole('button',{name:'Search',exact:true}).click();assert.equal((await response).status(),200);await page.getByRole('cell',{name:new RegExp(id)}).waitFor();}
 }
 await page.getByRole('button',{name:'Rides',exact:true}).click();const rides=ok(await sdk.rpc('admin_rides'));if(rides[0]){await page.getByLabel('Search',{exact:true}).fill(rides[0].id);const response=page.waitForResponse(r=>r.url().includes('/rpc/admin_rides')&&r.request().postDataJSON()?.p_search===rides[0].id);await page.getByRole('button',{name:'Search',exact:true}).click();assert.equal((await response).status(),200);await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===1);await page.getByRole('row').filter({hasText:rides[0].id}).getByRole('button',{name:'View details',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByRole('dialog').getByText(rides[0].id,{exact:true}).waitFor();await page.getByRole('button',{name:'Close',exact:true}).click();}
 console.log('PASS: actual browser account/complaint searches and ride details');
 await page.getByRole('button',{name:'Logout',exact:true}).click();await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();await page.reload();await page.getByRole('button',{name:'Sign in',exact:true}).waitFor();assert.equal(await page.getByRole('navigation',{name:'Main navigation'}).count(),0);console.log('PASS: actual browser logout persists after reload');
}catch(error){console.error('FAIL: '+error.message);process.exitCode=1;}finally{await browser?.close();await sdk.auth.signOut({scope:'local'});}
