import { describe,it,expect } from 'vitest';
import { simulationToolSchema,replacementInputSchema } from '../src/lib/server/assistant-tools';
import { simulate,compareReplacement } from '../src/lib/energy';
describe('AI deterministic tool argument boundaries',()=>{
  it('preserves only supplied numeric cycle changes without adding power/hour assumptions',()=>{
    const parsed=simulationToolSchema.parse({changes:[{applianceId:'washer',cyclesPerWeek:2}]});
    expect(parsed.changes[0]).toEqual({applianceId:'washer',cyclesPerWeek:2});
    const result=simulate([{id:'washer',name:'Washer',category:'Laundry',method:'cycle',kwhPerCycle:1,cyclesPerWeek:4}],{washer:{cyclesPerWeek:2}},{start:'2026-10-01',end:'2026-10-28'},{flatRate:5});
    expect(result.kwhSaved).toBe(8);
  });
  it('allows annual label, duty and weekly schedule changes and rejects invalid scopes',()=>{
    expect(simulationToolSchema.parse({changes:[{applianceId:'label',annualKwh:150},{applianceId:'fan',daysPerWeek:5,dutyCycle:.5}]}).changes).toHaveLength(2);
    for(const changes of [[{applianceId:'a',hoursPerDay:25}],[{applianceId:'a',daysPerWeek:8}],[{applianceId:'a',dutyCycle:2}],[{applianceId:'a',user_id:'other',watts:3}],[{applianceId:'a'}],[{applianceId:'a',watts:1},{applianceId:'a',watts:2}]])expect(()=>simulationToolSchema.parse({changes})).toThrow();
  });
  it('requires actual user-supplied replacement inputs before calculating payback',()=>{
    expect(()=>replacementInputSchema.parse({purchasePrice:100})).toThrow();
    const inputs=replacementInputSchema.parse({currentAnnualKwh:500,replacementAnnualKwh:200,purchasePrice:10000,repairCost:1000,years:5,rate:10});
    expect(compareReplacement(inputs).paybackYears).toBe(3);
  });
});
