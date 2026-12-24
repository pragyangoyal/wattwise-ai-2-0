import { beforeEach,describe,expect,it,vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { performPasswordAuth } from '../src/lib/auth-flow';
const signup=vi.fn(),login=vi.fn(),recover=vi.fn();
const client={auth:{signUp:signup,signInWithPassword:login,resetPasswordForEmail:recover}} as unknown as Pick<SupabaseClient,'auth'>;
const input={email:' household@example.com ',password:'test-fixture-password',displayName:'Home owner',origin:'https://wattwise.example'};
beforeEach(()=>vi.resetAllMocks());
describe('Supabase auth outcome handling (provider mocked; not live email verification)',()=>{
 it('redirects immediately to onboarding when signup returns a real provider session',async()=>{signup.mockResolvedValue({data:{session:{access_token:'test-only'}},error:null});expect(await performPasswordAuth(client,{...input,mode:'signup'})).toEqual({destination:'/onboarding'});expect(signup.mock.calls[0][0].email).toBe('household@example.com');expect(new URL(signup.mock.calls[0][0].options.emailRedirectTo).searchParams.get('next')).toBe('/onboarding');});
 it('requests email confirmation without claiming an authenticated session',async()=>{signup.mockResolvedValue({data:{session:null},error:null});const result=await performPasswordAuth(client,{...input,mode:'signup'});expect(result.destination).toBeUndefined();expect(result.message).toContain('confirm your account');});
 it('requires a session before navigating to the protected dashboard',async()=>{login.mockResolvedValueOnce({data:{session:null},error:null});await expect(performPasswordAuth(client,{...input,mode:'login'})).rejects.toThrow('session');login.mockResolvedValue({data:{session:{access_token:'test-only'}},error:null});expect(await performPasswordAuth(client,{...input,mode:'login'})).toEqual({destination:'/dashboard'});});
 it('uses the dedicated password recovery page without revealing account existence',async()=>{recover.mockResolvedValue({error:null});const result=await performPasswordAuth(client,{...input,mode:'recover'});expect(result.message).toContain('If an account exists');const url=new URL(recover.mock.calls[0][1].redirectTo);expect(url.pathname).toBe('/reset-password');expect(url.searchParams.has('next')).toBe(false);});
 it('preserves provider errors instead of reporting success',async()=>{signup.mockResolvedValue({data:{session:null},error:new Error('Provider unavailable')});await expect(performPasswordAuth(client,{...input,mode:'signup'})).rejects.toThrow('Provider unavailable');});
});
