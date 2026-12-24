-- WattWise production schema. Run once through Supabase migrations.
create extension if not exists pgcrypto;
create table public.profiles (id uuid primary key references auth.users on delete cascade, display_name text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.properties (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, name text not null check(length(name) between 1 and 100), kind text not null default 'Home', occupancy integer not null default 1 check(occupancy between 1 and 10000), currency text not null default 'INR' check(length(currency)=3), data jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,user_id));
create table public.appliance_catalogue (id text primary key, name text not null, category text not null, watts numeric not null check(watts>=0), method text not null check(method in ('continuous','cycle','annual')), data jsonb not null default '{}', illustrative boolean not null default true);
-- All property data carries the owner. Composite FK prevents cross-owner association.
do $$ declare tbl text; begin
foreach tbl in array array['property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','energy_estimates','simulations','recommendations','forecasts','replacement_comparisons','ai_conversations'] loop
execute format('create table public.%I (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, property_id uuid not null, name text, data jsonb not null default ''{}'', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), foreign key(property_id,user_id) references public.properties(id,user_id) on delete cascade, unique(id,user_id))',tbl);
execute format('create index %I on public.%I(property_id,created_at desc)',tbl||'_property_idx',tbl);
end loop; end $$;
create table public.tariff_slabs (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, tariff_profile_id uuid not null, upper_kwh numeric check(upper_kwh>0), rate numeric not null check(rate>=0), position integer not null check(position>=0), foreign key(tariff_profile_id,user_id) references public.tariff_profiles(id,user_id) on delete cascade, unique(tariff_profile_id,position));
create table public.energy_estimate_items (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, estimate_id uuid not null, appliance_id uuid, kwh numeric not null check(kwh>=0), data jsonb not null default '{}', foreign key(estimate_id,user_id) references public.energy_estimates(id,user_id) on delete cascade, foreign key(appliance_id,user_id) references public.property_appliances(id,user_id) on delete cascade);
create table public.simulation_changes (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, simulation_id uuid not null, appliance_id uuid, data jsonb not null, foreign key(simulation_id,user_id) references public.simulations(id,user_id) on delete cascade, foreign key(appliance_id,user_id) references public.property_appliances(id,user_id) on delete cascade);
create table public.audit_events (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, action text not null, entity_id uuid, created_at timestamptz not null default now());
create unique index bill_duplicate_period on public.bills(property_id,(data->>'startDate'),(data->>'endDate'),(data->>'billedKwh')) where data->>'confirmed'='true';
create unique index bill_upload_group_unique on public.bill_extraction_jobs(property_id,(data->>'groupId')) where data ? 'groupId';
alter table public.bills add constraint reviewed_bill_fields check(
  data @> '{"confirmed":true}'::jsonb
  and data ?& array['billedKwh','totalAmount','startDate','endDate']
  and jsonb_typeof(data->'billedKwh')='number' and (data->>'billedKwh')::numeric>=0
  and jsonb_typeof(data->'totalAmount')='number' and (data->>'totalAmount')::numeric>=0
  and data->>'startDate' ~ '^\d{4}-\d{2}-\d{2}$' and data->>'endDate' ~ '^\d{4}-\d{2}-\d{2}$'
  and (data->>'startDate')::date <= (data->>'endDate')::date
);
create table public.api_rate_limits (user_id uuid not null references auth.users on delete cascade, action text not null, window_start timestamptz not null, count integer not null default 1, primary key(user_id,action,window_start));
create function public.touch_updated_at() returns trigger language plpgsql set search_path=public as $$ begin new.updated_at=now(); return new; end $$;
do $$ declare tbl text; begin foreach tbl in array array['profiles','properties','property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','energy_estimates','simulations','recommendations','forecasts','replacement_comparisons','ai_conversations'] loop
execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',tbl);
end loop; end $$;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'display_name','')); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
do $$ declare tbl text; begin foreach tbl in array array['profiles','properties','property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','tariff_slabs','energy_estimates','energy_estimate_items','simulations','simulation_changes','recommendations','forecasts','replacement_comparisons','ai_conversations','audit_events'] loop
execute format('alter table public.%I enable row level security',tbl);
if tbl='profiles' then execute 'create policy owner on public.profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid())'; else execute format('create policy owner on public.%I for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid())',tbl); end if;
end loop; end $$;
alter table public.appliance_catalogue enable row level security;
create policy catalogue_read on public.appliance_catalogue for select to anon,authenticated using(true);
alter table public.api_rate_limits enable row level security;
-- Only this bounded function can mutate limits; clients cannot delete/reset counters.
create function public.consume_api_quota(p_action text) returns boolean language plpgsql security definer set search_path=public as $$ declare n integer; begin
if auth.uid() is null or p_action not in ('ocr','assistant','upload') then return false; end if;
insert into public.api_rate_limits(user_id,action,window_start) values(auth.uid(),p_action,date_trunc('hour',now())) on conflict(user_id,action,window_start) do update set count=api_rate_limits.count+1 returning count into n;
return n <= case when p_action='upload' then 40 else 20 end; end $$;
revoke all on function public.consume_api_quota(text) from public;
grant execute on function public.consume_api_quota(text) to authenticated;
-- One database transaction persists the versioned snapshot and every item.
create function public.save_energy_estimate(p_property_id uuid,p_estimate jsonb,p_items jsonb) returns uuid language plpgsql security invoker set search_path=public as $$ declare estimate_id uuid; item jsonb; begin
if auth.uid() is null or not exists(select 1 from public.properties where id=p_property_id and user_id=auth.uid()) then raise exception 'Property not found'; end if;
insert into public.energy_estimates(user_id,property_id,name,data) values(auth.uid(),p_property_id,'Energy estimate',p_estimate) returning id into estimate_id;
for item in select value from jsonb_array_elements(p_items) loop
insert into public.energy_estimate_items(user_id,estimate_id,appliance_id,kwh,data) values(auth.uid(),estimate_id,(item->>'id')::uuid,(item->>'kwh')::numeric,item);
end loop;
return estimate_id; end $$;
revoke all on function public.save_energy_estimate(uuid,jsonb,jsonb) from public;
grant execute on function public.save_energy_estimate(uuid,jsonb,jsonb) to authenticated;
-- Storage moves are compensated by the API if this database transaction fails.
create function public.move_reviewed_bill(p_bill_id uuid,p_source_property uuid,p_target_property uuid,p_job_id uuid,p_old_paths jsonb,p_new_paths jsonb) returns void language plpgsql security invoker set search_path=public as $$ declare current_bill public.bills; current_job public.bill_extraction_jobs; expected_paths jsonb; begin
if auth.uid() is null or p_source_property=p_target_property or (select count(*) from public.properties where id in(p_source_property,p_target_property) and user_id=auth.uid())<>2 then raise exception 'Properties not found'; end if;
select * into current_bill from public.bills where id=p_bill_id and property_id=p_source_property and user_id=auth.uid() for update;
if not found then raise exception 'Bill not found'; end if;
if (current_bill.data->>'jobId')::uuid is distinct from p_job_id then raise exception 'Bill upload changed'; end if;
if p_job_id is not null then
if (select count(*) from public.bills where user_id=auth.uid() and data->>'jobId'=p_job_id::text)<>1 then raise exception 'Shared bill upload cannot be moved'; end if;
select * into current_job from public.bill_extraction_jobs where id=p_job_id and property_id=p_source_property and user_id=auth.uid() for update;
if not found or current_job.data->'paths' is distinct from p_old_paths then raise exception 'Upload changed'; end if;
if exists(select 1 from jsonb_array_elements_text(p_old_paths) value where value not like auth.uid()::text||'/'||p_source_property::text||'/%') then raise exception 'Invalid source paths'; end if;
select jsonb_agg(auth.uid()::text||'/'||p_target_property::text||'/'||substring(value from length(auth.uid()::text||'/'||p_source_property::text||'/')+1)) into expected_paths from jsonb_array_elements_text(p_old_paths) value;
if expected_paths is distinct from p_new_paths then raise exception 'Invalid destination paths'; end if;
update public.bill_extraction_jobs set property_id=p_target_property,data=jsonb_set(data,'{paths}',p_new_paths) where id=p_job_id and user_id=auth.uid();
end if;
update public.bills set property_id=p_target_property where id=p_bill_id and user_id=auth.uid();
end $$;
revoke all on function public.move_reviewed_bill(uuid,uuid,uuid,uuid,jsonb,jsonb) from public;
grant execute on function public.move_reviewed_bill(uuid,uuid,uuid,uuid,jsonb,jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('bills','bills',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict(id) do nothing;
create policy bill_owner_read on storage.objects for select to authenticated using(bucket_id='bills' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy bill_owner_insert on storage.objects for insert to authenticated with check(bucket_id='bills' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy bill_owner_move on storage.objects for update to authenticated using(bucket_id='bills' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='bills' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy bill_owner_delete on storage.objects for delete to authenticated using(bucket_id='bills' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Approved Phase 1 hardening. This initial migration has not previously been deployed.
create schema if not exists private;
revoke all on schema private from public,anon;
grant usage on schema private to authenticated;
alter function public.handle_new_user() set schema private;
alter function public.consume_api_quota(text) set schema private;
alter function private.handle_new_user() set search_path=pg_catalog;
alter function private.consume_api_quota(text) set search_path=public,pg_catalog;
revoke all on function private.handle_new_user() from public,anon,authenticated;
revoke all on function private.consume_api_quota(text) from public,anon,authenticated;
grant execute on function private.consume_api_quota(text) to authenticated;
create function public.consume_api_quota(p_action text) returns boolean
language sql security invoker set search_path=pg_catalog as $$ select private.consume_api_quota(p_action) $$;

-- Validate dates without accepting SQL NULL or normalized invalid calendar dates.
create function private.valid_period(d jsonb) returns boolean language plpgsql immutable
set search_path=pg_catalog as $$ declare s date; e date; begin
if jsonb_typeof(d->'startDate') is distinct from 'string' or jsonb_typeof(d->'endDate') is distinct from 'string'
or not coalesce(d->>'startDate' ~ '^\d{4}-\d{2}-\d{2}$',false) or not coalesce(d->>'endDate' ~ '^\d{4}-\d{2}-\d{2}$',false) then return false; end if;
s:=(d->>'startDate')::date; e:=(d->>'endDate')::date;
return s::text=d->>'startDate' and e::text=d->>'endDate' and e-s between 0 and 3659;
exception when others then return false; end $$;
create function private.valid_number(v jsonb,minimum numeric,maximum numeric default 1.7976931348623157e308)
returns boolean language plpgsql immutable set search_path=pg_catalog as $$ begin
return coalesce(jsonb_typeof(v)='number' and (v#>>'{}')::numeric between minimum and maximum,false);
exception when others then return false; end $$;
create function private.valid_appliance(d jsonb) returns boolean language plpgsql immutable
set search_path=pg_catalog as $$ declare k text; v jsonb; begin
if jsonb_typeof(d) is distinct from 'object' or jsonb_typeof(d->'name') is distinct from 'string' or length(d->>'name') not between 1 and 200
or jsonb_typeof(d->'category') is distinct from 'string' or not coalesce(d->>'method' in ('continuous','cycle','annual'),false) then return false; end if;
foreach k in array array['watts','hoursPerDay','daysPerWeek','quantity','kwhPerCycle','cyclesPerWeek','annualKwh','dutyCycle','standbyWatts','uncertaintyPct'] loop
if d ? k and not private.valid_number(d->k,0,case k when 'hoursPerDay' then 24 when 'daysPerWeek' then 7 when 'quantity' then 1000 when 'dutyCycle' then 1 when 'uncertaintyPct' then 100 else 1.7976931348623157e308 end) then return false; end if;
end loop;
if d ? 'quantity' and (d->>'quantity')::numeric<>trunc((d->>'quantity')::numeric) then return false; end if;
if d ? 'seasonalMonths' then
if jsonb_typeof(d->'seasonalMonths')<>'array' then return false; end if;
for v in select value from jsonb_array_elements(d->'seasonalMonths') loop
if not private.valid_number(v,1,12) or (v#>>'{}')::numeric<>trunc((v#>>'{}')::numeric) then return false; end if;
end loop; end if;
return true; exception when others then return false; end $$;
create function private.valid_bill_job(d jsonb,owner_id uuid,property uuid) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$ declare path text; begin
if jsonb_typeof(d) is distinct from 'object' or not coalesce(d->>'status' in ('uploaded','processing','needs_review','failed'),false)
or jsonb_typeof(d->'groupId') is distinct from 'string' or not coalesce(d->>'groupId' ~ '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$',false)
or jsonb_typeof(d->'paths') is distinct from 'array' then return false; end if;
if jsonb_array_length(d->'paths') not between 1 and 10 or
(select count(distinct value) from jsonb_array_elements(d->'paths'))<>jsonb_array_length(d->'paths') then return false; end if;
for path in select jsonb_array_elements_text(d->'paths') loop
if not coalesce(path ~ ('^'||owner_id::text||'/'||property::text||'/'||(d->>'groupId')||'/[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$'),false) then return false; end if;
end loop;
return true; exception when others then return false; end $$;

alter table public.profiles add constraint profile_name_length check(length(display_name)<=100);
alter table public.properties add constraint property_data_object check(jsonb_typeof(data)='object');
alter table public.properties add constraint property_currency check(currency ~ '^[A-Z]{3}$');
create index properties_owner_created_idx on public.properties(user_id,created_at);
do $$ declare tbl text; begin
foreach tbl in array array['property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','energy_estimates','simulations','recommendations','forecasts','replacement_comparisons','ai_conversations'] loop
execute format('alter table public.%I add constraint data_object check(jsonb_typeof(data)=''object''), add constraint resource_name_length check(length(name)<=200), add unique(id,user_id,property_id)',tbl);
execute format('create index %I on public.%I(user_id,property_id,created_at desc)',tbl||'_owner_property_idx',tbl);
end loop; end $$;
alter table public.property_appliances add constraint appliance_fields check(private.valid_appliance(data));
alter table public.bill_extraction_jobs add constraint extraction_job_fields check(private.valid_bill_job(data,user_id,property_id));
alter table public.bills drop constraint reviewed_bill_fields;
alter table public.bills add constraint reviewed_bill_fields check(coalesce(
data @> '{"confirmed":true}'::jsonb and private.valid_number(data->'billedKwh',0)
and private.valid_number(data->'totalAmount',0) and private.valid_period(data),false));
drop index public.bill_duplicate_period;
create unique index bill_duplicate_period on public.bills(property_id,(data->>'startDate'),(data->>'endDate'),((data->>'billedKwh')::numeric));
alter table public.bills add column extraction_job_id uuid generated always as ((data->>'jobId')::uuid) stored;
alter table public.bills add constraint bill_extraction_job_fk foreign key(extraction_job_id,user_id,property_id)
references public.bill_extraction_jobs(id,user_id,property_id) deferrable initially deferred;
create index bills_extraction_job_idx on public.bills(extraction_job_id,user_id,property_id);
alter table public.energy_estimate_items drop constraint energy_estimate_items_estimate_id_user_id_fkey;
alter table public.energy_estimate_items drop constraint energy_estimate_items_appliance_id_user_id_fkey;
alter table public.energy_estimate_items add column property_id uuid not null;
alter table public.energy_estimate_items add constraint estimate_item_parent_fk foreign key(estimate_id,user_id,property_id) references public.energy_estimates(id,user_id,property_id) on delete cascade;
alter table public.energy_estimate_items add constraint estimate_item_appliance_fk foreign key(appliance_id,user_id,property_id) references public.property_appliances(id,user_id,property_id) on delete set null (appliance_id);
alter table public.energy_estimate_items add constraint estimate_item_once unique(estimate_id,appliance_id);
alter table public.energy_estimate_items add constraint item_data_object check(jsonb_typeof(data)='object');
alter table public.energy_estimate_items add constraint item_kwh_finite check(kwh between 0 and 1.7976931348623157e308);
alter table public.simulation_changes drop constraint simulation_changes_simulation_id_user_id_fkey;
alter table public.simulation_changes drop constraint simulation_changes_appliance_id_user_id_fkey;
alter table public.simulation_changes add column property_id uuid not null;
alter table public.simulation_changes add constraint simulation_change_parent_fk foreign key(simulation_id,user_id,property_id) references public.simulations(id,user_id,property_id) on delete cascade;
alter table public.simulation_changes add constraint simulation_change_appliance_fk foreign key(appliance_id,user_id,property_id) references public.property_appliances(id,user_id,property_id) on delete set null (appliance_id);
alter table public.simulation_changes add constraint simulation_change_data_object check(jsonb_typeof(data)='object');
create index estimate_items_parent_idx on public.energy_estimate_items(estimate_id,user_id,property_id);
create index estimate_items_owner_idx on public.energy_estimate_items(user_id,property_id);
create index estimate_items_appliance_idx on public.energy_estimate_items(appliance_id,user_id,property_id);
create index simulation_changes_parent_idx on public.simulation_changes(simulation_id,user_id,property_id);
create index simulation_changes_owner_idx on public.simulation_changes(user_id,property_id);
create index simulation_changes_appliance_idx on public.simulation_changes(appliance_id,user_id,property_id);
create index tariff_slabs_owner_idx on public.tariff_slabs(user_id,tariff_profile_id);
create index audit_events_owner_idx on public.audit_events(user_id,created_at desc);
alter table public.api_rate_limits add constraint quota_count_positive check(count>0), add constraint quota_actions check(action in ('ocr','assistant','upload'));
alter table public.api_rate_limits add constraint quota_hour check(window_start=date_trunc('hour',window_start));

-- Schema-qualified private trigger, bounded metadata, no authorization from metadata.
create or replace function private.handle_new_user() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$ begin
insert into public.profiles(id,display_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'display_name',''),100)); return new; end $$;
create or replace function private.consume_api_quota(p_action text) returns boolean language plpgsql security definer
set search_path=pg_catalog as $$ declare n integer; begin
if auth.uid() is null or p_action is null or p_action not in ('ocr','assistant','upload') then return false; end if;
insert into public.api_rate_limits(user_id,action,window_start) values(auth.uid(),p_action,date_trunc('hour',now())) on conflict(user_id,action,window_start) do update set count=public.api_rate_limits.count+1 returning count into n;
return n <= case when p_action='upload' then 40 else 20 end; end $$;
create or replace function public.save_energy_estimate(p_property_id uuid,p_estimate jsonb,p_items jsonb) returns uuid
language plpgsql security invoker set search_path=pg_catalog as $$ declare v_estimate_id uuid; item jsonb; begin
if auth.uid() is null or not exists(select 1 from public.properties where id=p_property_id and user_id=auth.uid()) then raise exception 'Property not found'; end if;
if jsonb_typeof(p_estimate) is distinct from 'object' or not private.valid_number(p_estimate->'kwh',0)
or jsonb_typeof(p_estimate->'version') is distinct from 'string' or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid estimate snapshot'; end if;
insert into public.energy_estimates(user_id,property_id,name,data) values(auth.uid(),p_property_id,'Energy estimate',p_estimate) returning id into v_estimate_id;
for item in select value from jsonb_array_elements(p_items) loop
if jsonb_typeof(item) is distinct from 'object' or not private.valid_number(item->'kwh',0) or item->>'id' is null then raise exception 'Invalid estimate item'; end if;
insert into public.energy_estimate_items(user_id,property_id,estimate_id,appliance_id,kwh,data) values(auth.uid(),p_property_id,v_estimate_id,(item->>'id')::uuid,(item->>'kwh')::numeric,item);
end loop;
if (select coalesce(sum(kwh),0) from public.energy_estimate_items where energy_estimate_items.estimate_id=v_estimate_id)<>(p_estimate->>'kwh')::numeric then raise exception 'Estimate total does not match items'; end if;
return v_estimate_id; end $$;

-- Delete dependent metadata in one transaction, after the handler removes source files.
create function public.delete_reviewed_bill(p_property_id uuid,p_bill_id uuid) returns void
language plpgsql security invoker set search_path=pg_catalog as $$ declare job uuid; begin
select extraction_job_id into job from public.bills where id=p_bill_id and property_id=p_property_id and user_id=auth.uid() for update;
if not found then raise exception 'Bill not found'; end if;
if job is not null then perform 1 from public.bill_extraction_jobs where id=job and property_id=p_property_id and user_id=auth.uid() for update; end if;
delete from public.bills where id=p_bill_id and property_id=p_property_id and user_id=auth.uid();
if job is not null and not exists(select 1 from public.bills where extraction_job_id=job and user_id=auth.uid()) then
delete from public.bill_extraction_jobs where id=job and property_id=p_property_id and user_id=auth.uid(); end if;
end $$;

-- Explicit ACLs override platform defaults, including dangerous non-CRUD privileges.
do $$ declare tbl text; begin
foreach tbl in array array['profiles','properties','appliance_catalogue','property_appliances','usage_profiles','usage_presets','bills','bill_extraction_jobs','tariff_profiles','tariff_slabs','energy_estimates','energy_estimate_items','simulations','simulation_changes','recommendations','forecasts','replacement_comparisons','ai_conversations','audit_events','api_rate_limits'] loop
execute format('revoke all on public.%I from public,anon,authenticated,service_role',tbl);
execute format('grant select,insert,update,delete on public.%I to service_role',tbl);
if tbl='appliance_catalogue' then execute format('grant select on public.%I to anon,authenticated',tbl);
elsif tbl='profiles' then execute format('grant select,update on public.%I to authenticated',tbl);
elsif tbl<>'api_rate_limits' then execute format('grant select,insert,update,delete on public.%I to authenticated',tbl); end if;
if tbl not in ('api_rate_limits','appliance_catalogue') then
execute format('drop policy owner on public.%I',tbl);
if tbl='profiles' then execute 'create policy owner on public.profiles for all to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()))';
else execute format('create policy owner on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',tbl); end if;
end if;
end loop; end $$;
revoke all on all functions in schema private from public,anon,authenticated;
grant execute on function private.consume_api_quota(text),private.valid_number(jsonb,numeric,numeric),private.valid_appliance(jsonb),private.valid_period(jsonb),private.valid_bill_job(jsonb,uuid,uuid) to authenticated;
revoke all on function public.consume_api_quota(text),public.save_energy_estimate(uuid,jsonb,jsonb),public.move_reviewed_bill(uuid,uuid,uuid,uuid,jsonb,jsonb),public.delete_reviewed_bill(uuid,uuid),public.touch_updated_at() from public,anon,authenticated;
grant execute on function public.consume_api_quota(text),public.save_energy_estimate(uuid,jsonb,jsonb),public.move_reviewed_bill(uuid,uuid,uuid,uuid,jsonb,jsonb),public.delete_reviewed_bill(uuid,uuid) to authenticated;
do $$ begin if to_regprocedure('public.rls_auto_enable()') is not null then
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
end if; end $$;

create function private.valid_bill_path(path text) returns boolean language sql stable security invoker set search_path=pg_catalog as $$
select coalesce(path ~ ('^'||(select auth.uid())::text||'/[0-9a-fA-F-]{36}/[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}/[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}$')
and exists(select 1 from public.properties where id::text=split_part(path,'/',2) and user_id=(select auth.uid())),false) $$;
revoke all on function private.valid_bill_path(text) from public,anon;
grant execute on function private.valid_bill_path(text) to authenticated;
drop policy bill_owner_insert on storage.objects;
drop policy bill_owner_move on storage.objects;
create policy bill_owner_insert on storage.objects for insert to authenticated with check(bucket_id='bills' and private.valid_bill_path(name));
create policy bill_owner_move on storage.objects for update to authenticated
using(bucket_id='bills' and private.valid_bill_path(name)) with check(bucket_id='bills' and private.valid_bill_path(name));
