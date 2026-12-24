import type { serverSupabase } from './supabase';
export async function removePrivateFolder(db:Awaited<ReturnType<typeof serverSupabase>>,prefix:string):Promise<void>{
  let offset=0;const all:{name:string;id:string|null}[]=[];
  while(true){const {data,error}=await db.storage.from('bills').list(prefix,{limit:100,offset});if(error)throw error;all.push(...(data||[]));if(!data||data.length<100)break;offset+=100;}
  const files=[];
  for(const object of all){const path=`${prefix}/${object.name}`;if(object.id)files.push(path);else await removePrivateFolder(db,path);}
  if(files.length){const {error}=await db.storage.from('bills').remove(files);if(error)throw error;}
}
