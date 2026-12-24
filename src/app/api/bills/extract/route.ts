import { z } from 'zod';
import { apiError, authorizeProperty, quota, ApiError } from '@/lib/server/supabase';
import { aiProvider,aiConfigurationMessage } from '@/lib/server/ai-provider';
import { extractBill } from '@/lib/server/ocr';
export const runtime='nodejs';
export const maxDuration=120;
export async function POST(req:Request){try{
  const {propertyId,jobId}=z.object({propertyId:z.string().uuid(),jobId:z.string().uuid()}).parse(await req.json());
  const {db,user}=await authorizeProperty(propertyId);
  if(!aiProvider())throw new ApiError(503,aiConfigurationMessage);
  await quota(db,'ocr');
  const {data:job,error}=await db.from('bill_extraction_jobs').select('*').eq('id',jobId).eq('property_id',propertyId).eq('user_id',user.id).single();if(error||!job)throw new ApiError(404,'Bill upload not found.');
  const paths=z.array(z.string().startsWith(`${user.id}/${propertyId}/`)).min(1).max(10).parse(job.data.paths);
  const files=[];for(const path of paths){const {data,error:downloadError}=await db.storage.from('bills').download(path);if(downloadError||!data)throw new Error('Download failed');files.push({mime:data.type,bytes:new Uint8Array(await data.arrayBuffer())});}
  const extraction=await extractBill(files);const {error:updateError}=await db.from('bill_extraction_jobs').update({data:{...job.data,extraction,status:'needs_review',confirmed:false}}).eq('id',jobId).eq('user_id',user.id);if(updateError)throw updateError;
  return Response.json({extraction,requiresConfirmation:true});
}catch(e){return apiError(e);}}
