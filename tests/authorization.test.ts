import { describe,it,expect,vi,beforeEach,afterEach } from 'vitest';
const mocks=vi.hoisted(()=>({getUser:vi.fn(),single:vi.fn(),eq:vi.fn(),select:vi.fn(),from:vi.fn()}));
vi.mock('next/headers',()=>({cookies:async()=>({getAll:()=>[],set:()=>{}})}));
vi.mock('@supabase/ssr',()=>({createServerClient:()=>({auth:{getUser:mocks.getUser},from:mocks.from})}));
import { authorizeProperty } from '../src/lib/server/supabase';
describe('server property context authorization',()=>{
  beforeEach(()=>{
    vi.clearAllMocks();vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://configured.example');vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY','public-key');
    mocks.from.mockReturnValue({select:mocks.select});mocks.select.mockReturnValue({eq:mocks.eq});mocks.eq.mockReturnValue({eq:mocks.eq,single:mocks.single});
  });
  afterEach(()=>vi.unstubAllEnvs());
  it('requires verified authentication before reading data',async()=>{mocks.getUser.mockResolvedValue({data:{user:null},error:null});await expect(authorizeProperty('property')).rejects.toMatchObject({status:401});expect(mocks.from).not.toHaveBeenCalled();});
  it('scopes the context to both requested property and authenticated owner',async()=>{mocks.getUser.mockResolvedValue({data:{user:{id:'owner'}},error:null});mocks.single.mockResolvedValue({data:{id:'property'},error:null});await authorizeProperty('property');expect(mocks.eq).toHaveBeenCalledWith('id','property');expect(mocks.eq).toHaveBeenCalledWith('user_id','owner');});
  it('does not disclose a nonexistent or another user property',async()=>{mocks.getUser.mockResolvedValue({data:{user:{id:'owner'}},error:null});mocks.single.mockResolvedValue({data:null,error:{code:'PGRST116'}});await expect(authorizeProperty('foreign')).rejects.toMatchObject({status:404});});
});
