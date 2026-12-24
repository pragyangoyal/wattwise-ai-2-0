import { z } from 'zod';
import { apiError,authorizeProperty,ApiError,quota } from '@/lib/server/supabase';
import { validateFile,validateOwnedPaths } from '@/lib/server/uploads';
export const runtime='nodejs';
export const maxDuration=60;
const schema=z.object({propertyId:z.string().uuid(),groupId:z.string().uuid(),paths:z.array(z.string()).min(1).max(10)});
export async function POST(req:Request){try{
  const {propertyId,groupId,paths}=schema.parse(await req.json());const {db,user}=await authorizeProperty(propertyId);await quota(db,'upload');
  validateOwnedPaths(paths,user.id,propertyId,groupId);
  const existing=await db.from('bill_extraction_jobs').select('*').eq('property_id',propertyId).eq('user_id',user.id).contains('data',{groupId}).maybeSingle();if(existing.error)throw existing.error;
  const result=async(job:Record<string,unknown>,status:number)=>{const {data:files,error}=await db.storage.from('bills').createSignedUrls(paths,300);if(error)throw error;return Response.json({job,files},{status});};
  if(existing.data){if(JSON.stringify(existing.data.data.paths)!==JSON.stringify(paths))throw new ApiError(409,'This bill group has already been registered with different files.');return await result(existing.data,200);}
  let registered=false;
  try{
    let totalBytes=0;
    for(const path of paths){
      const {data:blob,error}=await db.storage.from('bills').download(path);if(error||!blob)throw new ApiError(400,'One or more uploaded bill files could not be found. Retry the upload.');
      totalBytes+=blob.size;if(totalBytes>50*1024*1024)throw new ApiError(413,'A bill group must be at most 50 MB.');
      // Blob metadata is untrusted. validateFile checks actual bytes and PDF structure.
      await validateFile(new File([blob],'bill',{type:blob.type}));
    }
    const {data:job,error}=await db.from('bill_extraction_jobs').insert({id:groupId,user_id:user.id,property_id:propertyId,name:'Uploaded bill',data:{groupId,paths,status:'uploaded',confirmed:false}}).select().single();
    if(error){
      if(error.code==='23505'){
        // A concurrent retry may have committed the same group. Never delete its files.
        registered=true;
        const retry=await db.from('bill_extraction_jobs').select('*').eq('property_id',propertyId).eq('user_id',user.id).contains('data',{groupId}).single();
        if(retry.error||JSON.stringify(retry.data?.data.paths)!==JSON.stringify(paths))throw new ApiError(409,'This group is already registered.');
        return await result(retry.data,200);
      }
      throw error;
    }
    registered=true;return await result(job,201);
  }catch(error){if(!registered)await db.storage.from('bills').remove(paths);throw error;}
}catch(e){return apiError(e);}}
