import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({exchange:vi.fn(),client:vi.fn()}));
vi.mock('../src/lib/server/supabase',()=>({serverSupabase:mock.client}));
import { GET } from '../src/app/auth/callback/route';
beforeEach(()=>{vi.resetAllMocks();mock.client.mockResolvedValue({auth:{exchangeCodeForSession:mock.exchange}});mock.exchange.mockResolvedValue({error:null});});
describe('email callback safety',()=>{
 it('exchanges the PKCE code and redirects only to a local destination',async()=>{const result=await GET(new Request('https://wattwise.example/auth/callback?code=test-code&next=/onboarding'));expect(mock.exchange).toHaveBeenCalledWith('test-code');expect(result.status).toBe(303);expect(result.headers.get('location')).toBe('/onboarding');});
 it.each(['//attacker.example','https://attacker.example','/\\attacker.example','/\u0000bad'])('rejects redirect target %s',async next=>{const url=new URL('https://wattwise.example/auth/callback');url.searchParams.set('code','test-code');url.searchParams.set('next',next);expect((await GET(new Request(url))).headers.get('location')).toBe('/dashboard');});
 it('handles missing codes and provider failures without leaking codes or crashing',async()=>{expect((await GET(new Request('https://wattwise.example/auth/callback'))).headers.get('location')).toBe('/login?error=auth_callback');mock.client.mockRejectedValue(new Error('private provider detail'));const result=await GET(new Request('https://wattwise.example/auth/callback?code=private-code'));expect(result.headers.get('location')).toBe('/login?error=auth_callback');expect(await result.text()).not.toContain('private');});
 it('never redirects the browser to the internal wildcard bind address',async()=>{
  const result=await GET(new Request('http://0.0.0.0:3000/auth/callback?code=test-code&next=/onboarding',{headers:{host:'localhost:3000'}}));
  expect(result.headers.get('location')).toBe('/onboarding');
  expect(new URL(result.headers.get('location')!,'http://localhost:3000').href).toBe('http://localhost:3000/onboarding');
  expect((await GET(new Request('http://0.0.0.0:3000/auth/callback'))).headers.get('location')).toBe('/login?error=auth_callback');
 });
});
