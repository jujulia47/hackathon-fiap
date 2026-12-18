-- Families, profiles (guardians and children) and child details.
-- Users only read their own family. Writes, besides a guardian editing their own profile,
-- go through security definer functions in later migrations.

-- Types ---------------------------------------------------------------------

create type public.profile_kind as enum ('guardian', 'child');
create type public.child_mode as enum ('child', 'teen');

-- Tables --------------------------------------------------------------------

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind public.profile_kind not null,
  -- Required for every kind: a child signs in with a technical user.
  user_id uuid not null unique references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_color text not null,
  created_at timestamptz not null default now()
);

create index profiles_family_id_idx on public.profiles (family_id);

create table public.child_details (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  birth_month date not null,
  mode public.child_mode not null,
  pin_hash text,
  pin_version int not null default 0,
  auto_release_confirmation boolean not null default false,
  failed_attempts int not null default 0,
  locked_until timestamptz
);

-- child_details only belongs to child profiles ------------------------------
-- A check constraint cannot read another table, so two triggers keep the rule:
-- one on child_details, and one that stops a profile with details from changing kind.

create function public.ensure_child_details_profile_is_child()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles
    where id = new.profile_id
      and kind = 'child'
  ) then
    raise exception 'child_details.profile_id must reference a profile with kind = child'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger child_details_profile_is_child
before insert or update of profile_id on public.child_details
for each row execute function public.ensure_child_details_profile_is_child();

create function public.ensure_profile_kind_matches_details()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind <> 'child' and exists (
    select 1
    from public.child_details
    where profile_id = new.id
  ) then
    raise exception 'a profile with child_details must keep kind = child'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_kind_matches_details
before update of kind on public.profiles
for each row execute function public.ensure_profile_kind_matches_details();

-- Current user helpers ------------------------------------------------------
-- security definer so RLS policies can call them without recursing into profiles' own policies.

create function public.current_profile()
returns public.profiles
language sql
stable
security definer
set search_path = ''
as $$
  select p.*
  from public.profiles as p
  where p.user_id = auth.uid();
$$;

create function public.current_family_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.family_id
  from public.profiles as p
  where p.user_id = auth.uid();
$$;

revoke execute on function public.current_profile() from public, anon;
revoke execute on function public.current_family_id() from public, anon;
grant execute on function public.current_profile() to authenticated;
grant execute on function public.current_family_id() to authenticated;

-- Privileges ----------------------------------------------------------------
-- Supabase grants everything on new public tables to anon and authenticated.
-- Start from nothing and grant only what the policies below allow.

revoke all on public.families, public.profiles, public.child_details from anon, authenticated;

grant select on public.families to authenticated;
grant select on public.profiles to authenticated;
-- Only these columns: family, kind and user stay fixed.
grant update (display_name, avatar_color) on public.profiles to authenticated;
-- Every column except pin_hash: the hash never leaves the database.
grant select (
  profile_id,
  birth_month,
  mode,
  pin_version,
  auto_release_confirmation,
  failed_attempts,
  locked_until
) on public.child_details to authenticated;

-- Row level security ----------------------------------------------------------
-- No insert or delete policy on any table, and no update policy on families or child_details.

alter table public.families enable row level security;
alter table public.profiles enable row level security;
alter table public.child_details enable row level security;

create policy "families: members read their own family"
on public.families
for select
to authenticated
using (id = (select public.current_family_id()));

create policy "profiles: members read profiles of their family"
on public.profiles
for select
to authenticated
using (family_id = (select public.current_family_id()));

create policy "profiles: users update their own profile"
on public.profiles
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "child_details: members read details of their family"
on public.child_details
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles as p
    where p.id = child_details.profile_id
      and p.family_id = (select public.current_family_id())
  )
);
