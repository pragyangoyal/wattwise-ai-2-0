import { PDFDocument } from 'pdf-lib';
import { ApiError } from './supabase';
export const MAX_FILE_BYTES=10*1024*1024;
export function validateOwnedPaths(paths:string[],userId:string,propertyId:string,groupId:string){
  const prefix=`${userId}/${propertyId}/${groupId}/`;
  if(paths.length<1||paths.length>10||new Set(paths).size!==paths.length||paths.some(path=>!path.startsWith(prefix)||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$/.test(path.slice(prefix.length))))throw new ApiError(400,'Bill files must be unique files inside your selected property and upload group.');
}
export function detectMime(bytes:Uint8Array):string|null {
  if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
  if(bytes[0]===0x89&&String.fromCharCode(...bytes.slice(1,4))==='PNG')return 'image/png';
  if(String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
  if(String.fromCharCode(...bytes.slice(0,5))==='%PDF-')return 'application/pdf';
  return null;
}
export async function validateFile(file:File){
  if(file.size===0||file.size>MAX_FILE_BYTES)throw new ApiError(400,'Each bill file must be between 1 byte and 10 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());const mime=detectMime(bytes);
  if(!mime||file.type!==mime)throw new ApiError(400,'File signature and MIME type must match JPG, PNG, WEBP or PDF.');
  if(mime==='application/pdf'){try{const pdf=await PDFDocument.load(bytes);if(pdf.getPageCount()>10)throw new Error();}catch{throw new ApiError(400,'PDF must be readable, unencrypted and at most 10 pages.');}}
  return {bytes,mime};
}
