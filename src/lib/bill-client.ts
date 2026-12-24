'use client';
import { api,authClient } from './client-store';
type UploadResult={job:{id:string};files:{path:string;signedUrl:string}[]};
/** Large files go straight to private Storage, avoiding Vercel's function body limit.
 * Registration subsequently validates actual bytes on the server before OCR. */
export async function uploadBillGroup(propertyId:string,files:File[],signal?:AbortSignal):Promise<UploadResult>{
 if(files.reduce((sum,f)=>sum+f.size,0)<=3*1024*1024){
  const form=new FormData();form.append('propertyId',propertyId);files.forEach(f=>form.append('files',f));
  const response=await fetch('/api/bills/upload',{method:'POST',body:form,signal});const result=await response.json();if(!response.ok)throw new Error(result.error||'Upload failed');return result;
 }
 const db=authClient();const {data:{user},error}=await db.auth.getUser();if(error||!user)throw new Error('Please sign in again before uploading.');
 const groupId=crypto.randomUUID(),paths:string[]=[];let registrationStarted=false;
 try{
  for(let i=0;i<files.length;i++){
   signal?.throwIfAborted();const file=files[i];const ext=file.type==='application/pdf'?'pdf':file.type==='image/jpeg'?'jpg':file.type.split('/')[1];
   const path=`${user.id}/${propertyId}/${groupId}/${i}.${ext}`;
   const {error}=await db.storage.from('bills').upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;paths.push(path);
  }
  signal?.throwIfAborted();registrationStarted=true;return await api<UploadResult>('/api/bills/register','POST',{propertyId,paths,groupId});
 }catch(error){if(paths.length&&!registrationStarted)await db.storage.from('bills').remove(paths);throw error;}
}
