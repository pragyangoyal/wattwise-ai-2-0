'use client';
import { createBrowserClient } from '@supabase/ssr';
import { catalogue } from './catalogue';
import type { ApplianceInput, Tariff, Period } from './energy';
import { periodDates,calculateTariff,applianceSchema } from './energy';
export type Row<T> = {id:string;name?:string;data:T;created_at?:string};
export type Property = {id:string;name:string;kind?:string;occupancy?:number;currency?:string};
export type Bill = {provider?:string;billedKwh:number;totalAmount:number;startDate:string;endDate:string;confirmed:boolean;synthetic?:boolean;jobId?:string;dueDate?:string|null;billingDays?:number|null;tariffDetails?:string|null;confidence?:string;sourceSnippets?:string[]};
export type Scenario = {changes:Record<string,Partial<ApplianceInput>>;period:Period;tariff:Tariff;proposedTariff?:Tariff;baseline?:ApplianceInput[];version?:string;kind?:'target';planner?:import('./planner').PlannerInput};
export function usableScenario(value:unknown):value is Scenario {
 try{const s=value as Scenario;if(!s||!s.changes||Array.isArray(s.changes)||typeof s.changes!=='object')return false;periodDates(s.period);calculateTariff(0,s.tariff);if(s.proposedTariff)calculateTariff(0,s.proposedTariff);if(s.baseline)s.baseline.forEach(a=>applianceSchema.parse(a));if(s.kind==='target'&&(!s.planner||!Number.isFinite(s.planner.target)||!Number.isFinite(s.planner.currentBill)||!s.planner.constraints))return false;return true;}catch{return false;}
}
export const defaultPeriod:Period={start:'2026-10-01',end:'2026-10-31'};
export const demoTariff:Tariff={currency:'INR',flatRate:7.5,fixedCharge:100,taxPct:0};
export const configured=()=>Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
export const authClient=()=>createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
export async function api<T>(url:string,method='GET',body?:unknown):Promise<T>{const response=await fetch(url,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});const value=await response.json();if(!response.ok)throw new Error(value.error||'Request failed');return value;}
export const demoKey='wattwise-synthetic-v2';
export type DemoState={profileName?:string;properties:Property[];resources:Record<string,Record<string,Row<unknown>[]>>};
export const walkthroughPropertyId='demo-hackathon-home';
/** Repeatable presentation fixture; existing demo households are preserved. */
export function ensureWalkthrough(state:DemoState):DemoState {
 if(state.properties.some(p=>p.id===walkthroughPropertyId))return state;
 const appliances=[0,2,5,7].map(i=>{const a={...catalogue[i],id:crypto.randomUUID()};if(a.name==='Ceiling fan')a.quantity=3;if(a.name==='LED bulb')a.quantity=6;return{id:a.id,name:a.name,data:a};});
 return {...state,properties:[...state.properties,{id:walkthroughPropertyId,name:'Hackathon Walkthrough Home',kind:'Home',occupancy:3,currency:'INR'}],resources:{...state.resources,[walkthroughPropertyId]:{
  property_appliances:appliances,
  bills:[{id:'walkthrough-october-bill',name:'Synthetic October sample bill',data:{provider:'WattWise Demo Utility (fictional)',billedKwh:280,totalAmount:2200,startDate:defaultPeriod.start,endDate:defaultPeriod.end,dueDate:'2026-11-15',billingDays:31,confirmed:true,synthetic:true}}],
  tariff_profiles:[{id:'walkthrough-tariff',data:{...demoTariff}}],
  simulations:[{id:'walkthrough-ac-plan',name:'AC: 6 to 4 hours daily (sample)',data:{changes:{[appliances[0].id]:{hoursPerDay:4}},period:{...defaultPeriod},tariff:{...demoTariff},proposedTariff:{...demoTariff},baseline:appliances.map(a=>a.data),version:'1.0.0'}}],
 }}};
}
function baseDemo():DemoState {const appliances=[0,5,2,7,11,15,33,35].map((i)=>{const a={...catalogue[i],id:crypto.randomUUID()};if(a.name==='LED bulb')a.quantity=6;if(a.name==='Ceiling fan')a.quantity=3;return{id:a.id,name:a.name,data:a};});return {properties:[{id:'demo-home',name:'Greenwood Home',kind:'Home',occupancy:3,currency:'INR'}],resources:{'demo-home':{property_appliances:appliances,bills:[{id:'synthetic-bill',name:'Synthetic October bill',data:{provider:'Synthetic utility · example only',billedKwh:490,totalAmount:3775,startDate:'2026-10-01',endDate:'2026-10-31',confirmed:true,synthetic:true}}],tariff_profiles:[{id:'demo-tariff',data:demoTariff}],simulations:[{id:'synthetic-scenario',name:'Evening cooling · synthetic scenario',data:{changes:{[appliances[0].id]:{hoursPerDay:4}},period:defaultPeriod,tariff:demoTariff,proposedTariff:demoTariff,baseline:appliances.map(r=>r.data),version:'1.0.0'}}]}}};}

export function seedDemo():DemoState {
 const state=baseDemo();
 const home=state.resources['demo-home'];
 for(const [month,kwh,amount] of [['07',445,3437.5],['08',510,3925],['09',460,3550]] as const){home.bills.push({id:'history-'+month,name:'Reviewed sample bill',data:{provider:'Sample residential utility',billedKwh:kwh,totalAmount:amount,startDate:'2026-'+month+'-01',endDate:'2026-'+month+(month==='09'?'-30':'-31'),confirmed:true,synthetic:true}});}
 const secondaryAppliances=[2,5,7].map(i=>{const a={...catalogue[i],id:crypto.randomUUID()};return {id:a.id,name:a.name,data:a};});
 state.properties.push({id:'demo-apartment',name:'Riverside Apartment',kind:'Apartment',occupancy:2,currency:'INR'});
 state.resources['demo-apartment']={property_appliances:secondaryAppliances,tariff_profiles:[{id:'apartment-tariff',data:{...demoTariff}}],bills:[{id:'apartment-october',data:{provider:'Sample residential utility',billedKwh:110,totalAmount:925,startDate:defaultPeriod.start,endDate:defaultPeriod.end,confirmed:true,synthetic:true}}]};
 return state;
}
