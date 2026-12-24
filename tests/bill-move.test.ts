import { describe,it,expect } from 'vitest';
import { billMoveSchema,movedBillPaths } from '../src/lib/server/bill-move';
describe('bill reassignment boundaries',()=>{
  it('changes only the owned property prefix and preserves grouping and filenames',()=>{
    expect(movedBillPaths(['owner/source/group/0.pdf','owner/source/group/1.png'],'owner','source','target')).toEqual(['owner/target/group/0.pdf','owner/target/group/1.png']);
  });
  it('rejects foreign ownership, traversal, duplicates and wrong source properties',()=>{
    for(const paths of [['other/source/group/a.pdf'],['owner/source/group/../a.pdf'],['owner/wrong/group/a.pdf'],['owner/source/group/a.pdf','owner/source/group/a.pdf']])expect(()=>movedBillPaths(paths,'owner','source','target')).toThrow();
  });
  it('requires distinct validated properties',()=>{
    const id='0dd78b14-2400-4ff8-b73c-046f5c703b85';
    expect(()=>billMoveSchema.parse({sourcePropertyId:id,targetPropertyId:id,billId:id})).toThrow();
    expect(()=>billMoveSchema.parse({sourcePropertyId:'foreign',targetPropertyId:id,billId:id})).toThrow();
  });
});
