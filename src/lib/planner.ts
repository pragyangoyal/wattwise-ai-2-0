import { applianceSchema, calculateTariff, simulate, type ApplianceInput, type Period, type Tariff } from './energy';

export type Comfort = { locked?: boolean; minHours?: number; minCycles?: number };
export type PlannerInput = { currentBill: number; target: number; constraints: Record<string, Comfort> };
export function essential(a: ApplianceInput) {
  return /fridge|refrigerat|freezer|medical|oxygen|ventilat|CPAP/i.test(a.name+' '+a.category);
}
/** Deterministic bounded search. Monetary differences always come from simulate().
 * Retains the bill/model residual; never rescales device consumption to a bill. */
export function planSavings(appliances: ApplianceInput[], period: Period, tariff: Tariff, input: PlannerInput) {
  if (![input.currentBill,input.target].every(v=>Number.isFinite(v)&&v>=0)) throw new Error('Enter nonnegative current and target bills.');
  const required = Math.max(0,input.currentBill-input.target);
  const changes: Record<string,Partial<ApplianceInput>> = {};
  const normalized=appliances.map(a=>applianceSchema.parse(a));
  for(const id of Object.keys(input.constraints)) if(!normalized.some(a=>a.id===id)) throw new Error('A comfort constraint refers to an unknown appliance.');
  const limits=normalized.map(a=>{
    const c=input.constraints[a.id]||{};
    const field=a.method==='cycle'?'cyclesPerWeek':'hoursPerDay';
    const baseline=a[field];
    const floor=field==='hoursPerDay'?(c.minHours??Math.max(0,baseline*.5)):(c.minCycles??Math.max(0,baseline*.5));
    if(!Number.isFinite(floor)||floor<0||floor>baseline) throw new Error(`Minimum for ${a.name} must be between 0 and ${baseline}.`);
    return {a,field,floor,locked:c.locked||essential(a)||a.method==='annual'} as const;
  });
  const maximum:Record<string,Partial<ApplianceInput>>={};
  for(const l of limits){if(l.locked)continue;if(l.a.method==='continuous'&&l.a.watts*l.a.dutyCycle<=l.a.standbyWatts)continue;maximum[l.a.id]={[l.field]:l.floor};}
  const baseline=simulate(normalized,{},period,tariff);
  let result=baseline;
  if(required>0){
    const maximal=simulate(normalized,maximum,period,tariff);
    let fraction=1;
    if(maximal.costSaved>=required){
      let low=0,high=1;
      for(let i=0;i<36;i++){
        const mid=(low+high)/2;
        const proposed=Object.fromEntries(limits.filter(l=>maximum[l.a.id]).map(l=>[l.a.id,{[l.field]:l.a[l.field]-(l.a[l.field]-l.floor)*mid}]));
        const r=simulate(normalized,proposed,period,tariff);
        if(r.costSaved>=required)high=mid;else low=mid;
      }
      fraction=high;
    }
    for(const l of limits)if(maximum[l.a.id]){const value=l.a[l.field]-(l.a[l.field]-l.floor)*fraction;if(value<l.a[l.field]-1e-8)changes[l.a.id]={[l.field]:Number(value.toFixed(6))};}
    result=simulate(normalized,changes,period,tariff);
  }
  const achievableBill=Math.max(0,Number((input.currentBill-result.costSaved).toFixed(2)));
  return {input,changes,result,required,achievableBill,feasible:achievableBill<=input.target+.02,
    shortfall:Math.max(0,Number((achievableBill-input.target).toFixed(2))),
    modeledFixedFloor:calculateTariff(0,tariff,result.baseline.days).total,
    residual:Number((input.currentBill-result.baselineCost.total).toFixed(2)),
    assumptions:['Estimated bill = entered bill minus modeled full tariff savings; the unexplained bill/model residual is held constant.','Essential refrigeration, medical devices, ventilation and annual-label loads are protected. Other loads default to a 50% schedule floor; edit floors to reflect comfort.','Proportional reductions use the same fraction of each adjustable schedule’s allowed flexibility; this is not a globally optimal lifestyle plan. No AC temperature or efficiency changes are inferred.','Savings are estimates for the selected dates, not guaranteed bill reductions. Fixed charges remain.']};
}
