import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

// Real PostgreSQL, including plpgsql, RLS, constraints and transactions. Only the
// platform-owned auth/storage schema and verified JWT subject are fixture inputs.
// This does NOT emulate the Supabase Auth/Storage HTTP services or cloud platform.
const alice='10000000-0000-4000-8000-000000000001',bob='20000000-0000-4000-8000-000000000002';
let db:PGlite,home:string,office:string,bobHome:string;
async function asUser<T>(id:string,fn:()=>Promise<T>):Promise<T>{
 await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
 try{return await fn();}finally{await db.exec("reset role; reset request.jwt.claim.sub");}
}
async function createProperty(id:string,name:string){return asUser(id,async()=>{const result=await db.query<{id:string}>('insert into public.properties(user_id,name) values($1,$2) returning id',[id,name]);return result.rows[0].id;});}
const bill={confirmed:true,billedKwh:100,totalAmount:800,startDate:'2026-10-01',endDate:'2026-10-31'};

beforeAll(async()=>{
 db=new PGlite({extensions:{pgcrypto}});
 await db.exec(`
 create role anon nologin;
 create role authenticated nologin;
 create role service_role nologin bypassrls;
 create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb not null default '{}');
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create schema storage;
 create table storage.buckets(id text primary key,name text not null,public boolean not null default false,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null references storage.buckets(id),name text not null,unique(bucket_id,name));
 alter table storage.objects enable row level security;
 create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
 grant usage on schema public,auth,storage to anon,authenticated;
 grant select on storage.buckets,storage.objects to anon,authenticated;
 grant insert,update,delete on storage.objects to authenticated;
 alter default privileges in schema public grant truncate,references,trigger on tables to anon;
 alter default privileges in schema public grant truncate,references,trigger on tables to authenticated;
 `);
 for(const migration of (await readdir('supabase/migrations')).filter(name=>name.endsWith('.sql')).sort())await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 await db.exec(await readFile('supabase/seed.sql','utf8'));
 await db.query("insert into auth.users(id,email,raw_user_meta_data) values($1,'alice@example.com',$3),($2,'bob@example.com',$3)",[alice,bob,{display_name:'SQL test account'}]);
 home=await createProperty(alice,'Home');office=await createProperty(alice,'Office');bobHome=await createProperty(bob,'Bob home');
},60000);
afterAll(async()=>{if(db)await db.close();});

describe('actual migration and seed on PostgreSQL',()=>{
 it('seeds 40 illustrative appliances and provisions private storage',async()=>{
  expect((await db.query<{count:number}>('select count(*)::int as count from appliance_catalogue')).rows[0].count).toBe(40);
  const bucket=(await db.query<{public:boolean;file_size_limit:number;allowed_mime_types:string[]}>('select public,file_size_limit,allowed_mime_types from storage.buckets where id=$1',['bills'])).rows[0];
  expect(bucket.public).toBe(false);expect(Number(bucket.file_size_limit)).toBe(10485760);expect(bucket.allowed_mime_types).toContain('application/pdf');
 });
 it('enables RLS on all personal tables and creates profiles through the Auth trigger',async()=>{
  const tables=(await db.query<{relname:string;relrowsecurity:boolean}>("select relname,relrowsecurity from pg_class join pg_namespace ns on ns.oid=relnamespace where ns.nspname='public' and relkind='r' and relname<>'appliance_catalogue'")).rows;
  expect(tables.map(t=>t.relname).sort()).toEqual(['profiles','properties','property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','tariff_slabs','energy_estimates','energy_estimate_items','simulations','simulation_changes','recommendations','forecasts','replacement_comparisons','ai_conversations','audit_events','api_rate_limits'].sort());expect(tables.every(t=>t.relrowsecurity)).toBe(true);
  await asUser(alice,async()=>{const rows=(await db.query('select id from profiles')).rows;expect(rows).toEqual([{id:alice}]);});
 });
 it('mirrors canonical Auth email and prevents profile spoofing or cross-user reads',async()=>{
  await asUser(alice,async()=>{expect((await db.query<{email:string}>('select email from profiles')).rows).toEqual([{email:'alice@example.com'}]);const changed=await db.query<{email:string}>("update profiles set email='forged@example.com' where id=$1 returning email",[alice]);expect(changed.rows[0].email).toBe('alice@example.com');expect((await db.query('select email from profiles where id=$1',[bob])).rows).toEqual([]);});
  await db.query('update auth.users set email=$1 where id=$2',['alice-confirmed@example.com',alice]);
  await asUser(alice,async()=>{expect((await db.query<{email:string}>('select email from profiles where id=$1',[alice])).rows[0].email).toBe('alice-confirmed@example.com');});
  await db.query('update auth.users set email=$1 where id=$2',['alice@example.com',alice]);
  expect((await db.query<{allowed:boolean}>("select has_function_privilege('authenticated','private.canonical_profile_email()','execute') as allowed")).rows[0].allowed).toBe(false);
 });
 it('allows anonymous catalogue reads and denies anonymous personal data',async()=>{
  await db.exec('set role anon');try{expect((await db.query('select id from appliance_catalogue')).rows).toHaveLength(40);await expect(db.query('select id from properties')).rejects.toThrow(/permission denied/i);}finally{await db.exec('reset role');}
 });
 it('scopes property reads, updates and deletes to the current owner',async()=>{
  await asUser(alice,async()=>{expect((await db.query('select id from properties where id=$1',[bobHome])).rows).toEqual([]);expect((await db.query('update properties set name=$1 where id=$2 returning id',['intrusion',bobHome])).rows).toEqual([]);expect((await db.query('delete from properties where id=$1 returning id',[bobHome])).rows).toEqual([]);});
  await expect(asUser(alice,()=>db.query('insert into properties(user_id,name) values($1,$2)',[bob,'forged']))).rejects.toThrow(/row-level security/i);
 });
 for(const table of ['property_appliances','bills','simulations']){
  it(`${table}: persists CRUD and prevents forged tenant/property associations`,async()=>{
   const payload=table==='bills'?bill:table==='property_appliances'?{name:'Fan',category:'Cooling',method:'continuous',watts:65}:{value:1};
   const id=await asUser(alice,async()=>{const result=await db.query<{id:string}>(`insert into ${table}(user_id,property_id,data) values($1,$2,$3) returning id`,[alice,home,payload]);return result.rows[0].id;});
   await asUser(bob,async()=>{expect((await db.query(`select id from ${table} where id=$1`,[id])).rows).toEqual([]);expect((await db.query(`update ${table} set name='intrusion' where id=$1 returning id`,[id])).rows).toEqual([]);expect((await db.query(`delete from ${table} where id=$1 returning id`,[id])).rows).toEqual([]);});
   // Give the forged bill different units so the ownership FK, rather than the
   // independent duplicate-bill unique index, is the constraint under test.
   await expect(asUser(bob,()=>db.query(`insert into ${table}(user_id,property_id,data) values($1,$2,$3)`,[bob,home,table==='bills'?{...bill,billedKwh:101}:payload]))).rejects.toThrow(/foreign key/i);
   await asUser(alice,async()=>{expect((await db.query(`update ${table} set name='Updated' where id=$1 returning name`,[id])).rows).toEqual([{name:'Updated'}]);expect((await db.query(`delete from ${table} where id=$1 returning id`,[id])).rows).toHaveLength(1);});
  });
 }
 it('rejects unreviewed, negative, invalid-period and duplicate bills in the database',async()=>{
  for(const data of [{...bill,confirmed:false},{...bill,billedKwh:-1},{...bill,endDate:'2025-01-01'},{...bill,startDate:'2026-02-30'}])await expect(asUser(alice,()=>db.query('insert into bills(user_id,property_id,data) values($1,$2,$3)',[alice,home,data]))).rejects.toThrow();
  const id=await asUser(alice,async()=>{const r=await db.query<{id:string}>('insert into bills(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,bill]);return r.rows[0].id;});
  await expect(asUser(alice,()=>db.query('insert into bills(user_id,property_id,data) values($1,$2,$3)',[alice,home,bill]))).rejects.toThrow(/duplicate/i);
  await asUser(alice,()=>db.query('delete from bills where id=$1',[id]));
 });
 it('atomically saves estimates and rolls back the entire snapshot for foreign appliance IDs',async()=>{
  const device=await asUser(alice,async()=>{const r=await db.query<{id:string}>('insert into property_appliances(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,{name:'Fan',category:'Cooling',method:'continuous',watts:65}]);return r.rows[0].id;});
  const foreign=await asUser(bob,async()=>{const r=await db.query<{id:string}>('insert into property_appliances(user_id,property_id,data) values($1,$2,$3) returning id',[bob,bobHome,{name:'Fan',category:'Cooling',method:'continuous',watts:65}]);return r.rows[0].id;});
  await asUser(alice,async()=>{
   await db.query('select save_energy_estimate($1,$2,$3)',[home,{version:'1.0.0',kwh:12},[{id:device,kwh:12}]]);
   expect((await db.query('select id from energy_estimates')).rows).toHaveLength(1);expect((await db.query('select kwh from energy_estimate_items')).rows).toHaveLength(1);
   await expect(db.query('select save_energy_estimate($1,$2,$3)',[home,{version:'bad',kwh:7},[{id:device,kwh:2},{id:foreign,kwh:5}]])).rejects.toThrow(/foreign key/i);
   expect((await db.query('select id from energy_estimates')).rows).toHaveLength(1);expect((await db.query('select id from energy_estimate_items')).rows).toHaveLength(1);
  });
  await expect(asUser(bob,()=>db.query('select save_energy_estimate($1,$2,$3)',[home,{},[]]))).rejects.toThrow(/Property not found/i);
 });
 it('moves reviewed bills transactionally only between the same user’s properties',async()=>{
  const id=await asUser(alice,async()=>{const r=await db.query<{id:string}>('insert into bills(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,bill]);return r.rows[0].id;});
  await expect(asUser(bob,()=>db.query('select move_reviewed_bill($1,$2,$3,$4,$5,$6)',[id,home,bobHome,null,[],[]]))).rejects.toThrow(/Properties not found/i);
  await asUser(alice,async()=>{await db.query('select move_reviewed_bill($1,$2,$3,$4,$5,$6)',[id,home,office,null,[],[]]);expect((await db.query('select property_id from bills where id=$1',[id])).rows).toEqual([{property_id:office}]);await db.query('delete from bills where id=$1',[id]);});
 });
 it('enforces private Storage ownership for insert/read/move/delete policies',async()=>{
  const path=`${alice}/${home}/${crypto.randomUUID()}/bill.png`;
  await asUser(alice,()=>db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['bills',path]));
  await asUser(bob,async()=>{expect((await db.query('select name from storage.objects')).rows).toEqual([]);expect((await db.query('update storage.objects set name=$1 where name=$2 returning id',[`${bob}/stolen.png`,path])).rows).toEqual([]);expect((await db.query('delete from storage.objects where name=$1 returning id',[path])).rows).toEqual([]);});
  await expect(asUser(bob,()=>db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['bills',`${alice}/forged.png`]))).rejects.toThrow(/row-level security/i);
  await asUser(alice,async()=>{expect((await db.query('select name from storage.objects')).rows).toEqual([{name:path}]);await db.query('delete from storage.objects where name=$1',[path]);});
 });
 it('moves upload metadata with its bill and rejects shared jobs and forged destination paths',async()=>{
  await asUser(alice,async()=>{
   const group=crypto.randomUUID(),oldPath=`${alice}/${home}/${group}/bill.pdf`,newPath=`${alice}/${office}/${group}/bill.pdf`;
   const job=(await db.query<{id:string}>('insert into bill_extraction_jobs(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,{groupId:group,paths:[oldPath],status:'uploaded'}])).rows[0].id;
   const data={...bill,startDate:'2026-11-01',endDate:'2026-11-30',jobId:job};
   const first=(await db.query<{id:string}>('insert into bills(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,data])).rows[0].id;
   const second=(await db.query<{id:string}>('insert into bills(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,{...data,billedKwh:101}])).rows[0].id;
   await expect(db.query('select move_reviewed_bill($1,$2,$3,$4,$5,$6)',[first,home,office,job,[oldPath],[newPath]])).rejects.toThrow(/Shared bill upload/i);
   await db.query('delete from bills where id=$1',[second]);
   await expect(db.query('select move_reviewed_bill($1,$2,$3,$4,$5,$6)',[first,home,office,job,[oldPath],[`${bob}/forged.pdf`]])).rejects.toThrow(/Invalid destination paths/i);
   expect((await db.query('select property_id from bills where id=$1',[first])).rows).toEqual([{property_id:home}]);
   await db.query('select move_reviewed_bill($1,$2,$3,$4,$5,$6)',[first,home,office,job,[oldPath],[newPath]]);
   expect((await db.query('select property_id,data from bill_extraction_jobs where id=$1',[job])).rows).toEqual([{property_id:office,data:{groupId:group,paths:[newPath],status:'uploaded'}}]);
   await db.query('delete from bills where id=$1',[first]);await db.query('delete from bill_extraction_jobs where id=$1',[job]);
  });
 });
 it('removes inherited TRUNCATE and catalogue mutation privileges',async()=>{
  await asUser(alice,async()=>{
   await expect(db.exec('truncate properties cascade')).rejects.toThrow(/permission denied/i);
   await expect(db.exec('update appliance_catalogue set watts=0')).rejects.toThrow(/permission denied/i);
   await expect(db.query('insert into profiles(id) values($1)',[alice])).rejects.toThrow(/permission denied/i);
  });
 });
 it('rejects NULL bill dates and nonexistent extraction references',async()=>{
  await asUser(alice,async()=>{
   for(const data of [{...bill,startDate:null,endDate:null},{...bill,totalAmount:null},{...bill,startDate:'2000-01-01'}])await expect(db.query('insert into bills(user_id,property_id,data) values($1,$2,$3)',[alice,home,data])).rejects.toThrow();
   await expect(db.query('insert into bills(user_id,property_id,data) values($1,$2,$3)',[alice,home,{...bill,jobId:crypto.randomUUID()}])).rejects.toThrow(/foreign key/i);
  });
 });
 it('rejects same-owner wrong-property items, duplicate items and inconsistent totals',async()=>{
  await asUser(alice,async()=>{
   const other=(await db.query<{id:string}>('insert into property_appliances(user_id,property_id,data) values($1,$2,$3) returning id',[alice,office,{name:'Fan',category:'Cooling',method:'continuous'}])).rows[0].id;
   await expect(db.query('select save_energy_estimate($1,$2,$3)',[home,{version:'1',kwh:1},[{id:other,kwh:1}]])).rejects.toThrow(/foreign key/i);
   await expect(db.query('select save_energy_estimate($1,$2,$3)',[office,{version:'1',kwh:2},[{id:other,kwh:1},{id:other,kwh:1}]])).rejects.toThrow(/duplicate/i);
   await expect(db.query('select save_energy_estimate($1,$2,$3)',[office,{version:'1',kwh:2},[{id:other,kwh:1}]])).rejects.toThrow(/total does not match/i);
   await db.query('delete from property_appliances where id=$1',[other]);
  });
 });
 it('preserves item snapshots when inventory is deleted',async()=>{
  await asUser(alice,async()=>{
   const device=(await db.query<{id:string}>('insert into property_appliances(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,{name:'Archived fan',category:'Cooling',method:'continuous'}])).rows[0].id;
   const saved=(await db.query<{id:string}>('select save_energy_estimate($1,$2,$3) as id',[home,{version:'1',kwh:4},[{id:device,name:'Archived fan',kwh:4}]])).rows[0].id;
   await db.query('delete from property_appliances where id=$1',[device]);
   const rows=(await db.query<{appliance_id:string|null;kwh:string;data:{name:string}}>('select appliance_id,kwh,data from energy_estimate_items where estimate_id=$1',[saved])).rows;
   expect(rows).toHaveLength(1);expect(rows[0].appliance_id).toBeNull();expect(Number(rows[0].kwh)).toBe(4);expect(rows[0].data.name).toBe('Archived fan');
  });
 });
 it('requires actual property ownership and valid groups in storage paths',async()=>{
  await asUser(alice,async()=>{
   for(const path of [`${alice}/${bobHome}/${crypto.randomUUID()}/x.pdf`,`${alice}/${home}/not-a-uuid/x.pdf`,`${alice}/${crypto.randomUUID()}/${crypto.randomUUID()}/x.pdf`])await expect(db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['bills',path])).rejects.toThrow(/row-level security/i);
  });
 });
 it('removes final bill/job atomically and preserves jobs still referenced',async()=>{
  await asUser(alice,async()=>{
   const group=crypto.randomUUID();const job=(await db.query<{id:string}>('insert into bill_extraction_jobs(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,{groupId:group,paths:[`${alice}/${home}/${group}/x.pdf`],status:'uploaded'}])).rows[0].id;
   const ids=[];for(const billedKwh of [301,302])ids.push((await db.query<{id:string}>('insert into bills(user_id,property_id,data) values($1,$2,$3) returning id',[alice,home,{...bill,billedKwh,jobId:job}])).rows[0].id);
   await expect(db.query('delete from bill_extraction_jobs where id=$1',[job])).rejects.toThrow(/foreign key/i);
   await db.query('select delete_reviewed_bill($1,$2)',[home,ids[0]]);expect((await db.query('select id from bill_extraction_jobs where id=$1',[job])).rows).toHaveLength(1);
   await db.query('select delete_reviewed_bill($1,$2)',[home,ids[1]]);expect((await db.query('select id from bill_extraction_jobs where id=$1',[job])).rows).toHaveLength(0);
  });
 });
 it('rejects anonymous RPC and private trigger execution',async()=>{
  await db.exec('set role anon');try{await expect(db.query("select consume_api_quota('upload')")).rejects.toThrow(/permission denied/i);await expect(db.query('select delete_reviewed_bill($1,$2)',[home,crypto.randomUUID()])).rejects.toThrow(/permission denied/i);}finally{await db.exec('reset role');}
  await asUser(alice,async()=>{await expect(db.exec('select private.handle_new_user()')).rejects.toThrow(/permission denied/i);expect((await db.query('select consume_api_quota(null) as allowed')).rows).toEqual([{allowed:false}]);});
 });
 it('enforces hourly expensive-API quotas without allowing clients to reset counters',async()=>{
  await asUser(alice,async()=>{for(let i=0;i<20;i++)expect((await db.query<{allowed:boolean}>("select consume_api_quota('assistant') as allowed")).rows[0].allowed).toBe(true);expect((await db.query<{allowed:boolean}>("select consume_api_quota('assistant') as allowed")).rows[0].allowed).toBe(false);await expect(db.query('delete from api_rate_limits returning user_id')).rejects.toThrow(/permission denied/i);expect((await db.query<{allowed:boolean}>("select consume_api_quota('assistant') as allowed")).rows[0].allowed).toBe(false);});
 });
});
