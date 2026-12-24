import { describe,it,expect } from 'vitest';
import { parseExtraction } from '../src/lib/server/ocr';
import { detectMime,validateFile,validateOwnedPaths } from '../src/lib/server/uploads';
import { reviewedBillSchema,validateResource } from '../src/lib/server/validation';
describe('OCR extraction boundaries',()=>{
  const sample={provider:'Utility',billedKwh:120,totalAmount:null,startDate:null,endDate:null,billingDays:null,dueDate:null,tariffDetails:null,confidence:'low',sourceSnippets:['120 units'],warnings:['Total unreadable']};
  it('preserves absent fields rather than filling them',()=>{expect(parseExtraction(JSON.stringify(sample)).totalAmount).toBeNull();});
  it('rejects malformed and invented negative units',()=>{expect(()=>parseExtraction(JSON.stringify({...sample,billedKwh:-5}))).toThrow();expect(()=>parseExtraction('{}')).toThrow();});
});
describe('bill upload validation',()=>{
  it('requires unique files in exactly the authorized group prefix',()=>{expect(()=>validateOwnedPaths(['owner/property/group/0.pdf'],'owner','property','group')).not.toThrow();for(const paths of [['other/property/group/0.pdf'],['owner/property/group/../x.pdf'],['owner/property/group/0.pdf','owner/property/group/0.pdf'],['owner/property/other/0.pdf']])expect(()=>validateOwnedPaths(paths,'owner','property','group')).toThrow();});
  it('recognizes signatures rather than extensions',()=>{expect(detectMime(new Uint8Array([0xff,0xd8,0xff,0]))).toBe('image/jpeg');expect(detectMime(new TextEncoder().encode('malware.png'))).toBeNull();});
  it('rejects wrong MIME and empty files',async()=>{await expect(validateFile(new File([new Uint8Array([0xff,0xd8,0xff])],'x.png',{type:'image/png'}))).rejects.toThrow();await expect(validateFile(new File([],'x.pdf',{type:'application/pdf'}))).rejects.toThrow();});
});
describe('persistent resource validation',()=>{
  it('preserves only explicitly supplied saved scenario changes',()=>{
    const base={period:{start:'2026-10-01',end:'2026-10-31'},tariff:{flatRate:7.5}};
    const saved=validateResource('simulations',{...base,changes:{fan:{hoursPerDay:4}}});
    expect(saved).toEqual({...base,changes:{fan:{hoursPerDay:4}}});
    expect(()=>validateResource('simulations',{})).toThrow();
    expect(()=>validateResource('replacement_comparisons',{})).toThrow();
  });
  const bill={billedKwh:100,totalAmount:900,startDate:'2026-01-01',endDate:'2026-01-31',confirmed:true};
  it('accepts only reviewed valid bill periods',()=>{expect(reviewedBillSchema.parse(bill).billedKwh).toBe(100);expect(()=>reviewedBillSchema.parse({...bill,confirmed:false})).toThrow();expect(()=>reviewedBillSchema.parse({...bill,endDate:'2025-12-31'})).toThrow();});
  it('rejects negative appliance data and tariff rates',()=>{expect(()=>validateResource('property_appliances',{id:'x',name:'Fan',category:'Cooling',method:'continuous',watts:-1})).toThrow();expect(()=>validateResource('tariff_profiles',{flatRate:-1})).toThrow();});
  it('validates saved periods, forecast rows and extraction status',()=>{
    expect(()=>validateResource('simulations',{changes:{},period:{start:'2026-02-30',end:'2026-03-01'}})).toThrow();
    expect(()=>validateResource('forecasts',{generatedAt:new Date().toISOString(),version:'1',tariff:{flatRate:7},rows:[{period:{start:'2026-11-01',end:'2026-11-30'},kwh:-1}]})).toThrow();
    expect(()=>validateResource('bill_extraction_jobs',{groupId:crypto.randomUUID(),paths:['x.pdf'],status:'approved'})).toThrow();
  });
});
