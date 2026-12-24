'use client';
import { useEffect,useState,useRef } from 'react';
import Link from 'next/link';
import { Button } from './ui/button';
import { authClient,configured } from '@/lib/client-store';
import { completePasswordReset,verifyRecoverySession } from '@/lib/auth-flow';

export function PasswordReset(){
 const [state,setState]=useState<'loading'|'confirm-link'|'ready'|'complete'|'invalid'>('loading');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[tokenHash,setTokenHash]=useState(''),[signOutWarning,setSignOutWarning]=useState(false);
 const initialLink=useRef<{hash:string;code:string;invalid:boolean}|null>(null),verification=useRef<ReturnType<typeof verifyRecoverySession>|null>(null);
 useEffect(()=>{
  let active=true;sessionStorage.removeItem('wattwise-mode');
  if(!initialLink.current){
   const url=new URL(location.href),fragment=new URLSearchParams(url.hash.slice(1));
   const hash=fragment.get('token_hash')||'',code=url.searchParams.get('code')||'';
   const providerError=url.searchParams.has('error')||url.searchParams.has('error_code')||fragment.has('error');
   initialLink.current={hash,code,invalid:providerError||Boolean(hash&&code)||Boolean(hash&&fragment.get('type')!=='recovery')};
   // Fragments never reach the app server. Strip all single-use credentials from
   // browser history; retain only the in-memory verification input.
   if(url.search||url.hash)history.replaceState(null,'','/reset-password');
  }
  const {hash,code,invalid}=initialLink.current;
  if(!configured()){setError('Supabase is not configured. Contact the application administrator.');setState('invalid');return;}
  if(invalid){setError('This recovery link is invalid or expired. Request a new email link.');setState('invalid');return;}
  if(hash){setTokenHash(hash);setState('confirm-link');return;}
  verification.current??=verifyRecoverySession(authClient(),code?{code}:{});
  void verification.current.then(user=>{if(active){setEmail(user.email);setState('ready');}}).catch(e=>{if(active){setError(e instanceof Error?e.message:'Recovery verification failed.');setState('invalid');}});
  return()=>{active=false;};
 },[]);
 const verify=async()=>{setBusy(true);setError('');try{const user=await verifyRecoverySession(authClient(),{tokenHash});setTokenHash('');setEmail(user.email);setState('ready');}catch(e){setError(e instanceof Error?e.message:'Recovery verification failed.');setState('invalid');}finally{setBusy(false);}};
 const save=async()=>{setBusy(true);setError('');try{const result=await completePasswordReset(authClient(),password,confirmation);setPassword('');setConfirmation('');setSignOutWarning(!result.signedOut);setState('complete');}catch(e){setError(e instanceof Error?e.message:'Password update failed.');}finally{setBusy(false);}};
 return <main className="auth panel"><Link className="brand" href="/">WattWise AI 2.0</Link><h1>Choose a new password</h1>{state==='loading'&&<p role="status">Verifying your recovery session…</p>}{state==='confirm-link'&&<><p>Continue to verify your single-use recovery link. Your password will only change after you enter and confirm a new one.</p><Button disabled={busy} onClick={()=>void verify()}>{busy?'Verifying…':'Verify recovery link'}</Button></>}{state==='ready'&&<form onSubmit={e=>{e.preventDefault();void save();}}><label>Registered email<input aria-label="Registered email" type="email" readOnly value={email}/></label><label>New password<input aria-label="New password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Confirm new password<input aria-label="Confirm new password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><Button style={{marginTop:18}} disabled={busy} type="submit">{busy?'Updating…':'Update password'}</Button></form>}{state==='complete'&&<div role="status"><p>Your password has been updated. Sign in with your new password.</p>{signOutWarning&&<p className="error">The password changed, but signing out could not be completed. Sign out of any other open sessions.</p>}<Link className="button primary" href="/login">Return to login</Link></div>}{error&&<p className="error" role="alert">{error}</p>}{state==='invalid'&&<><p className="privacy">For a standard recovery email, use the same browser that requested it. If you opened it on another device, request a fresh link on that device.</p><Link className="button primary" href="/login?recover=1">Request another recovery email</Link></>}<p className="privacy">Password recovery is handled by Supabase Auth. No password is stored in your WattWise profile.</p></main>;
}
