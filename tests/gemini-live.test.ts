import { describe,it,expect,beforeAll,afterAll,vi } from 'vitest';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { extractBill } from '../src/lib/server/ocr';
import { geminiAssistant } from '../src/lib/server/gemini';
import { simulationToolSchema } from '../src/lib/server/assistant-tools';
import { simulate } from '../src/lib/energy';
const enabled=process.env.WATTWISE_GEMINI_LIVE==='1';
if(enabled){const req=createRequire(process.cwd()+'/package.json');createRequire(req.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});}
describe.skipIf(!enabled)('live Gemini, synthetic data only (explicit opt-in; may be billable)',()=>{
 beforeAll(()=>{
  const original=globalThis.fetch;
  vi.spyOn(globalThis,'fetch').mockImplementation(async(...args)=>{
   const response=await original(...args);
   if(!response.ok&&String(args[0]).startsWith('https://generativelanguage.googleapis.com/')){
    const body=await response.clone().json().catch(()=>({}));
    let message=String(body.error?.message||'Provider request rejected');
    for(const key of [process.env.GEMINI_API_KEY,process.env.GOOGLE_API_KEY,process.env.SUPABASE_SERVICE_ROLE_KEY].filter((v):v is string=>Boolean(v)))message=message.replaceAll(key,'[redacted]');
    console.warn('Synthetic Gemini diagnostic',JSON.stringify({httpStatus:response.status,status:body.error?.status,message:message.slice(0,1200)}));
   }
   return response;
  });
 });
 afterAll(()=>vi.restoreAllMocks());
 it('extracts the synthetic image and PDF as pages of one reviewed bill',async()=>{
  const result=await extractBill([{mime:'image/png',bytes:new Uint8Array(await readFile('public/demo/wattwise-sample-electricity-bill.png'))},{mime:'application/pdf',bytes:new Uint8Array(await readFile('public/demo/wattwise-sample-electricity-bill.pdf'))}]);
  expect(result.billedKwh).toBe(280);expect(result.totalAmount).toBe(2200);expect(result.startDate).toBe('2026-10-01');expect(result.endDate).toBe('2026-10-31');
 },120000);
 it('requests a simulation and explains a real engine result',async()=>{
  const appliances=[{id:'fixture-fan',name:'Demonstration fan',category:'Cooling',method:'continuous' as const,watts:75,hoursPerDay:8,quantity:1,dutyCycle:1,daysPerWeek:7}];
  const period={start:'2026-10-01',end:'2026-10-31'},tariff={currency:'INR',flatRate:7.5};
  const call=geminiAssistant('Use simulate_usage for numeric scenarios. Never calculate or invent savings yourself. Only explain the returned engine result; these are modeled assumptions, not measured consumption.',JSON.stringify({question:'Use simulate_usage to calculate reducing fixture-fan use from 8 to 6 hours daily.',appliances,period,tariff}),{name:'simulate_usage',description:'Compute actual modeled savings for explicitly requested appliance changes without changing inventory.',parameters:z.toJSONSchema(simulationToolSchema)});
  const first=await call(true);const tool=first.output.find(o=>o.type==='function_call');if(!tool?.arguments||!tool.call_id)throw new Error('Gemini did not request the required calculation tool.');
  const parsed=simulationToolSchema.parse(JSON.parse(tool.arguments));const changes=Object.fromEntries(parsed.changes.map(({applianceId,...fields})=>[applianceId,fields]));
  const calculation=simulate(appliances,changes,period,tariff);expect(calculation.kwhSaved).toBeCloseTo(4.65);expect(appliances[0].hoursPerDay).toBe(8);
  const final=await call(false,[{call_id:tool.call_id,output:JSON.stringify(calculation)}]);expect(Boolean(final.output.some(o=>o.content?.some(c=>c.text.includes('4.65'))))).toBe(true);
 },120000);
});
