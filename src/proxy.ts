import { createServerClient } from '@supabase/ssr';
import { NextResponse,type NextRequest } from 'next/server';
// Refresh Auth cookies on navigation so long-lived browser sessions remain valid.
// Personal data authorization is enforced independently inside every API handler.
export async function proxy(request:NextRequest){
  let response=NextResponse.next({request});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return response;
  const db=createServerClient(url,key,{cookies:{getAll:()=>request.cookies.getAll(),setAll:(cookies)=>{cookies.forEach(cookie=>request.cookies.set(cookie.name,cookie.value));response=NextResponse.next({request});cookies.forEach(cookie=>response.cookies.set(cookie.name,cookie.value,cookie.options));}}});
  await db.auth.getUser();return response;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']};
