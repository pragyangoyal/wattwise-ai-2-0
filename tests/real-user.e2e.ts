import { test,expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'node:module';
const projectRequire=createRequire(process.cwd()+'/package.json');createRequire(projectRequire.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
test.use({trace:'off',screenshot:'off',video:'off'});
const enabled=process.env.WATTWISE_LIVE_E2E==='1'&&Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY&&process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
test('hosted real-user journey: login, persistence, planner, assistant and cross-owner denial',async({browser,baseURL})=>{
 test.skip(!enabled,'Set WATTWISE_LIVE_E2E=1 and server test credentials to provision and clean up two disposable confirmed users. This does not verify email delivery.');
 test.setTimeout(180000);
 const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const accounts:{id:string;email:string;password:string}[]=[];
 const contexts=[];
 try{
  for(let i=0;i<2;i++){const email=`wattwise-e2e-${crypto.randomUUID()}@example.com`,password=`Ww-${crypto.randomUUID()}!`;const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true});if(error||!data.user)throw new Error('Disposable test account provisioning failed');accounts.push({id:data.user.id,email,password});}
  const first=await browser.newContext({baseURL}),second=await browser.newContext({baseURL});contexts.push(first,second);const page=await first.newPage();
  const login=async(p:typeof page,account:typeof accounts[number])=>{await p.goto('/login');await p.getByLabel('Email',{exact:true}).fill(account.email);await p.getByLabel('Password',{exact:true}).fill(account.password);await p.getByRole('button',{name:'Sign in',exact:true}).click();await expect(p).toHaveURL(/dashboard/);};
  await login(page,accounts[0]);
  await page.goto('/onboarding');await page.getByLabel('Property name',{exact:true}).fill('QA owned household');await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByLabel('Onboard Ceiling fan',{exact:true}).check();await page.getByRole('button',{name:'Add and continue',exact:true}).click();await page.getByLabel('Onboarding energy rate').fill('7.5');await page.getByRole('button',{name:'Save tariff & continue',exact:true}).click();await page.getByRole('link',{name:'Go to dashboard',exact:true}).click();
  const propertyId=await page.getByLabel('Selected property').inputValue();
  await page.goto('/assistant');await page.getByLabel('Ask energy assistant').fill('Change my ceiling fan usage to 6 hours');await page.getByRole('button',{name:'Ask',exact:true}).click();await expect(page.getByRole('button',{name:'Confirm action',exact:true})).toBeVisible();await page.getByRole('button',{name:'Cancel action',exact:true}).click();
  await page.getByLabel('Ask energy assistant').fill('Change my ceiling fan usage to 6 hours');await page.getByRole('button',{name:'Ask',exact:true}).click();await page.getByRole('button',{name:'Confirm action',exact:true}).click();await expect(page.getByRole('status')).toContainText('Confirmed action completed');await page.goto('/appliances');await expect(page.locator('tr').filter({hasText:'Ceiling fan'})).toContainText('6 h/day');await page.reload();await expect(page.locator('tr').filter({hasText:'Ceiling fan'})).toContainText('6 h/day');
  await page.goto('/simulator');await page.getByRole('tab',{name:'Reach My Bill Target',exact:true}).click();await page.getByLabel('Current bill for planner').fill('400');await page.getByLabel('Desired bill',{exact:true}).fill('350');await page.getByRole('button',{name:'Generate savings plan',exact:true}).click();await page.getByLabel('Savings plan name').fill('QA persisted target');await page.getByRole('button',{name:'Save savings plan',exact:true}).click();await expect(page.getByRole('status')).toContainText('Savings plan saved');await page.reload();await expect(page.getByText('QA persisted target',{exact:true})).toBeVisible();
  const other=await second.newPage();await login(other,accounts[1]);
  for(const resource of ['property_appliances','simulations','bills']){const response=await second.request.get(`/api/data?propertyId=${propertyId}&resource=${resource}`);expect(response.status()).toBe(404);}
  const forbidden=await second.request.post('/api/assistant/actions',{data:{propertyId,question:'List my appliances',period:{start:'2026-10-01',end:'2026-10-31'}}});expect(forbidden.status()).toBe(404);
  const reload=await browser.newContext({baseURL,storageState:await first.storageState()});contexts.push(reload);const again=await reload.newPage();await again.goto('/appliances');await expect(again.locator('tr').filter({hasText:'Ceiling fan'})).toContainText('6 h/day');
 }finally{for(const c of contexts)await c.close();for(const account of accounts){const {error}=await admin.auth.admin.deleteUser(account.id);if(error)throw new Error('Disposable test account cleanup failed; inspect test accounts before rerunning');}}
});

test('hosted recovery token changes only the disposable account password and rejects reuse',async({browser,baseURL})=>{
 test.skip(!enabled,'Requires explicit WATTWISE_LIVE_E2E=1 and server test credentials. No recovery email is sent by this generated-link test.');test.setTimeout(120000);
 const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const email=`wattwise-recovery-${crypto.randomUUID()}@example.com`,original=`Old-${crypto.randomUUID()}!`,next=`New-${crypto.randomUUID()}!`;let userId:string|undefined;
 const context=await browser.newContext({baseURL});
 try{
  const created=await admin.auth.admin.createUser({email,password:original,email_confirm:true});if(created.error||!created.data.user)throw new Error('Disposable recovery account provisioning failed.');userId=created.data.user.id;
  const generated=await admin.auth.admin.generateLink({type:'recovery',email,options:{redirectTo:new URL('/reset-password',baseURL).toString()}});if(generated.error||!generated.data.properties?.hashed_token)throw new Error('Disposable recovery link generation failed.');
  const page=await context.newPage();await page.goto(`/reset-password#token_hash=${encodeURIComponent(generated.data.properties.hashed_token)}&type=recovery`);await page.getByRole('button',{name:'Verify recovery link',exact:true}).click();await expect(page.getByLabel('Registered email',{exact:true})).toHaveValue(email);
  await page.getByLabel('New password',{exact:true}).fill(next);await page.getByLabel('Confirm new password',{exact:true}).fill(next);await page.getByRole('button',{name:'Update password',exact:true}).click();await expect(page.getByRole('status')).toContainText('Your password has been updated');
  const verifier=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});expect(Boolean((await verifier.auth.signInWithPassword({email,password:original})).error)).toBe(true);const signed=await verifier.auth.signInWithPassword({email,password:next});expect(Boolean(signed.data.session)&&!signed.error).toBe(true);await verifier.auth.signOut();
  const replay=await context.newPage();await replay.goto(`/reset-password#token_hash=${encodeURIComponent(generated.data.properties.hashed_token)}&type=recovery`);await replay.getByRole('button',{name:'Verify recovery link',exact:true}).click();await expect(replay.locator('main').getByRole('alert')).toContainText('invalid, expired or already used');await expect(replay.getByRole('button',{name:'Update password',exact:true})).toHaveCount(0);
 }finally{await context.close();if(userId){const deleted=await admin.auth.admin.deleteUser(userId);if(deleted.error)throw new Error('Disposable recovery account cleanup failed.');}}
});
