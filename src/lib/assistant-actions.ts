import { z } from 'zod';
import { applianceSchema, estimateProperty, simulate, compareBill, type ApplianceInput, type Period, type Tariff } from './energy';
import { planSavings, type PlannerInput } from './planner';
export type AssistantRow={id:string;name?:string;data:Record<string,unknown>};
export const mutationSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('add'),resource:z.literal('property_appliances'),name:z.string().min(1).max(200),data:applianceSchema}),
 z.object({kind:z.literal('edit'),resource:z.literal('property_appliances'),id:z.string(),name:z.string().min(1).max(200),data:applianceSchema,expected:z.string()}),
 z.object({kind:z.literal('delete'),resource:z.enum(['property_appliances','simulations']),id:z.string(),name:z.string(),expected:z.string()}),
]);
export type Mutation=z.infer<typeof mutationSchema>;
export type AssistantReply={answer:string;mutation?:Mutation;simulation?:{changes:Record<string,Partial<ApplianceInput>>;result:ReturnType<typeof simulate>};planner?:{input:PlannerInput;result:ReturnType<typeof planSavings>}};
export function fingerprint(value:unknown):string {if(Array.isArray(value))return '['+value.map(fingerprint).join(',')+']';if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+fingerprint(v)).join(',')+'}';return JSON.stringify(value)??'null';}
const numeric=(s:string)=>Number(s.replace(/,/g,''));
export function interpretCommand(question:string,context:{appliances:ApplianceInput[];scenarios:AssistantRow[];period:Period;tariff?:Tariff;currentBill?:number;currentBillKwh?:number}):AssistantReply|null {
 const {appliances,scenarios,period,tariff}=context;
 const text=question.trim(),lower=text.toLowerCase();
 const target=lower.match(/(?:bill|inr|₹|rs\.?)[^\d]*(\d[\d,]*(?:\.\d+)?)[\s\S]*?(?:to|target|want|desired)[^\d]*(\d[\d,]*(?:\.\d+)?)/)||lower.match(/target[^\d]*(\d[\d,]*(?:\.\d+)?)/);
 if(target){if(!tariff)return {answer:'Configure a tariff first to calculate a target plan.'};const currentBill=target[2]?numeric(target[1]):context.currentBill;if(currentBill===undefined)return {answer:'Enter your current bill amount and desired bill.'};const input:PlannerInput={currentBill,target:numeric(target[2]||target[1]),constraints:{}};const lock=/do not|don't|keep|lock|unchanged/.test(lower);if(lock){for(const a of appliances)if(/\bac\b|air.condition/i.test(a.name)&&/\bac\b|air.condition/i.test(lower))input.constraints[a.id]={locked:true};}return {answer:'Calculated a comfort-aware plan using your selected household. Review the target and comfort constraints in Reach My Bill Target.',planner:{input,result:planSavings(appliances,period,tariff,input)}};}
 if(/^(show|list|what are).*appliances/i.test(text))return {answer:appliances.length?appliances.map(a=>`${a.name}: quantity ${a.quantity??1}, ${a.watts??0} W, ${a.hoursPerDay??0} hours/day (${a.method}).`).join('\n'):'This household has no appliances yet.'};
 if(/why|difference|match|discrepancy/.test(lower)&&/bill|estimate|kwh/.test(lower)){
  const estimated=estimateProperty(appliances,period),gap=compareBill(context.currentBillKwh??null,estimated.kwh);
  return {answer:gap?`${context.currentBillKwh} billed kWh versus ${estimated.kwh.toFixed(2)} modeled kWh: ${gap.difference.toFixed(2)} kWh difference. ${gap.explanation}`:'Add a reviewed bill for exactly the selected billing dates to compare actual billed energy with the appliance model.'};
 }
 const add=lower.match(/^add\s+(?:a\s+|an\s+)?(\d+(?:\.\d+)?)\s*[- ]?watts?\s+(.+?)\s+(?:that\s+)?(?:runs?|for)\s+(\d+(?:\.\d+)?)\s*hours?/);
 if(add){const a=applianceSchema.parse({id:'pending',name:add[2].trim(),category:'Miscellaneous',method:'continuous',watts:Number(add[1]),hoursPerDay:Number(add[3])});return {answer:`Proposed: add ${a.name}, ${a.watts} W, ${a.hoursPerDay} hours/day. Confirm to save to this household.`,mutation:{kind:'add',resource:'property_appliances',name:a.name,data:a}};}
 const deleting=/^(delete|remove)\b/.test(lower);
 const scenarioDelete=deleting&&/scenario|simulation|savings plan/.test(lower);
 if(scenarioDelete){const label=lower.replace(/^(delete|remove)\s+(?:the\s+)?(?:saved\s+)?(?:scenario|simulation|savings plan)\s*/,'').replace(/["']/g,'').trim();const found=scenarios.filter(r=>label&&r.name?.toLowerCase().includes(label));if(found.length!==1)return {answer:found.length>1?'Several saved plans match. Use the exact saved name.':'Specify the exact saved scenario or savings plan name.'};const r=found[0];return {answer:`Delete saved plan “${r.name}” from the selected household?`,mutation:{kind:'delete',resource:'simulations',id:r.id,name:r.name||'Saved plan',expected:fingerprint(r.data)}};}
 const sim=/what if|if i|how much.*sav|simulate|reduce|reducing/.test(lower)&&!/^change|^edit|^update/.test(lower);
 const editing=/^(change|edit|update)\b/.test(lower);
 if(deleting||sim||editing){
   const words=(s:string)=>s.toLowerCase().replace(/air conditioner/g,'ac').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>1&&!['my','the','this','usage','hours','daily'].includes(w));
   const q=words(text);const scored=appliances.map(a=>({a,score:words(a.name).filter(w=>q.includes(w)).length}));const max=Math.max(0,...scored.map(r=>r.score));const matches=scored.filter(r=>r.score===max&&r.score>0).map(r=>r.a);
   if(matches.length!==1)return {answer:matches.length?`Which appliance do you mean? ${matches.map(a=>a.name).join(', ')}. Use its full name.`:'Name the appliance in this household, for example “Change bedroom fan usage to 6 hours”.'};
   const a=matches[0];if(deleting)return {answer:`Delete “${a.name}” from the selected household? Nothing changes until you confirm.`,mutation:{kind:'delete',resource:'property_appliances',id:a.id,name:a.name,expected:fingerprint(a)}};
   const absolute=lower.match(/(?:to|for)\s*(\d+(?:\.\d+)?)\s*hours?/);
   const relative=lower.match(/by\s*(\d+(?:\.\d+)?|one|two|three)\s*hours?/);
   const amount=relative?({one:1,two:2,three:3}[relative[1]]??Number(relative[1])):0;
   const hours=absolute?Number(absolute[1]):relative?Math.max(0,(a.hoursPerDay??0)-amount):null;
   if(a.method!=='continuous'||hours===null||hours>24)return {answer:'For this command, specify a scheduled appliance and its desired hours/day (0–24). Cycle and annual assumptions can be adjusted in the manual simulator.'};
   const changes={[a.id]:{hoursPerDay:hours}};
   if(editing){const data=applianceSchema.parse({...a,hoursPerDay:hours});return {answer:`Proposed: ${a.name}, ${a.hoursPerDay} → ${hours} hours/day. Confirm to update the saved appliance.`,mutation:{kind:'edit',resource:'property_appliances',id:a.id,name:a.name,data,expected:fingerprint(a)}};}
   if(!tariff)return {answer:'Configure the household tariff to calculate monetary savings.'};const result=simulate(appliances,changes,period,tariff);return {answer:`Calculated ${result.kwhSaved.toFixed(2)} kWh and ${result.costSaved.toFixed(2)} ${tariff.currency||'INR'} estimated full tariff savings. Original inventory unchanged.`,simulation:{changes,result}};
 }
 if(/most|largest|contribut/.test(lower)){const top=estimateProperty(appliances,period).items.sort((a,b)=>b.kwh-a.kwh)[0];return {answer:top?`${top.name}: ${top.kwh.toFixed(2)} modeled kWh. Based on the supplied schedule and power assumptions, not a meter measurement.`:'Add appliances to see modeled contributions.'};}
 return null;
}
