import { test,expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const req=createRequire(process.cwd()+'/package.json');createRequire(req.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
test.use({trace:'off',screenshot:'off',video:'off'});
test('synthetic Gemini API integration: private PDF to reviewed fields and shared-engine assistant',async({browser,baseURL})=>{
 test.skip(process.env.WATTWISE_GEMINI_LIVE!=='1'||process.env.WATTWISE_LIVE_E2E!=='1','Explicit synthetic free-tier inference and disposable-account opt-in required.');test.setTimeout(240000);
 const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const email=`wattwise-provider-${crypto.randomUUID()}@example.com`,password=`Ww-${crypto.randomUUID()}!`;let userId:string|undefined;const paths:string[]=[];const context=await browser.newContext({baseURL});
 try{
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true});if(created.error||!created.data.user)throw new Error('Disposable provider account creation failed');userId=created.data.user.id;
  const page=await context.newPage();await page.goto('/login');await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/dashboard/);
  const propertyResponse=await context.request.post('/api/properties',{data:{name:'Synthetic provider test home'}});expect(propertyResponse.status()).toBe(201);const property=await propertyResponse.json();
  const resource=(name:string)=>`/api/data?propertyId=${property.id}&resource=${name}`,applianceId=crypto.randomUUID();
  expect((await context.request.post(resource('property_appliances'),{data:{id:applianceId,name:'Synthetic fan',data:{id:applianceId,name:'Synthetic fan',category:'Cooling',method:'continuous',watts:75,hoursPerDay:8,quantity:1,dutyCycle:1,daysPerWeek:7}}})).status()).toBe(201);
  expect((await context.request.post(resource('tariff_profiles'),{data:{data:{currency:'INR',flatRate:7.5}}})).status()).toBe(201);
  const uploaded=await context.request.post('/api/bills/upload',{multipart:{propertyId:property.id,files:{name:'synthetic-bill.pdf',mimeType:'application/pdf',buffer:await readFile('public/demo/wattwise-sample-electricity-bill.pdf')}}});expect(uploaded.status()).toBe(201);const upload=await uploaded.json();paths.push(...upload.job.data.paths);
  const extraction=await context.request.post('/api/bills/extract',{data:{propertyId:property.id,jobId:upload.job.id},timeout:120000});
  if(extraction.status()===429)throw new Error('Gemini free quota unavailable; remaining provider checks stopped. No billing or fallback was enabled.');
  if(extraction.status()!==200){const error=await extraction.json().catch(()=>({}));throw new Error(`Synthetic OCR HTTP ${extraction.status()}: ${error.error||'request failed'}`);}
  const result=await extraction.json();expect(result.requiresConfirmation).toBe(true);expect(result.extraction).toMatchObject({billedKwh:280,totalAmount:2200,startDate:'2026-10-01',endDate:'2026-10-31'});
  const jobs=await (await context.request.get(resource('bill_extraction_jobs'))).json();expect(jobs[0].data.status).toBe('needs_review');expect(jobs[0].data.confirmed).toBe(false);expect(await (await context.request.get(resource('bills'))).json()).toEqual([]);
  const assistant=await context.request.post('/api/assistant',{data:{propertyId:property.id,question:`Use simulate_usage to model reducing Synthetic fan (${applianceId}) from 8 to 6 hours daily. Explain the returned modeled kWh saving; do not edit inventory.`,period:{start:'2026-10-01',end:'2026-10-31'}},timeout:110000});
  if(assistant.status()===429)throw new Error('Gemini free quota unavailable; remaining provider checks stopped. No billing or fallback was enabled.');
  if(assistant.status()!==200){const error=await assistant.json().catch(()=>({}));throw new Error(`Synthetic assistant HTTP ${assistant.status()}: ${error.error||'request failed'}`);}
  const answer=await assistant.json();const simulation=answer.calculations.find((c:{kind:string})=>c.kind==='simulation');expect(simulation?.result.kwhSaved).toBeCloseTo(4.65);expect(answer.answer).toContain('4.65');
  const appliances=await (await context.request.get(resource('property_appliances'))).json();expect(appliances[0].data.hoursPerDay).toBe(8);expect((await (await context.request.get(resource('ai_conversations'))).json()).length).toBe(1);
 }finally{
  await context.close();if(paths.length){const removed=await admin.storage.from('bills').remove(paths);if(removed.error)throw new Error('Synthetic provider file cleanup failed');}
  if(userId){const removed=await admin.auth.admin.deleteUser(userId);if(removed.error)throw new Error('Disposable provider account cleanup failed');}
 }
});
