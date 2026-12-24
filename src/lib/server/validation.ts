import { z } from 'zod';
import { applianceSchema, calculateTariff, periodDates } from '@/lib/energy';
import { extractionSchema } from './ocr';
import { replacementInputSchema } from './assistant-tools';
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const period=z.object({start:date,end:date}).superRefine((p,ctx)=>{try{periodDates(p);}catch{ctx.addIssue({code:'custom',message:'Invalid period'});}});
const finite=z.number().finite().nonnegative();
const tariff=z.object({currency:z.string().regex(/^[A-Z]{3}$/).optional(),flatRate:finite.optional(),slabs:z.array(z.object({upTo:finite.nullable(),rate:finite})).optional(),fixedCharge:finite.optional(),taxPct:finite.optional(),fixedChargePerDay:z.boolean().optional()}).passthrough().superRefine((value,ctx)=>{try{calculateTariff(0,value,30);}catch{ctx.addIssue({code:'custom',message:'Invalid tariff'});}});
const estimateItem=z.object({id:z.string(),name:z.string(),category:z.string(),kwh:finite,lowKwh:finite,highKwh:finite,assumptions:z.array(z.string())}).passthrough();
export const reviewedBillSchema=z.object({
  billedKwh:z.number().finite().nonnegative(),totalAmount:z.number().finite().nonnegative(),
  startDate:date,endDate:date,confirmed:z.literal(true),provider:z.string().max(200).optional(),jobId:z.string().uuid().optional(),
}).passthrough().superRefine((bill,ctx)=>{try{periodDates({start:bill.startDate,end:bill.endDate});}catch{ctx.addIssue({code:'custom',message:'Invalid billing period'});}});
export function validateResource(resource:string,data:Record<string,unknown>){
  if(resource==='property_appliances')return applianceSchema.parse(data);
  if(resource==='bills')return reviewedBillSchema.parse(data);
  if(resource==='tariff_profiles')return tariff.parse(data);
  if(resource==='bill_extraction_jobs')return z.object({groupId:z.string().uuid(),paths:z.array(z.string()).min(1).max(10),status:z.enum(['uploaded','processing','needs_review','failed']),extraction:extractionSchema.optional()}).passthrough().parse(data);
  if(resource==='usage_profiles'||resource==='usage_presets')return z.object({preset:z.enum(['Low','Medium','High','Custom',"I Don't Know"]).optional(),hoursPerDay:finite.max(24).optional(),daysPerWeek:finite.max(7).optional(),cyclesPerWeek:finite.optional(),appliances:z.array(applianceSchema).optional()}).passthrough().parse(data);
  if(resource==='simulations'){
    // Zod 4 applies inner defaults even after .partial(). Remove defaults first so
    // saving one adjusted field never resets unrelated baseline assumptions.
    const changeSchema=z.object(Object.fromEntries(Object.entries(applianceSchema.shape).map(([key,field])=>[key,(field instanceof z.ZodDefault?field.removeDefault():field).optional()]))).strict();
    const planner=z.object({currentBill:finite,target:finite,constraints:z.record(z.string(),z.object({locked:z.boolean().optional(),minHours:finite.max(24).optional(),minCycles:finite.optional()}).strict())});
    const schema=z.object({changes:z.record(z.string(),changeSchema),period,tariff,proposedTariff:tariff.optional(),baseline:z.array(applianceSchema).optional(),version:z.string().optional(),kind:z.literal('target').optional(),planner:planner.optional()}).passthrough().superRefine((value,ctx)=>{if(value.kind==='target'&&!value.planner)ctx.addIssue({code:'custom',message:'Target plans require planner inputs'});if(value.baseline){const ids=new Set(value.baseline.map(a=>a.id));if(ids.size!==value.baseline.length||Object.keys(value.changes).some(id=>!ids.has(id)))ctx.addIssue({code:'custom',message:'Scenario changes must refer to its unique baseline appliances'});}});return schema.parse(data);
  }
  if(resource==='energy_estimates')return z.object({kwh:finite,lowKwh:finite,highKwh:finite,days:z.number().int().positive().max(3660),version:z.string().min(1),period,items:z.array(estimateItem),appliances:z.array(applianceSchema).optional(),tariff:tariff.nullable().optional()}).passthrough().parse(data);
  if(resource==='recommendations')return z.object({period,calculationVersion:z.string(),items:z.array(z.object({applianceId:z.string(),kwhSaved:z.number().finite(),costSaved:z.number().finite(),baseline:applianceSchema,change:z.record(z.string(),z.unknown())}).passthrough())}).passthrough().parse(data);
  if(resource==='forecasts')return z.object({generatedAt:z.iso.datetime(),version:z.string(),tariff,rows:z.array(z.object({period,kwh:finite}).passthrough()).max(120)}).passthrough().parse(data);
  if(resource==='replacement_comparisons'){
    return replacementInputSchema.refine(v=>v.expectedLifespan===undefined||v.years<=v.expectedLifespan,{message:'Horizon exceeds expected lifespan'}).parse(data);
  }
  if(resource==='ai_conversations')return z.object({messages:z.array(z.object({role:z.enum(['user','assistant']),content:z.string().max(20000)})).max(500)}).passthrough().parse(data);
  return data;
}
