-- Proposed additive migration for WattWise saltnmsixbyjlgzkznrd only.
-- Auth remains the source of truth. Never use profiles.email for identity checks
-- or password recovery; those operations must continue to use Supabase Auth.
alter table public.profiles add column email text;

create function private.canonical_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() is distinct from new.id then
    raise exception 'Profile ownership mismatch' using errcode='42501';
  end if;
  select u.email into new.email from auth.users u where u.id=new.id;
  return new;
end;
$$;
revoke all on function private.canonical_profile_email() from public,anon,authenticated;
create trigger profiles_canonical_email before insert or update on public.profiles
for each row execute function private.canonical_profile_email();

-- Existing names, IDs and accounts are preserved. No email values are logged.
update public.profiles p set email=u.email
from auth.users u where u.id=p.id and p.email is distinct from u.email;

create function private.sync_auth_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email=new.email where id=new.id;
  return new;
end;
$$;
revoke all on function private.sync_auth_profile_email() from public,anon,authenticated;
create trigger on_auth_user_email_changed after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function private.sync_auth_profile_email();

-- Existing SELECT/UPDATE grants and owner RLS policy stay in force. Anonymous
-- users cannot read profiles, owners see only their own row, and direct email
-- edits are replaced with the canonical registered email by the private trigger.
comment on column public.profiles.email is 'Read-only mirror of auth.users.email, synchronized by private triggers. Auth is the identity and recovery source of truth.';
