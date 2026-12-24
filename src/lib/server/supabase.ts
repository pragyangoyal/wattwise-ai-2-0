import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { ZodError } from 'zod';

export async function serverSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  const jar = await cookies();
  return createServerClient(url, key, { cookies: {
    getAll: () => jar.getAll(),
    setAll: (items) => { for (const item of items) { try { jar.set(item.name, item.value, item.options); } catch { /* Server components cannot set cookies. Route handlers can. */ } } },
  } });
}

export async function requireUser() {
  const db = await serverSupabase();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) throw new ApiError(401, 'Please sign in.');
  return { db, user };
}
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export function apiError(error: unknown) {
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) return Response.json({error: 'Check '+error.issues.map(issue=>`${issue.path.join('.')||'input'}: ${issue.message}`).slice(0,3).join('; ')},{status:400});
  if(typeof error==='object'&&error!==null&&'code' in error&&error.code==='23505')return Response.json({error:'A matching record already exists. Edit the existing record instead.'},{status:409});
  if (error instanceof Error && error.message.startsWith('Supabase is not configured')) return Response.json({ error: error.message }, { status: 503 });
  // Do not log raw provider messages, request bodies or personal bill data.
  const code=typeof error==='object'&&error!==null&&'code' in error&&typeof error.code==='string'&&/^[A-Z0-9_]{1,30}$/.test(error.code)?error.code:'UNEXPECTED';
  console.error('WattWise request failed', {code});
  return Response.json({ error: 'The service could not complete this request. Please try again.' }, { status: 500 });
}
export async function authorizeProperty(propertyId: string) {
  const { db, user } = await requireUser();
  const { data, error } = await db.from('properties').select('*').eq('id', propertyId).eq('user_id', user.id).single();
  if (error || !data) throw new ApiError(404, 'Property not found.');
  return { db, user, property: data };
}
export async function quota(db: Awaited<ReturnType<typeof serverSupabase>>, action: string) {
  const { data, error } = await db.rpc('consume_api_quota', { p_action: action });
  if (error || !data) throw new ApiError(429, 'Hourly request limit reached. Try again later.');
}
