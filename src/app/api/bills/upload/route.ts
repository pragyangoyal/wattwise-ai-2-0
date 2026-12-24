import { z } from 'zod';
import { apiError, authorizeProperty, requireUser, ApiError, quota } from '@/lib/server/supabase';
import { validateFile } from '@/lib/server/uploads';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(req:Request){try{
  await requireUser();
  if(Number(req.headers.get('content-length')||0)>50*1024*1024)throw new ApiError(413,'A bill group must be at most 50 MB. Upload separate bills individually.');
  const form=await req.formData();const propertyId=z.string().uuid().parse(form.get('propertyId'));const {db,user}=await authorizeProperty(propertyId);await quota(db,'upload');
  const files=form.getAll('files');if(files.length<1||files.length>10||!files.every(f=>f instanceof File))throw new ApiError(400,'Select 1–10 bill files.');
  if((files as File[]).reduce((total,file)=>total+file.size,0)>50*1024*1024)throw new ApiError(413,'A bill group must be at most 50 MB.');
  const groupId=crypto.randomUUID();const validated=await Promise.all((files as File[]).map(validateFile));const paths:string[]=[];let createdJobId:string|undefined;
  try{for(let i=0;i<validated.length;i++){const f=validated[i];const ext=f.mime==='application/pdf'?'pdf':f.mime==='image/jpeg'?'jpg':f.mime.split('/')[1];const path=`${user.id}/${propertyId}/${groupId}/${i}.${ext}`;const {error}=await db.storage.from('bills').upload(path,f.bytes,{contentType:f.mime,upsert:false});if(error)throw error;paths.push(path);}
  const {data,error}=await db.from('bill_extraction_jobs').insert({user_id:user.id,property_id:propertyId,name:'Uploaded bill',data:{groupId,paths,status:'uploaded',confirmed:false}}).select().single();if(error)throw error;
  createdJobId=data.id;
  const {data:urls,error:urlError}=await db.storage.from('bills').createSignedUrls(paths,300);if(urlError)throw urlError;
  return Response.json({job:data,files:urls},{status:201});
  }catch(error){if(paths.length)await db.storage.from('bills').remove(paths);if(createdJobId)await db.from('bill_extraction_jobs').delete().eq('id',createdJobId).eq('user_id',user.id).eq('property_id',propertyId);throw error;}
}catch(e){return apiError(e);}}
