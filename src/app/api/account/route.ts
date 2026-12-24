import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { apiError, requireUser, ApiError } from '@/lib/server/supabase';
import { removePrivateFolder } from '@/lib/server/storage';
export async function GET(){try{const {db,user}=await requireUser();const {data,error}=await db.from('profiles').select('*').eq('id',user.id).single();if(error)throw error;return Response.json({profile:data,email:user.email});}catch(e){return apiError(e);}}
export async function PATCH(req:Request){try{const {db,user}=await requireUser();const input=z.object({display_name:z.string().trim().max(100)}).parse(await req.json());const {data,error}=await db.from('profiles').update(input).eq('id',user.id).select().single();if(error)throw error;return Response.json(data);}catch(e){return apiError(e);}}
export async function DELETE(req:Request){try{const {db,user}=await requireUser();z.object({confirmation:z.literal('DELETE')}).parse(await req.json());
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY,url=process.env.NEXT_PUBLIC_SUPABASE_URL;if(!secret||!url)throw new ApiError(503,'Account deletion requires the server SUPABASE_SERVICE_ROLE_KEY. Contact the deployment administrator.');
  // Enumerate only this authenticated user's private prefix, including orphaned uploads.
  await removePrivateFolder(db,user.id);
  const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});const {error}=await admin.auth.admin.deleteUser(user.id);if(error)throw error;await db.auth.signOut();return Response.json({deleted:true});
}catch(e){return apiError(e);}}
