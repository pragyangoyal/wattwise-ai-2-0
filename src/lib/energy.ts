import Decimal from 'decimal.js';
import { z } from 'zod';

export const CALCULATION_VERSION = '1.0.0';
const finite = z.number().finite().nonnegative();
export const applianceSchema = z.object({
  id: z.string(), name: z.string().min(1), category: z.string(),
  method: z.enum(['continuous', 'cycle', 'annual']),
  watts: finite.default(0), hoursPerDay: finite.max(24).default(0),
  daysPerWeek: finite.max(7).default(7), quantity: z.number().int().min(0).max(1000).default(1),
  kwhPerCycle: finite.default(0), cyclesPerWeek: finite.default(0), annualKwh: finite.default(0),
  dutyCycle: finite.max(1).default(1), seasonalMonths: z.array(z.number().int().min(1).max(12)).default([1,2,3,4,5,6,7,8,9,10,11,12]),
  standbyWatts: finite.default(0), uncertaintyPct: finite.max(100).default(20),
});
export type ApplianceInput = z.input<typeof applianceSchema>;
export type Appliance = z.output<typeof applianceSchema>;
export type Period = { start: string; end: string };
export type Tariff = { currency?: string; flatRate?: number; slabs?: { upTo: number | null; rate: number }[]; fixedCharge?: number; taxPct?: number; fixedChargePerDay?: boolean };
export type EstimateItem = { id: string; name: string; category: string; kwh: number; lowKwh: number; highKwh: number; activeDays: number; assumptions: string[] };
export type Estimate = { kwh: number; lowKwh: number; highKwh: number; days: number; items: EstimateItem[]; version: string; assumptions: string[] };
const num = (value: Decimal.Value, places = 6) => new Decimal(value).toDecimalPlaces(places).toNumber();
const money = (value: Decimal.Value) => num(value, 2);
function date(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Dates must use YYYY-MM-DD');
  const result = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(result.getTime()) || result.toISOString().slice(0,10) !== value) throw new Error('Invalid date');
  return result;
}
export function periodDates(period: Period): Date[] {
  const start = date(period.start), end = date(period.end);
  const length = Math.round((end.getTime()-start.getTime())/86400000)+1;
  if (length < 1 || length > 3660) throw new Error('Billing period must be 1–3660 days');
  return Array.from({length},(_,i)=>new Date(start.getTime()+i*86400000));
}
export function estimateAppliance(input: ApplianceInput, period: Period): EstimateItem {
  const a = applianceSchema.parse(input), dates = periodDates(period);
  const active = dates.filter(d=>a.seasonalMonths.includes(d.getUTCMonth()+1));
  const activeDays = active.length * a.daysPerWeek / 7;
  let energy = new Decimal(0);
  const assumptions: string[] = [];
  if(a.method === 'continuous') {
    energy = new Decimal(a.watts).mul(a.hoursPerDay).mul(activeDays).mul(a.dutyCycle).div(1000);
    assumptions.push(`${a.watts} W × ${a.hoursPerDay} h/day × ${num(activeDays,2)} equivalent active days; duty factor ${a.dutyCycle}.`);
  } else if(a.method === 'cycle') {
    energy = new Decimal(a.kwhPerCycle).mul(a.cyclesPerWeek).mul(active.length).div(7);
    assumptions.push(`${a.kwhPerCycle} kWh/cycle × ${a.cyclesPerWeek} cycles/week, spread uniformly over active dates. Days/week does not additionally reduce cycle counts.`);
  } else {
    // Annual labels represent a full calendar year's use. Correct denominator for leap years.
    energy = active.reduce((total,d)=>total.plus(new Decimal(a.annualKwh).div(new Date(Date.UTC(d.getUTCFullYear(),1,29)).getUTCMonth()===1 ? 366:365)),new Decimal(0));
    assumptions.push(`${a.annualKwh} declared kWh/year, prorated by calendar days. Hours and duty factor do not rescale a label.`);
  }
  if(a.standbyWatts > 0) {
    if(a.method !== 'continuous') throw new Error('Standby is only supported for continuous loads; annual labels and cycle energy may already include standby.');
    const operatingHours = new Decimal(a.hoursPerDay).mul(activeDays);
    const standbyHours = Decimal.max(new Decimal(dates.length).mul(24).minus(operatingHours),0);
    energy = energy.plus(standbyHours.mul(a.standbyWatts).div(1000));
    assumptions.push(`Standby ${a.standbyWatts} W applies only outside scheduled operating hours, including off-season dates.`);
  }
  energy = energy.mul(a.quantity);
  assumptions.push(`Quantity ${a.quantity}; illustrative uncertainty ±${a.uncertaintyPct}%, not a statistical confidence interval.`);
  return {id:a.id,name:a.name,category:a.category,kwh:num(energy),lowKwh:num(energy.mul(1-a.uncertaintyPct/100)),highKwh:num(energy.mul(1+a.uncertaintyPct/100)),activeDays:num(activeDays),assumptions};
}
export function estimateProperty(appliances: ApplianceInput[], period: Period): Estimate {
  if(new Set(appliances.map(a=>a.id)).size !== appliances.length) throw new Error('Duplicate appliance identifiers would double-count loads');
  const items = appliances.map(a=>estimateAppliance(a,period));
  const sum = (key:'kwh'|'lowKwh'|'highKwh')=>num(items.reduce((n,i)=>n.plus(i[key]),new Decimal(0)));
  return {kwh:sum('kwh'),lowKwh:sum('lowKwh'),highKwh:sum('highKwh'),days:periodDates(period).length,items,version:CALCULATION_VERSION,assumptions:['Modeled estimates from supplied inputs; no appliance-level meter measurements.','Inclusive billing dates. Weekly schedules use equivalent days, not weekday-specific observations.','Uncertainty bounds aggregate assumption ranges without claiming statistical independence.']};
}
export function calculateTariff(kwh: number, tariff: Tariff, days = 30) {
  finite.parse(kwh); z.number().int().positive().parse(days);
  const currency = tariff.currency ?? 'INR';
  if(!/^[A-Z]{3}$/.test(currency)) throw new Error('Use a three-letter currency code');
  let remaining = new Decimal(kwh), previous = 0, energy = new Decimal(0);
  const breakdown: {kwh:number;rate:number;cost:number}[] = [];
  if(tariff.slabs?.length) {
    let unlimited = false;
    tariff.slabs.forEach((slab,index)=>{
      finite.parse(slab.rate);
      if(unlimited || (slab.upTo !== null && (!Number.isFinite(slab.upTo) || slab.upTo <= previous))) throw new Error('Slab limits must strictly increase and end with an unlimited slab');
      if(slab.upTo === null) { if(index !== tariff.slabs!.length-1) throw new Error('Unlimited slab must be last'); unlimited=true; }
      const units = slab.upTo === null ? remaining : Decimal.min(remaining,slab.upTo-previous);
      energy = energy.plus(units.mul(slab.rate));
      breakdown.push({kwh:num(units),rate:slab.rate,cost:money(units.mul(slab.rate))});
      remaining = remaining.minus(units); previous = slab.upTo ?? previous;
    });
    if(!unlimited) throw new Error('Include an unlimited final tariff slab');
  } else {
    if(tariff.flatRate === undefined) throw new Error('Configure a tariff before estimating cost');
    finite.parse(tariff.flatRate); energy=remaining.mul(tariff.flatRate);
    breakdown.push({kwh,rate:tariff.flatRate,cost:money(energy)});
  }
  finite.parse(tariff.fixedCharge ?? 0); finite.parse(tariff.taxPct ?? 0);
  const fixed=new Decimal(tariff.fixedCharge ?? 0).mul(tariff.fixedChargePerDay ? days:1);
  const tax=energy.plus(fixed).mul(tariff.taxPct ?? 0).div(100);
  return {currency,energyCost:money(energy),fixedCost:money(fixed),tax:money(tax),total:money(energy.plus(fixed).plus(tax)),breakdown,assumptions:['User-configured tariff; taxes applied to energy plus fixed charges. Slabs apply to the selected period without automatic monthly proration.']};
}
export function compareBill(actualKwh: number | null, modeledKwh: number) {
  finite.parse(modeledKwh); if(actualKwh === null) return null; finite.parse(actualKwh);
  const difference=num(new Decimal(actualKwh).minus(modeledKwh));
  return {difference,absoluteDifference:Math.abs(difference),percentageDifference:actualKwh>0?num(new Decimal(difference).div(actualKwh).mul(100),2):null,explanation:'Difference is not evidence of a specific appliance’s usage. Check missing appliances, schedules, billing dates, seasonality, common-area loads and meter/billing differences.'};
}
export function simulate(appliances: ApplianceInput[], changes: Record<string,Partial<ApplianceInput>>, period: Period, tariff: Tariff, proposedTariff=tariff) {
  for(const id of Object.keys(changes)) if(!appliances.some(a=>a.id===id)) throw new Error('Scenario contains an unknown appliance');
  const baseline=estimateProperty(appliances,period), proposed=estimateProperty(appliances.map(a=>({...a,...changes[a.id],id:a.id})),period);
  const baselineCost=calculateTariff(baseline.kwh,tariff,baseline.days), proposedCost=calculateTariff(proposed.kwh,proposedTariff,proposed.days);
  return {baseline,proposed,baselineCost,proposedCost,kwhSaved:num(new Decimal(baseline.kwh).minus(proposed.kwh)),percentageSaved:baseline.kwh>0?num(new Decimal(baseline.kwh).minus(proposed.kwh).div(baseline.kwh).mul(100),2):null,costSaved:money(new Decimal(baselineCost.total).minus(proposedCost.total)),energyCostSaved:money(new Decimal(baselineCost.energyCost).minus(proposedCost.energyCost)),items:baseline.items.map((b,i)=>({id:b.id,name:b.name,baselineKwh:b.kwh,proposedKwh:proposed.items[i].kwh,kwhSaved:num(new Decimal(b.kwh).minus(proposed.items[i].kwh))})),assumptions:['Negative savings indicate increased consumption or cost. Annual extrapolation requires a representative year including seasonality.']};
}
export function recommend(appliances: ApplianceInput[], period: Period, tariff: Tariff) {
  return appliances.flatMap(input=>{
    const a=applianceSchema.parse(input);
    if(a.quantity===0) return [];
    const change:Partial<ApplianceInput>=a.method==='continuous' && a.hoursPerDay>0 ? {hoursPerDay:Math.max(0,a.hoursPerDay-1)} : a.method==='cycle' && a.cyclesPerWeek>0 ? {cyclesPerWeek:Math.max(0,a.cyclesPerWeek-1)} : {};
    if(!Object.keys(change).length) return [];
    const result=simulate(appliances,{[a.id]:change},period,tariff);
    return [{applianceId:a.id,applianceName:a.name,title:a.method==='cycle'?'Reduce one discretionary cycle per week':'Reduce scheduled use by one hour per day',baseline:a,change,kwhSaved:result.kwhSaved,costSaved:result.energyCostSaved,difficulty:'Moderate',caveat:'Only if practical and safe. Do not reduce essential refrigeration, medical devices or necessary ventilation. Savings depend on actual use; fixed charges remain.'}];
  }).filter(r=>r.kwhSaved>0).sort((a,b)=>b.costSaved-a.costSaved);
}
export function forecast(appliances: ApplianceInput[], history: {start:string;end:string;kwh:number}[], periods: Period[], tariff: Tariff) {
  const seenPeriods=new Set<string>();
  const reviewed=history.filter(h=>{const key=`${h.start}|${h.end}`;if(seenPeriods.has(key))return false;seenPeriods.add(key);return true;}).map(h=>({period:{start:h.start,end:h.end},days:periodDates(h).length,kwh:finite.parse(h.kwh)}));
  const historical=reviewed.length>=3;
  const daily=historical?reviewed.reduce((s,h)=>s+h.kwh,0)/reviewed.reduce((s,h)=>s+h.days,0):0;
  const dailyRates=reviewed.map(h=>h.kwh/h.days);
  const observedSpread=historical?Math.sqrt(dailyRates.reduce((s,r)=>s+(r-daily)**2,0)/dailyRates.length):0;
  const seasonal=appliances.some(a=>(a.seasonalMonths?.length??12)<12);
  // Add the modeled seasonal change to the historical aggregate baseline. This
  // preserves its unexplained residual rather than scaling device estimates to bills.
  const historicalModeledDaily=historical&&seasonal?reviewed.reduce((sum,h)=>sum+estimateProperty(appliances,h.period).kwh,0)/reviewed.reduce((sum,h)=>sum+h.days,0):0;
  return periods.map(period=>{
    const model=estimateProperty(appliances,period);
    const seasonalChange=historical&&seasonal?model.kwh-historicalModeledDaily*model.days:0;
    const kwh=historical?num(Math.max(0,daily*model.days+seasonalChange)):model.kwh;
    const seasonalUncertainty=Math.abs(seasonalChange)*Math.max(0,...appliances.map(a=>(a.uncertaintyPct??20)/100));
    const spread=historical?Math.max(observedSpread*model.days+seasonalUncertainty,kwh*.15):Math.max(model.kwh-model.lowKwh,model.highKwh-model.kwh);
    return {period,kwh,lowKwh:num(Math.max(0,kwh-spread)),highKwh:num(kwh+spread),cost:calculateTariff(kwh,tariff,model.days),source:historical?(seasonal?'Historical baseline + configured seasonality':'Historical daily-average baseline'):'Appliance model',explanation:historical?`At least three bills; adjusted for period length. ${seasonal?'Configured seasonal changes are added using the current inventory backcast over historical dates, assuming the inventory and nonseasonal schedules were stable. The unexplained historical residual is retained; device estimates are not fitted to bills. Negative forecasts are clamped to zero. ':''}Range uses observed variability and seasonal assumption uncertainty with a 15% floor, not a confidence interval. No seasonal pattern is learned from sparse history.`:'Configured appliance seasonality and uncertainty; no trained forecasting model.'};
  });
}
export function compareReplacement(input: {currentAnnualKwh:number;replacementAnnualKwh:number;purchasePrice:number;repairCost:number;years:number;rate:number;currentMaintenance?:number;replacementMaintenance?:number;expectedLifespan?:number}) {
  Object.values(input).forEach(v=>finite.parse(v));
  z.number().int().min(1).max(50).parse(input.years);
  if(input.expectedLifespan !== undefined && input.years>input.expectedLifespan) throw new Error('Comparison horizon exceeds replacement expected lifespan');
  const kwhSaved=new Decimal(input.currentAnnualKwh).minus(input.replacementAnnualKwh);
  const energySaved=kwhSaved.mul(input.rate);
  const operatingSaved=energySaved.plus(input.currentMaintenance??0).minus(input.replacementMaintenance??0);
  const upfront=new Decimal(input.purchasePrice).minus(input.repairCost);
  const cumulative=Array.from({length:input.years+1},(_,year)=>({year,keep:money(new Decimal(input.repairCost).plus(new Decimal(input.currentAnnualKwh).mul(input.rate).plus(input.currentMaintenance??0).mul(year))),replace:money(new Decimal(input.purchasePrice).plus(new Decimal(input.replacementAnnualKwh).mul(input.rate).plus(input.replacementMaintenance??0).mul(year)))}));
  return {annualKwhSaved:num(kwhSaved),annualEnergyCostSaved:money(energySaved),annualOperatingCostSaved:money(operatingSaved),netUpfrontDifference:money(upfront),paybackYears:operatingSaved.gt(0)?num(Decimal.max(upfront,0).div(operatingSaved),2):null,cumulative,assumptions:['User-entered prices and energy estimates, not verified market quotes. Constant energy price, no discounting, resale value or future failures. Nonpositive operating savings have no savings-based payback.']};
}
