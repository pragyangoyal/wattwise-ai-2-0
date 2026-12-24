import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';
const require=createRequire(import.meta.url);
const nextRequire=createRequire(require.resolve('next/package.json'));
nextRequire('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
const json=process.argv.includes('--json'),checks=[];
const add=(name,status,note)=>checks.push({name,status,note});
const keys=['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'];
for(const name of keys)add(name,process.env[name]?.trim()?'configured':'missing','Value never printed.');
const requested=process.env.AI_PROVIDER?.trim().toLowerCase();const gemini=process.env.GEMINI_API_KEY?.trim()||process.env.GOOGLE_API_KEY?.trim();const openai=process.env.OPENAI_API_KEY?.trim();const provider=requested&&requested!=='auto'?(requested==='gemini'&&gemini?'gemini':requested==='openai'&&openai?'openai':null):(gemini?'gemini':openai?'openai':null);
for(const name of ['GEMINI_API_KEY','GOOGLE_API_KEY','OPENAI_API_KEY'])add(name,process.env[name]?.trim()?'configured':'optional','Value never printed; only the selected provider needs a key.');
add('Selected AI provider',provider?'configured':'missing',provider||'Set GEMINI_API_KEY or explicitly configure another supported provider.');
const forbidden=Object.keys(process.env).filter(name=>name.startsWith('NEXT_PUBLIC_')&&/SERVICE_ROLE|OPENAI_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY|SECRET_KEY|ACCESS_TOKEN/i.test(name));
for(const name of forbidden)add(name,'failed','Server secret must not use a NEXT_PUBLIC_ name. Remove it and rebuild.');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(),anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
let safe=true;
if(anon){
 let role;try{role=JSON.parse(Buffer.from(anon.split('.')[1]||'','base64url').toString()).role;}catch{}
 if(role==='service_role'||anon.startsWith('sb_secret_')){safe=false;add('Public Supabase key','failed','A privileged key was assigned to the public variable. Replace it before building.');}
}
if(url){try{const parsed=new URL(url);if(parsed.username||parsed.password||!['https:','http:'].includes(parsed.protocol)||(parsed.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)))throw new Error();}catch{safe=false;add('Supabase URL','failed','Use the HTTPS project URL or a localhost Supabase URL, without embedded credentials.');}}
if(url&&anon&&safe&&forbidden.length===0){
 const db=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(15000)})}});
 try{
  const health=await fetch(`${url.replace(/\/$/,'')}/auth/v1/health`,{headers:{apikey:anon},signal:AbortSignal.timeout(15000)});
  add('Supabase Auth endpoint',health.ok?'passed':'failed',`Health HTTP ${health.status}; signup/email delivery is a separate live test.`);
  const catalogue=await db.from('appliance_catalogue').select('id').limit(50);
  add('Catalogue seed',!catalogue.error&&catalogue.data?.length===40?'passed':'failed',catalogue.error?'Apply the migration and seed; catalogue is not readable.':`${catalogue.data?.length||0} rows found; expected 40 illustrative entries.`);
  const properties=await db.from('properties').select('id').limit(1);
  add('Anonymous personal data',(!properties.error&&properties.data?.length===0)||properties.error?.code==='42501'?'passed':'failed','Anonymous requests must not return property rows. Two-user RLS requires npm run test:live.');
  const service=process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if(service){
   const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(15000)})}});
   const tables=['profiles','properties','property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','tariff_slabs','energy_estimates','energy_estimate_items','simulations','simulation_changes','recommendations','forecasts','replacement_comparisons','ai_conversations','audit_events','api_rate_limits'];
   // HEAD requests verify schema availability without fetching personal records.
   for(let i=0;i<tables.length;i+=5){const batch=tables.slice(i,i+5);const results=await Promise.all(batch.map(table=>admin.from(table).select('*',{head:true}).limit(1)));results.forEach((result,index)=>add(`Table ${batch[index]}`,result.error?'failed':'passed',result.error?'Missing migration or invalid server key.':'Available; no records fetched.'));}
   const bucket=await admin.storage.getBucket('bills');
   add('Private bills bucket',!bucket.error&&bucket.data?.public===false?'passed':'failed','The bills bucket must exist and remain private.');
  }
 }catch{add('Service connection','failed','Connection failed or timed out. Check project status, network, and credentials.');}
}else add('Live Supabase checks','blocked','Connect Supabase and configure the public URL/key, or correct the configuration errors above.');
if(provider==='gemini'&&forbidden.length===0){try{const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',{headers:{'x-goog-api-key':gemini},signal:AbortSignal.timeout(15000)});add('Gemini authenticated model catalogue',response.ok?'passed':'failed',`Read-only model discovery HTTP ${response.status}; generation and billing are not tested.`);}catch{add('Gemini authenticated model catalogue','failed','Connection failed or timed out.');}}
add('OCR / LLM generation','not-run','No chargeable AI requests are made by this read-only checker. Run real provider tests after configuring the server key.');
add('Deployment','not-run','Local credentials do not automatically configure Vercel or Render; deployed integrations need separate verification.');
if(json)console.log(JSON.stringify({checks},null,2));else{console.log('WattWise service readiness (secrets redacted)');for(const check of checks)console.log(`[${check.status.toUpperCase()}] ${check.name}: ${check.note}`);}
process.exitCode=checks.some(c=>c.status==='failed')?1:checks.some(c=>c.status==='missing'||c.status==='blocked')?2:0;
