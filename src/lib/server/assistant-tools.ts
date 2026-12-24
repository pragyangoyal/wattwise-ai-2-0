import { z } from 'zod';
export const simulationToolSchema=z.object({changes:z.array(z.object({
  applianceId:z.string(),hoursPerDay:z.number().finite().min(0).max(24).optional(),
  watts:z.number().finite().nonnegative().optional(),quantity:z.number().int().min(0).max(1000).optional(),
  cyclesPerWeek:z.number().finite().nonnegative().optional(),kwhPerCycle:z.number().finite().nonnegative().optional(),
  annualKwh:z.number().finite().nonnegative().optional(),daysPerWeek:z.number().finite().min(0).max(7).optional(),
  dutyCycle:z.number().finite().min(0).max(1).optional(),
}).strict()).min(1).max(100)}).strict().superRefine((input,ctx)=>{
  if(new Set(input.changes.map(c=>c.applianceId)).size!==input.changes.length)ctx.addIssue({code:'custom',message:'Specify each appliance only once'});
  if(input.changes.some(c=>Object.keys(c).length===1))ctx.addIssue({code:'custom',message:'Supply at least one numeric change per appliance'});
});
export const replacementInputSchema=z.object({
  currentAnnualKwh:z.number().finite().nonnegative(),replacementAnnualKwh:z.number().finite().nonnegative(),
  purchasePrice:z.number().finite().nonnegative(),repairCost:z.number().finite().nonnegative(),
  years:z.number().int().min(1).max(50),rate:z.number().finite().nonnegative(),
  currentMaintenance:z.number().finite().nonnegative().optional(),replacementMaintenance:z.number().finite().nonnegative().optional(),
  expectedLifespan:z.number().finite().positive().optional(),
});
