import { it,expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
it('backfills existing registered emails without changing names or identifiers',async()=>{
 const db=new PGlite();try{
  await db.exec("create role anon;create role authenticated;create schema auth;create schema private;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table public.profiles(id uuid primary key references auth.users(id),display_name text,created_at timestamptz default now(),updated_at timestamptz default now());insert into auth.users values('10000000-0000-4000-8000-000000000001','registered@example.com');insert into public.profiles(id,display_name) values('10000000-0000-4000-8000-000000000001','Existing name');");
  await db.exec(await readFile('supabase/migrations/20261025171719_sync_registered_profile_email.sql','utf8'));
  const rows=(await db.query<{id:string;display_name:string;email:string}>('select id,display_name,email from public.profiles')).rows;
  expect(rows).toEqual([{id:'10000000-0000-4000-8000-000000000001',display_name:'Existing name',email:'registered@example.com'}]);
 }finally{await db.close();}
},30000);
