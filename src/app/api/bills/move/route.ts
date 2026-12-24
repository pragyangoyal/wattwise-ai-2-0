import { z } from 'zod';
import { apiError,authorizeProperty,ApiError } from '@/lib/server/supabase';
import { billMoveSchema,movedBillPaths } from '@/lib/server/bill-move';
export async function POST(req:Request){try{
  const {sourcePropertyId,targetPropertyId,billId}=billMoveSchema.parse(await req.json());
  const {db,user}=await authorizeProperty(sourcePropertyId);await authorizeProperty(targetPropertyId);
  const {data:bill,error}=await db.from('bills').select('*').eq('id',billId).eq('property_id',sourcePropertyId).eq('user_id',user.id).single();if(error||!bill)throw new ApiError(404,'Bill not found.');
  const duplicate=await db.from('bills').select('id').eq('property_id',targetPropertyId).eq('user_id',user.id).contains('data',{startDate:bill.data.startDate,endDate:bill.data.endDate,billedKwh:bill.data.billedKwh}).limit(1);if(duplicate.error)throw duplicate.error;if(duplicate.data?.length)throw new ApiError(409,'A matching bill already exists in the target property.');
  const jobId=bill.data.jobId?z.string().uuid().parse(bill.data.jobId):null;
  let oldPaths:string[]=[],newPaths:string[]=[];
  if(jobId){
    const references=await db.from('bills').select('id').eq('user_id',user.id).contains('data',{jobId});if(references.error)throw references.error;if(references.data?.length!==1)throw new ApiError(409,'This upload is shared by multiple bills. Remove shared references before reassignment.');
    const job=await db.from('bill_extraction_jobs').select('data').eq('id',jobId).eq('property_id',sourcePropertyId).eq('user_id',user.id).single();if(job.error||!job.data)throw new ApiError(409,'The bill upload is missing or belongs to another property.');
    oldPaths=z.array(z.string()).parse(job.data.data.paths);newPaths=movedBillPaths(oldPaths,user.id,sourcePropertyId,targetPropertyId);
  }
  const moved:number[]=[];
  try{
    for(let i=0;i<oldPaths.length;i++){const {error}=await db.storage.from('bills').move(oldPaths[i],newPaths[i]);if(error)throw error;moved.push(i);}
    const result=await db.rpc('move_reviewed_bill',{p_bill_id:billId,p_source_property:sourcePropertyId,p_target_property:targetPropertyId,p_job_id:jobId,p_old_paths:oldPaths,p_new_paths:newPaths});if(result.error)throw result.error;
    return Response.json({moved:true,billId,propertyId:targetPropertyId});
  }catch(error){
    let compensationFailed=false;for(const i of moved.reverse()){const restored=await db.storage.from('bills').move(newPaths[i],oldPaths[i]);if(restored.error)compensationFailed=true;}
    if(compensationFailed)throw new ApiError(503,'Bill reassignment failed and some source files could not be restored. Contact the deployment administrator before retrying.');
    throw error;
  }
}catch(e){return apiError(e);}}
