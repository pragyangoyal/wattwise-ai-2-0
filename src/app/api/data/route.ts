import { z } from 'zod';
import { apiError, authorizeProperty } from '@/lib/server/supabase';
import { validateResource } from '@/lib/server/validation';
import { ApiError } from '@/lib/server/supabase';
const resources=z.enum(['property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','energy_estimates','simulations','recommendations','forecasts','replacement_comparisons','ai_conversations']);
const record=z.object({id:z.string().uuid().optional(),name:z.string().max(200).optional(),data:z.record(z.string(),z.unknown())});
function params(req:Request){const p=new URL(req.url).searchParams;return {resource:resources.parse(p.get('resource')),propertyId:z.string().uuid().parse(p.get('propertyId'))};}
function allowGenericWrite(resource:string){if(resource==='bill_extraction_jobs'||resource==='energy_estimates')throw new ApiError(400,'Use the dedicated upload, extraction or estimate endpoint for this resource.');}
export async function GET(req:Request){try{const {resource,propertyId}=params(req);const {db,user}=await authorizeProperty(propertyId);const {data,error}=await db.from(resource).select('*').eq('property_id',propertyId).eq('user_id',user.id).order('created_at',{ascending:false}).limit(500);if(error)throw error;return Response.json(data);}catch(e){return apiError(e);}}
export async function POST(req:Request){try{const {resource,propertyId}=params(req);const {db,user}=await authorizeProperty(propertyId);allowGenericWrite(resource);const input=record.parse(await req.json());input.data=validateResource(resource,input.data);const {data,error}=await db.from(resource).insert({...input,user_id:user.id,property_id:propertyId}).select().single();if(error)throw error;return Response.json(data,{status:201});}catch(e){return apiError(e);}}
export async function PATCH(req:Request){try{const {resource,propertyId}=params(req);const {db,user}=await authorizeProperty(propertyId);allowGenericWrite(resource);const {id,...input}=record.required({id:true}).parse(await req.json());input.data=validateResource(resource,input.data);const {data,error}=await db.from(resource).update(input).eq('id',id).eq('property_id',propertyId).eq('user_id',user.id).select().single();if(error)throw error;return Response.json(data);}catch(e){return apiError(e);}}
export async function DELETE(req:Request){try{
  const {resource,propertyId}=params(req);const {db,user}=await authorizeProperty(propertyId);const id=z.string().uuid().parse(new URL(req.url).searchParams.get('id'));const cleanup:string[]=[];
  const {data:record,error:readError}=await db.from(resource).select('data').eq('id',id).eq('property_id',propertyId).eq('user_id',user.id).single();if(readError||!record)throw new ApiError(404,'Record not found.');
  if(resource==='bill_extraction_jobs'){
    const {data:references,error}=await db.from('bills').select('id').eq('property_id',propertyId).eq('user_id',user.id).contains('data',{jobId:id}).limit(1);if(error)throw error;
    if(references?.length)throw new ApiError(409,'Delete the reviewed bill referencing these files first.');
    const paths=z.array(z.string().startsWith(`${user.id}/${propertyId}/`)).max(10).parse(record.data.paths);
    cleanup.push(...paths);
  }
  // Remove uploaded source files when deleting their final reviewed bill reference.
  if(resource==='bills'&&typeof record.data.jobId==='string'){
    const jobId=z.string().uuid().parse(record.data.jobId);
    const {data:references,error:referenceError}=await db.from('bills').select('id').eq('property_id',propertyId).eq('user_id',user.id).contains('data',{jobId}).neq('id',id);if(referenceError)throw referenceError;
    if(!references?.length){
      const {data:job,error:jobError}=await db.from('bill_extraction_jobs').select('data').eq('id',jobId).eq('property_id',propertyId).eq('user_id',user.id).maybeSingle();if(jobError)throw jobError;
      if(job){const paths=z.array(z.string().startsWith(`${user.id}/${propertyId}/`)).max(10).parse(job.data.paths);cleanup.push(...paths);}
    }
  }
  if(resource==='bills'){const {error}=await db.rpc('delete_reviewed_bill',{p_property_id:propertyId,p_bill_id:id});if(error)throw error;}else{const {error}=await db.from(resource).delete().eq('id',id).eq('property_id',propertyId).eq('user_id',user.id);if(error)throw error;}
  // Commit record deletion before removing original files. A failed database write
  // must never leave a retained bill referencing files that have already gone.
  if(cleanup.length){const {error}=await db.storage.from('bills').remove(cleanup);if(error){console.error('WattWise private file cleanup failed');return Response.json({deleted:true,warning:'Record deleted, but private file cleanup is incomplete. Contact support before deleting the account.'});}}
  return Response.json({deleted:true});
}catch(e){return apiError(e);}}
