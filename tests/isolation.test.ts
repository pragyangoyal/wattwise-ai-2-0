import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';

const enabled = process.env.WATTWISE_INTEGRATION === '1';
describe.skipIf(!enabled)('live Supabase CRUD and owner isolation', () => {
  let admin: SupabaseClient;
  let alice: SupabaseClient;
  let bob: SupabaseClient;
  const users: string[] = [];
  const uploadedPaths:string[]=[];
  let propertyId: string;

  beforeAll(async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anon || !service) throw new Error('Live integration tests require Supabase URL, anon key, and service-role key.');
    admin = createClient(url, service, { auth: { persistSession: false } });
    const clients: SupabaseClient[] = [];
    for (let index = 0; index < 2; index++) {
      const email = `wattwise-test-${crypto.randomUUID()}@example.com`;
      const password = `Test-${crypto.randomUUID()}!`;
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) throw error || new Error('Test user creation failed');
      users.push(data.user.id);
      const client = createClient(url, anon, { auth: { persistSession: false } });
      const signed = await client.auth.signInWithPassword({ email, password });
      if (signed.error) throw signed.error;
      clients.push(client);
    }
    [alice, bob] = clients;
    const { data, error } = await alice.from('properties').insert({ user_id: users[0], name: 'Isolated test property' }).select().single();
    if (error) throw error;
    propertyId = data.id;
  }, 60_000);

  afterAll(async () => {
    if(!admin)return;
    if(uploadedPaths.length){const {error}=await admin.storage.from('bills').remove(uploadedPaths);if(error)throw new Error('Disposable bill cleanup failed.');}
    const failed:string[]=[];
    for(const id of users){const {error}=await admin.auth.admin.deleteUser(id);if(error){failed.push(id);continue;}const result=await admin.auth.admin.getUserById(id);if(result.data.user)failed.push(id);}
    if(failed.length)throw new Error('Disposable user cleanup failed for IDs: '+failed.join(', '));
  });

  it('prevents another user reading, updating or deleting a property', async () => {
    const own = await alice.from('properties').select().eq('id', propertyId);
    expect(own.error).toBeNull();
    expect(own.data).toHaveLength(1);
    const updated = await alice.from('properties').update({ name: 'Updated isolated property' }).eq('id', propertyId).select().single();
    expect(updated.error).toBeNull();
    expect(updated.data.name).toBe('Updated isolated property');
    expect((await bob.from('properties').select().eq('id', propertyId)).data).toEqual([]);
    expect((await bob.from('properties').update({ name: 'Unauthorized' }).eq('id', propertyId).select()).data).toEqual([]);
    expect((await bob.from('properties').delete().eq('id', propertyId).select()).data).toEqual([]);
  });

  it('requires signup confirmation and accepts a genuine single-use confirmation token without claiming email delivery',async()=>{
    const email=`wattwise-confirm-${crypto.randomUUID()}@example.com`,password=`Ww-${crypto.randomUUID()}!`;
    const link=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{display_name:'Disposable confirmation test'}}});
    if(link.data.user?.id)users.push(link.data.user.id);
    expect(link.error).toBeNull();expect(link.data.user?.email_confirmed_at).toBeFalsy();
    const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
    expect(Boolean((await client.auth.signInWithPassword({email,password})).error)).toBe(true);
    const verified=await client.auth.verifyOtp({type:'signup',token_hash:link.data.properties!.hashed_token});expect(verified.error).toBeNull();expect(verified.data.user?.email_confirmed_at).toBeTruthy();
    const profile=await client.from('profiles').select('email,display_name').single();expect(profile.error).toBeNull();expect(profile.data?.email).toBe(email);expect(profile.data?.display_name).toBe('Disposable confirmation test');
    expect(Boolean((await client.auth.verifyOtp({type:'signup',token_hash:link.data.properties!.hashed_token})).error)).toBe(true);
    await client.auth.signOut();expect((await client.auth.getUser()).data.user).toBeNull();expect((await client.auth.signInWithPassword({email,password})).error).toBeNull();await client.auth.signOut();
  },30000);

  for (const table of ['property_appliances', 'bills', 'simulations']) {
    it(`persists ${table} CRUD and denies cross-owner access`, async () => {
      const fixture = table === 'bills' ? { confirmed: true, billedKwh: 100, totalAmount: 800, startDate: '2026-10-01', endDate: '2026-10-31', value: 1 } : table === 'property_appliances' ? { name:'Fan',category:'Cooling',method:'continuous',watts:65,value:1 } : { value: 1 };
      const inserted = await alice.from(table).insert({ user_id: users[0], property_id: propertyId, name: 'QA record', data: fixture }).select().single();
      expect(inserted.error).toBeNull();
      const id = inserted.data.id;
      const updated = await alice.from(table).update({ data: { ...fixture, value: 2 } }).eq('id', id).select().single();
      expect(updated.error).toBeNull();
      expect(updated.data.data.value).toBe(2);
      expect((await bob.from(table).select().eq('id', id)).data).toEqual([]);
      expect((await bob.from(table).update({ data: { value: 99 } }).eq('id', id).select()).data).toEqual([]);
      const forged = await bob.from(table).insert({ user_id: users[1], property_id: propertyId, data: fixture });
      expect(forged.error).not.toBeNull();
      expect((await alice.from(table).delete().eq('id', id)).error).toBeNull();
      expect((await alice.from(table).select().eq('id', id)).data).toEqual([]);
    });
  }

  it('keeps uploaded bills private and rejects another owner reading or signing them',async()=>{
    const path=`${users[0]}/${propertyId}/${crypto.randomUUID()}/0.png`;
    const bytes=await readFile('public/demo/wattwise-sample-electricity-bill.png');
    const uploaded=await alice.storage.from('bills').upload(path,bytes,{contentType:'image/png',upsert:false});
    if(!uploaded.error)uploadedPaths.push(path);
    expect(uploaded.error).toBeNull();
    const own=await alice.storage.from('bills').download(path);expect(own.error).toBeNull();expect(own.data?.size).toBe(bytes.length);
    expect(Boolean((await alice.storage.from('bills').createSignedUrl(path,60)).data?.signedUrl)).toBe(true);
    expect(Boolean((await bob.storage.from('bills').download(path)).error)).toBe(true);
    expect(Boolean((await bob.storage.from('bills').createSignedUrl(path,60)).error)).toBe(true);
  });

  it('lets the owner delete their property', async () => {
    const deleted = await alice.from('properties').delete().eq('id', propertyId).select();
    expect(deleted.error).toBeNull();
    expect(deleted.data).toHaveLength(1);
    expect((await alice.from('properties').select().eq('id', propertyId)).data).toEqual([]);
  });
});
