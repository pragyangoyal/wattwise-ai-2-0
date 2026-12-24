import { NextResponse } from 'next/server';
import { serverSupabase } from '@/lib/server/supabase';
export async function GET(request:Request){
 const url=new URL(request.url);
 try{
  const code=url.searchParams.get('code');const requested=url.searchParams.get('next')||'/dashboard';
  const next=requested.startsWith('/')&&!requested.startsWith('//')&&!requested.includes('\\')&&!/[\u0000-\u001f]/.test(requested)?requested:'/dashboard';
  // Next may reconstruct request.url using the bind address (0.0.0.0).
  // A relative Location preserves the browser's actual host and Auth cookies.
  if(code){const db=await serverSupabase();const {error}=await db.auth.exchangeCodeForSession(code);if(!error)return new NextResponse(null,{status:303,headers:{Location:next}});}
 }catch{/* Expired links, missing configuration and provider outages use the same safe error path. */}
 return new NextResponse(null,{status:303,headers:{Location:'/login?error=auth_callback'}});
}
