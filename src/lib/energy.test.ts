import { describe,it,expect } from 'vitest';
import { estimateAppliance,estimateProperty,calculateTariff,compareBill,simulate,forecast,compareReplacement,recommend,periodDates,type ApplianceInput } from './energy';
import { catalogue,applyPreset } from './catalogue';
const period={start:'2026-01-01',end:'2026-01-30'};
const fan:ApplianceInput={id:'fan',name:'Fan',category:'Cooling',method:'continuous',watts:100,hoursPerDay:10,quantity:2};
describe('transparent energy engine',()=>{
 it('computes continuous power, quantity, duty and equivalent schedules',()=>{
  expect(estimateAppliance(fan,period).kwh).toBe(60);
  expect(estimateAppliance({...fan,dutyCycle:.5,daysPerWeek:3.5},period).kwh).toBe(15);
 });
 it('computes cycles without additionally applying continuous hours or weekly days',()=>{
  expect(estimateAppliance({...fan,method:'cycle',kwhPerCycle:.7,cyclesPerWeek:4,daysPerWeek:1}, {start:'2026-01-01',end:'2026-01-07'}).kwh).toBe(5.6);
 });
 it('prorates annual labels correctly including leap years',()=>{
  expect(estimateAppliance({...fan,quantity:1,method:'annual',annualKwh:366,hoursPerDay:0}, {start:'2024-02-01',end:'2024-02-29'}).kwh).toBe(29);
  expect(estimateAppliance({...fan,quantity:1,method:'annual',annualKwh:365},period).kwh).toBe(30);
 });
 it('supports partial seasons and standalone standby without double-counting operating hours',()=>{
  const item=estimateAppliance({...fan,quantity:1,seasonalMonths:[2],standbyWatts:1},{start:'2026-01-31',end:'2026-02-02'});
  expect(item.kwh).toBe(2.052);
  expect(()=>estimateAppliance({...fan,method:'annual',standbyWatts:1},period)).toThrow('Standby');
 });
 it('rejects invalid dates, loads and duplicate ids',()=>{
  expect(()=>estimateAppliance({...fan,hoursPerDay:25},period)).toThrow();
  expect(()=>estimateAppliance({...fan,watts:-1},period)).toThrow();
  expect(()=>periodDates({start:'2026-02-30',end:'2026-03-01'})).toThrow();
  expect(()=>estimateProperty([fan,fan],period)).toThrow('Duplicate');
 });
 it('aggregates explicit uncertainty bounds',()=>{
  const result=estimateProperty([{...fan,uncertaintyPct:25}],period);
  expect(result.lowKwh).toBe(45);expect(result.highKwh).toBe(75);
 });
 it('calculates decimal-safe flat rates, fixed daily charges and taxes',()=>{
  const result=calculateTariff(.1,{flatRate:.2,fixedCharge:.1,fixedChargePerDay:true,taxPct:10},30);
  expect(result.energyCost).toBe(.02);expect(result.fixedCost).toBe(3);expect(result.total).toBe(3.32);
 });
 it('calculates cumulative slabs and rejects incomplete or unordered tariffs',()=>{
  expect(calculateTariff(250,{slabs:[{upTo:100,rate:2},{upTo:200,rate:4},{upTo:null,rate:6}],fixedCharge:50}).total).toBe(950);
  expect(()=>calculateTariff(100,{slabs:[{upTo:100,rate:2}]})).toThrow();
  expect(()=>calculateTariff(100,{slabs:[{upTo:100,rate:2},{upTo:50,rate:4},{upTo:null,rate:6}]})).toThrow();
  expect(()=>calculateTariff(100,{})).toThrow('Configure');
 });
 it('keeps discrepancy signed and protects zero actual denominators',()=>{
  expect(compareBill(100,80)).toMatchObject({difference:20,absoluteDifference:20,percentageDifference:20});
  expect(compareBill(0,80)?.percentageDifference).toBeNull();expect(compareBill(null,80)).toBeNull();
 });
 it('simulates multiple independent changes without mutating inventory',()=>{
  const source=[fan,{...fan,id:'second',quantity:1}];
  const result=simulate(source,{fan:{hoursPerDay:5},second:{quantity:0}},period,{flatRate:5,fixedCharge:100});
  expect(result.kwhSaved).toBe(60);expect(result.costSaved).toBe(300);expect(source[0].hoursPerDay).toBe(10);
  expect(simulate([fan],{fan:{hoursPerDay:20}},period,{flatRate:5}).kwhSaved).toBe(-60);
  expect(()=>simulate([fan],{unknown:{quantity:2}},period,{flatRate:5})).toThrow('unknown');
 });
 it('uses model fallback until three bills and normalizes historical billing days',()=>{
  expect(forecast([fan],[],[period],{flatRate:5})[0].source).toBe('Appliance model');
  const history=[1,3,4].map(month=>({start:`2025-${String(month).padStart(2,'0')}-01`,end:`2025-${String(month).padStart(2,'0')}-30`,kwh:90}));
  expect(forecast([fan],history,[{start:'2026-02-01',end:'2026-02-28'}],{flatRate:5})[0].kwh).toBe(84);
  expect(forecast([fan],[1,2,3].map(()=>({...period,kwh:90})),[period],{flatRate:5})[0].source).toBe('Appliance model');
 });
 it('calculates replacement economics and impossible payback',()=>{
  const input={currentAnnualKwh:500,replacementAnnualKwh:250,purchasePrice:20000,repairCost:5000,years:10,rate:8};
  expect(compareReplacement(input)).toMatchObject({annualKwhSaved:250,annualEnergyCostSaved:2000,netUpfrontDifference:15000,paybackYears:7.5});
  expect(compareReplacement({...input,replacementAnnualKwh:600}).paybackYears).toBeNull();
  expect(()=>compareReplacement({...input,expectedLifespan:5})).toThrow('lifespan');
 });
 it('adds configured seasonal changes to historical totals without fitting appliance estimates to bills',()=>{
  const seasonal={...fan,id:'seasonal',quantity:1,watts:1000,hoursPerDay:1,seasonalMonths:[7]};
  const history=[{start:'2026-01-01',end:'2026-01-31',kwh:93},{start:'2026-02-01',end:'2026-02-28',kwh:84},{start:'2026-03-01',end:'2026-03-31',kwh:93}];
  const july={start:'2026-07-01',end:'2026-07-31'};
  const result=forecast([fan,seasonal],history,[july],{flatRate:5})[0];
  expect(result.kwh).toBe(124);expect(result.source).toContain('configured seasonality');
  expect(estimateProperty([fan,seasonal],july).kwh).toBe(93);
  expect(fan.hoursPerDay).toBe(10);
 });
 it('traces recommendation savings to deterministic scenarios',()=>{
  const recommendation=recommend([fan],period,{flatRate:5})[0];
  expect(recommendation.kwhSaved).toBe(6);expect(recommendation.costSaved).toBe(30);
 });
 it('seeds useful labelled defaults and category-specific presets',()=>{
  expect(catalogue).toHaveLength(40);
  expect(applyPreset(catalogue.find(a=>a.name==='Ceiling fan')!,'High').hoursPerDay).toBe(10);
  expect(applyPreset(catalogue.find(a=>a.name==='LED bulb')!,'High').hoursPerDay).toBe(9);
  expect(applyPreset(catalogue.find(a=>a.name==='Refrigerator')!,"I Don't Know").uncertaintyPct).toBe(50);
 });
});
