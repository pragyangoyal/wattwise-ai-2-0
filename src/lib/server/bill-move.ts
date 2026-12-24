import { z } from 'zod';
import { ApiError } from './supabase';
export const billMoveSchema=z.object({sourcePropertyId:z.string().uuid(),targetPropertyId:z.string().uuid(),billId:z.string().uuid()}).refine(value=>value.sourcePropertyId!==value.targetPropertyId,{message:'Choose a different target property.'});
export function movedBillPaths(paths:string[],userId:string,sourcePropertyId:string,targetPropertyId:string){
  const prefix=`${userId}/${sourcePropertyId}/`;
  if(paths.length<1||paths.length>10||new Set(paths).size!==paths.length||paths.some(path=>!path.startsWith(prefix)||!/^[-a-zA-Z0-9]+\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$/.test(path.slice(prefix.length))))throw new ApiError(400,'Bill paths do not belong to the source property.');
  return paths.map(path=>`${userId}/${targetPropertyId}/${path.slice(prefix.length)}`);
}
