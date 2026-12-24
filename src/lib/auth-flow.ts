import type { SupabaseClient } from '@supabase/supabase-js';
export type PasswordAuthInput={mode:'login'|'signup'|'recover';email:string;password:string;displayName?:string;origin:string};
export type PasswordAuthOutcome={destination?:'/onboarding'|'/dashboard';message?:string};
/** Shared by signup, login and recovery, including confirmation-disabled projects. */
export async function performPasswordAuth(client:Pick<SupabaseClient,'auth'>,input:PasswordAuthInput):Promise<PasswordAuthOutcome>{
 const email=input.email.trim();
 const callback=new URL('/auth/callback',input.origin);
 if(input.mode==='recover'){
  const recovery=new URL('/reset-password',input.origin);
  const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:recovery.toString()});if(error)throw error;
  return {message:'If an account exists for this email, check your inbox for the password recovery link.'};
 }
 if(input.mode==='signup'){
  callback.searchParams.set('next','/onboarding');
  const {data,error}=await client.auth.signUp({email,password:input.password,options:{data:{display_name:input.displayName?.trim()||''},emailRedirectTo:callback.toString()}});if(error)throw error;
  return data.session?{destination:'/onboarding'}:{message:'Check your email to confirm your account, then sign in.'};
 }
 const {data,error}=await client.auth.signInWithPassword({email,password:input.password});if(error)throw error;
 if(!data.session)throw new Error('Sign-in did not create a session. Please verify your email and try again.');
 return {destination:'/dashboard'};
}

/** Password recovery always verifies with Auth, never with a profile-email query. */
export async function verifyRecoverySession(client:Pick<SupabaseClient,'auth'>,link:{code?:string;tokenHash?:string}){
 if(link.code&&link.tokenHash)throw new Error('Invalid recovery link. Request a new link.');
 if(link.code){const {error}=await client.auth.exchangeCodeForSession(link.code);if(error)throw new Error('This recovery link could not be verified. Open it in the browser where you requested it, or request a new link on this device.');}
 if(link.tokenHash){const {error}=await client.auth.verifyOtp({type:'recovery',token_hash:link.tokenHash});if(error)throw new Error('This recovery link is invalid, expired or already used. Request a new link.');}
 const {data:{user},error}=await client.auth.getUser();
 if(error||!user)throw new Error('Open a valid recovery email link or sign in before changing your password.');
 return {email:user.email||'',id:user.id};
}
export async function completePasswordReset(client:Pick<SupabaseClient,'auth'>,password:string,confirmation:string){
 if(password.length<8||password.length>128)throw new Error('Use a password between 8 and 128 characters.');
 if(password!==confirmation)throw new Error('The passwords do not match.');
 const {error}=await client.auth.updateUser({password});if(error)throw new Error('The password could not be updated. Check the password requirements or request a fresh recovery link.');
 const signedOut=await client.auth.signOut({scope:'global'});
 return {signedOut:!signedOut.error};
}
