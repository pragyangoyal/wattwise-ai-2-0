import { test,expect,type APIRequestContext } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const req=createRequire(process.cwd()+'/package.json');
createRequire(req.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
const enabled=process.env.WATTWISE_LIVE_E2E==='1'&&Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY&&process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
test.use({trace:'off',screenshot:'off',video:'off'});

async function json(request:APIRequestContext,path:string,method='GET',data?:unknown){
 const response=await request.fetch(path,{method,data});
 if(!response.ok())throw new Error(`Owned workflow ${method} ${path.split('?')[0]} failed with HTTP ${response.status()}`);
 return response.json();
}

for(const viewport of [{width:1365,height:640},{width:390,height:700}]){
 test(`public real-user lifecycle, property isolation and account cleanup ${viewport.width}px`,async({browser,baseURL})=>{
  test.skip(!enabled,'Explicit live opt-in and server credentials required; disposable accounts only, no real email or inference calls.');
  test.setTimeout(360000);
  const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const accounts:{id:string;email:string;password:string}[]=[],paths:string[]=[];
  const owner=await browser.newContext({baseURL,viewport}),other=await browser.newContext({baseURL});
  try{
   for(let i=0;i<2;i++){
    const email=`wattwise-lifecycle-${crypto.randomUUID()}@example.com`,password=`Ww-${crypto.randomUUID()}!`;
    const created=await admin.auth.admin.createUser({email,password,email_confirm:true});
    if(created.error||!created.data.user)throw new Error('Disposable lifecycle provisioning failed');
    accounts.push({id:created.data.user.id,email,password});
   }
   const page=await owner.newPage(),bob=await other.newPage();
   const login=async(p:typeof page,account:typeof accounts[number])=>{
    await p.goto('/login');await p.getByLabel('Email',{exact:true}).fill(account.email);await p.getByLabel('Password',{exact:true}).fill(account.password);await p.getByRole('button',{name:'Sign in',exact:true}).click();await expect(p).toHaveURL(/\/dashboard/);
   };
   await login(page,accounts[0]);await login(bob,accounts[1]);
   const first=await json(owner.request,'/api/properties','POST',{name:'Lifecycle home one'});
   const second=await json(owner.request,'/api/properties','POST',{name:'Lifecycle home two'});
   const resource=(propertyId:string,name:string)=>`/api/data?propertyId=${propertyId}&resource=${name}`;
   const applianceId=crypto.randomUUID();
   const fan={id:applianceId,name:'Lifecycle fan',category:'Cooling',method:'continuous',watts:75,hoursPerDay:8,daysPerWeek:7,quantity:1,dutyCycle:1};
   const appliance=await json(owner.request,resource(first.id,'property_appliances'),'POST',{id:applianceId,name:fan.name,data:fan});
   await json(owner.request,resource(first.id,'property_appliances'),'PATCH',{id:appliance.id,name:fan.name,data:{...fan,hoursPerDay:6}});
   expect((await json(owner.request,resource(first.id,'property_appliances')))[0].data.hoursPerDay).toBe(6);
   expect(await json(owner.request,resource(second.id,'property_appliances'))).toEqual([]);
   const removable=await json(owner.request,resource(second.id,'property_appliances'),'POST',{name:'Remove fixture',data:{...fan,id:crypto.randomUUID(),name:'Remove fixture'}});
   await json(owner.request,resource(second.id,'property_appliances')+`&id=${removable.id}`,'DELETE');
   expect(await json(owner.request,resource(second.id,'property_appliances'))).toEqual([]);
   await json(owner.request,resource(first.id,'tariff_profiles'),'POST',{data:{currency:'INR',flatRate:7.5,fixedCharge:100}});
   const response=await owner.request.post('/api/bills/upload',{multipart:{propertyId:first.id,files:
    {name:'synthetic.png',mimeType:'image/png',buffer:await readFile('public/demo/wattwise-sample-electricity-bill.png')},
   }});
   // Playwright multipart accepts one payload per field; the separate PDF below
   // exercises PDF validation without relying on a repeated-field serialization.
   if(!response.ok())throw new Error(`Synthetic image upload failed with HTTP ${response.status()}`);
   const upload=await response.json();paths.push(...upload.job.data.paths);
   const pdfResponse=await owner.request.post('/api/bills/upload',{multipart:{propertyId:first.id,files:{name:'synthetic.pdf',mimeType:'application/pdf',buffer:await readFile('public/demo/wattwise-sample-electricity-bill.pdf')}}});
   if(!pdfResponse.ok())throw new Error(`Synthetic PDF upload failed with HTTP ${pdfResponse.status()}`);
   const pdf=await pdfResponse.json();paths.push(...pdf.job.data.paths);
   const filePath=paths[0];
   const profile=await json(owner.request,'/api/account');expect(profile.profile.email).toBe(accounts[0].email);
   for(const name of ['property_appliances','bills','simulations','bill_extraction_jobs'])expect((await other.request.get(resource(first.id,name))).status()).toBe(404);
   expect((await other.request.get('/api/properties')).status()).toBe(200);
   expect(await json(other.request,'/api/properties')).toEqual([]);
   const bobSdk=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
   const signed=await bobSdk.auth.signInWithPassword({email:accounts[1].email,password:accounts[1].password});expect(signed.error).toBeNull();
   expect((await bobSdk.from('profiles').select('id,email').eq('id',accounts[0].id)).data).toEqual([]);
   expect(Boolean((await bobSdk.storage.from('bills').download(filePath)).error)).toBe(true);
   expect(Boolean((await bobSdk.storage.from('bills').createSignedUrl(filePath,60)).error)).toBe(true);
   // This auxiliary SDK session must not revoke the other browser's session.
   await bobSdk.auth.signOut({scope:'local'});
   expect((await other.request.get('/api/account')).status()).toBe(200);
   await json(owner.request,resource(first.id,'bills'),'POST',{name:'Lifecycle reviewed bill',data:{provider:'Lifecycle synthetic utility',billedKwh:280,totalAmount:2200,startDate:'2026-10-01',endDate:'2026-10-31',confirmed:true,jobId:upload.job.id}});
   expect(await json(owner.request,resource(second.id,'bills'))).toEqual([]);
   const scenario={changes:{[applianceId]:{hoursPerDay:4}},period:{start:'2026-10-01',end:'2026-10-31'},tariff:{currency:'INR',flatRate:7.5,fixedCharge:100},baseline:[{...fan,hoursPerDay:6}],version:'1.0.0'};
   await json(owner.request,resource(first.id,'simulations'),'POST',{name:'Lifecycle what-if',data:scenario});
   await json(owner.request,resource(first.id,'simulations'),'POST',{name:'Lifecycle target plan',data:{...scenario,kind:'target',planner:{currentBill:2200,target:2000,constraints:{}}}});
   expect(await json(owner.request,resource(second.id,'simulations'))).toEqual([]);
   await page.goto('/appliances');await page.getByLabel('Selected property').selectOption(first.id);await expect(page.locator('tr').filter({hasText:'Lifecycle fan'})).toContainText('6 h/day');
   await page.getByLabel('Selected property').selectOption(second.id);await expect(page.locator('tr').filter({hasText:'Lifecycle fan'})).toHaveCount(0);
   await page.getByLabel('Selected property').selectOption(first.id);
   await page.goto('/bills');await expect(page.getByRole('heading',{name:'Reviewed bill history',exact:true})).toBeVisible();await expect(page.getByText('Lifecycle synthetic utility',{exact:true})).toBeVisible();
   await page.goto('/simulator');await expect(page.getByText('Lifecycle what-if',{exact:true})).toBeVisible();
   await page.goto('/dashboard');
   if(viewport.width<=760)await page.getByRole('button',{name:'Toggle navigation',exact:true}).click();
   await page.locator('.sidebar').getByRole('link',{name:'Settings & tariff',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Profile & settings',exact:true})).toBeVisible();
   await expect(page.getByLabel('Registered email',{exact:true})).toHaveValue(accounts[0].email);
   await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(new RegExp('/$'));
   expect((await owner.request.get('/api/properties')).status()).toBe(401);
   await login(page,accounts[0]);const restored=await json(owner.request,'/api/properties');expect(restored.map((p:{id:string})=>p.id).sort()).toEqual([first.id,second.id].sort());
   expect((await json(owner.request,resource(first.id,'simulations'))).map((r:{name:string})=>r.name).sort()).toEqual(['Lifecycle target plan','Lifecycle what-if']);
   expect((await json(owner.request,resource(first.id,'bills')))[0].data.billedKwh).toBe(280);
   expect((await json(owner.request,resource(first.id,'bill_extraction_jobs'))).length).toBe(2);
   // Wrong confirmation must not destroy any account or files.
   expect((await owner.request.delete('/api/account',{data:{confirmation:'NO'}})).status()).toBe(400);
   expect((await admin.auth.admin.getUserById(accounts[0].id)).data.user?.id).toBe(accounts[0].id);
   // Exercise the real UI deletion route only for this disposable account.
   await page.goto('/settings');await page.getByText('Delete account and all data',{exact:true}).click();await page.getByLabel('Type DELETE to confirm').fill('DELETE');await page.getByRole('button',{name:'Delete my account',exact:true}).click();await expect(page).toHaveURL(new RegExp('/$'));
   expect((await admin.auth.admin.getUserById(accounts[0].id)).data.user).toBeNull();
   for(const table of ['profiles','properties','property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','tariff_slabs','energy_estimates','energy_estimate_items','simulations','simulation_changes','recommendations','forecasts','replacement_comparisons','ai_conversations','audit_events','api_rate_limits']){
    const key=table==='profiles'?'id':'user_id';
    const remaining=await admin.from(table).select(key).eq(key,accounts[0].id);expect(remaining.error).toBeNull();expect(remaining.data).toEqual([]);
   }
   for(const path of paths)expect(Boolean((await admin.storage.from('bills').download(path)).error)).toBe(true);
   expect((await owner.request.get('/api/account')).status()).toBe(401);
   // The other account remains intact and cannot retrieve the removed records.
   expect((await admin.auth.admin.getUserById(accounts[1].id)).data.user?.id).toBe(accounts[1].id);
   expect((await other.request.get(resource(first.id,'bills'))).status()).toBe(404);
  }finally{
   await owner.close();await other.close();
   if(paths.length){const cleanup=await admin.storage.from('bills').remove(paths);if(cleanup.error)throw new Error('Synthetic lifecycle storage cleanup failed');}
   for(const account of accounts){const existing=await admin.auth.admin.getUserById(account.id);if(existing.data.user){const deleted=await admin.auth.admin.deleteUser(account.id);if(deleted.error)throw new Error('Disposable lifecycle account cleanup failed');}}
  }
 });
}
