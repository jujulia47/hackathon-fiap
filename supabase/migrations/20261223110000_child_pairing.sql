-- Pairing of the child's phone (ADR-018, in place of the Edge Function of ADR-006). The phone signs
-- in as an anonymous Supabase Auth user and calls pair_device with the 6-digit code a guardian
-- generated for that child; the function links the anonymous user to the child's profile
-- (profiles.user_id). From then on the RLS treats the phone exactly as the child.
--
-- Same pattern as guardian_invites: security definer, search_path = '', require_guardian,
-- write_audit, create_alert, raise_rule_error (SQLSTATE RL001), and rule_error_result for the
-- wrong code, so the failed attempt stays written (ADR-015).
--
-- Minimization (ADR-012): a device keeps only the child, its anonymous user, the platform and the
-- dates. No model, name or identifier of the phone. Neither the code nor the Auth user id ever go
-- to the audit log; the API never returns code_hash nor auth_user_id.

-- Rule numbers ------------------------------------------------------------------------------

-- Same values and keys as DEFAULT_RULES_CONFIG in packages/core/src/rules-config.ts.
create or replace function public.rules_config()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'postponeLimitPerDay', jsonb_build_object('child', 1, 'teen', 2),
    'autoApprovalAfterHours', 24,
    'correctionWindowHours', 24,
    'remindersForRemindedMark', 2,
    'skillWeight', jsonb_build_object('primary', 1, 'secondary', 0.5),
    'skillWindowWeight', 5,
    'skillLevelUpShare', 0.8,
    'skillLevelDownShare', 0.6,
    'revisionNoteMaxLength', 280,
    'pausedReturnMinutes', 60,
    'inviteValidHours', 48,
    'inviteMaxActive', 5,
    'inviteMaxFailedAttempts', 5,
    'inviteAttemptWindowMinutes', 15,
    'displayNameMaxLength', 40,
    'familyNameMaxLength', 60,
    'childMinAge', 5,
    'childMaxAge', 18,
    'taskTitleMaxLength', 80,
    'taskStepsMax', 10,
    'taskStepMaxLength', 120,
    'crystalsMax', 1000,
    'taskSkillsMax', 3,
    'timerMinutesMax', 180,
    'pairingCodeMinutes', 10,
    'pairingMaxFailedPerUser', 5,
    'pairingAttemptWindowMinutes', 15,
    'deviceInactiveDays', 30
  );
$$;

-- Alert ---------------------------------------------------------------------------------------

-- Delivered now: alert_default_delivery sends every kind it does not list as digest.
alter type public.alert_kind add value 'device_paired';

-- Deleting an Auth user never deletes a profile -------------------------------------------------

-- Before: on delete cascade, so deleting the Auth user of a child's phone would delete the child's
-- profile and, through it, all of the child's history. Now the profile only loses its user: for a
-- child that is the same as an unpaired phone. A guardian keeps the check profiles_guardian_has_user,
-- so deleting a guardian's Auth user while the profile exists fails instead of erasing the profile.
alter table public.profiles drop constraint profiles_user_id_fkey;
alter table public.profiles
  add constraint profiles_user_id_fkey foreign key (user_id) references auth.users (id) on delete set null;

-- Types and tables ----------------------------------------------------------------------------

create type public.device_platform as enum ('android', 'ios', 'web');
create type public.device_revoked_reason as enum ('replaced', 'guardian', 'inactive');

-- One-time codes. One active code per child: create_pairing_code ends the previous one (expires_at
-- moves to the moment of the new code). Active: not used and expires_at still ahead.
create table public.pairing_codes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.profiles (id) on delete cascade,
  -- sha256 (hex) of the 6 digits. The code itself is never stored.
  code_hash text not null,
  -- A code lives minutes: it goes with the guardian who made it (and with the family).
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  constraint pairing_codes_expires_after_creation check (expires_at >= created_at),
  constraint pairing_codes_used_while_valid check (used_at is null or used_at <= expires_at)
);

create index pairing_codes_child_id_idx on public.pairing_codes (child_id, created_at);
create index pairing_codes_created_by_idx on public.pairing_codes (created_by);
create index pairing_codes_open_idx on public.pairing_codes (code_hash) where used_at is null;

-- The phone of a child. At most one active (not revoked) device per child and per Auth user.
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.profiles (id) on delete cascade,
  -- The phone's anonymous Auth user. Null only after that user is deleted, which the cleanup does
  -- only once the device is revoked (the check below keeps an active device with its user).
  auth_user_id uuid references auth.users (id) on delete set null,
  platform public.device_platform not null,
  paired_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_reason public.device_revoked_reason,
  constraint devices_revoked_together check ((revoked_at is null) = (revoked_reason is null)),
  constraint devices_active_has_user check (revoked_at is not null or auth_user_id is not null)
);

create unique index devices_one_active_per_child on public.devices (child_id) where revoked_at is null;
create unique index devices_one_active_per_user on public.devices (auth_user_id) where revoked_at is null;
create index devices_auth_user_id_idx on public.devices (auth_user_id);
create index devices_last_seen_idx on public.devices (last_seen_at) where revoked_at is null;

-- Every code tried in pair_device, by Auth user (the phone has no profile yet).
create table public.pairing_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now(),
  succeeded boolean not null
);

create index pairing_attempts_failures_idx on public.pairing_attempts (user_id, attempted_at) where not succeeded;
create index pairing_attempts_attempted_at_idx on public.pairing_attempts (attempted_at);

-- Consistency ---------------------------------------------------------------------------------

-- A code is for a child, created by a guardian of the child's family.
create function public.ensure_pairing_code_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  child_family uuid;
begin
  select p.family_id into child_family from public.profiles as p where p.id = new.child_id and p.kind = 'child';
  if child_family is null then
    raise exception 'pairing_codes.child_id must reference a child profile' using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.profiles as p
    where p.id = new.created_by and p.family_id = child_family and p.kind = 'guardian'
  ) then
    raise exception 'pairing_codes.created_by must reference a guardian of the child''s family'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger pairing_codes_consistency
before insert or update of child_id, created_by on public.pairing_codes
for each row execute function public.ensure_pairing_code_consistency();

-- A device is a child's.
create function public.ensure_device_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles as p where p.id = new.child_id and p.kind = 'child') then
    raise exception 'devices.child_id must reference a child profile' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger devices_consistency
before insert or update of child_id on public.devices
for each row execute function public.ensure_device_consistency();

-- Privileges and row level security -------------------------------------------------------------

revoke all on public.pairing_codes, public.devices, public.pairing_attempts from anon, authenticated;

-- Every column except code_hash.
grant select (id, child_id, created_by, created_at, expires_at, used_at) on public.pairing_codes to authenticated;
-- Every column except auth_user_id.
grant select (id, child_id, platform, paired_at, last_seen_at, revoked_at, revoked_reason)
  on public.devices to authenticated;

alter table public.pairing_codes enable row level security;
alter table public.devices enable row level security;
-- No policy and no grant: nobody reads or writes the attempts through the API.
alter table public.pairing_attempts enable row level security;

create policy "pairing_codes: guardians read the codes of the children of their family"
on public.pairing_codes
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and exists (
    select 1 from public.profiles as p
    where p.id = pairing_codes.child_id and p.family_id = (select public.current_family_id())
  )
);

create policy "devices: guardians read the devices of the children of their family"
on public.devices
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and exists (
    select 1 from public.profiles as p
    where p.id = devices.child_id and p.family_id = (select public.current_family_id())
  )
);

-- The phone reads its own device, and only while it is the child's: a replaced or revoked phone
-- (no longer the profile's user) reads nothing.
create policy "devices: a child reads their own device"
on public.devices
for select
to authenticated
using (
  auth_user_id = (select auth.uid())
  and child_id = (select (public.current_profile()).id)
);

-- Internal helpers ----------------------------------------------------------------------------

-- 6 random digits. Four random bytes make a number below 2^32; 4 294 000 000 is the largest
-- multiple of 1 000 000 below it, so numbers from there up are drawn again (1 in 4 400) and the
-- remainder by 1 000 000 makes every code equally likely.
create function public.random_pairing_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  bytes bytea;
  value bigint;
begin
  loop
    bytes := extensions.gen_random_bytes(4);
    value := (get_byte(bytes, 0)::bigint << 24) | (get_byte(bytes, 1)::bigint << 16)
      | (get_byte(bytes, 2)::bigint << 8) | get_byte(bytes, 3)::bigint;
    exit when value < 4294000000;
  end loop;
  return lpad((value % 1000000)::text, 6, '0');
end;
$$;

-- Without spaces and hyphens: "123 456" and "123-456" are "123456".
create function public.normalize_pairing_code(code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(coalesce(code, ''), '[\s-]', '', 'g');
$$;

create function public.pairing_code_hash(normalized_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(normalized_code, 'UTF8')), 'hex');
$$;

-- For the audit log: the code row without code_hash, the device without auth_user_id.
create function public.pairing_code_snapshot(code_row public.pairing_codes)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select to_jsonb(code_row) - 'code_hash';
$$;

create function public.device_snapshot(device public.devices)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select to_jsonb(device) - 'auth_user_id';
$$;

-- The pairing state the screens read: a device as the API shows it (no auth_user_id).
create function public.device_json(device public.devices)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when device.id is null then null else public.device_snapshot(device) end;
$$;

-- Functions -----------------------------------------------------------------------------------

-- A code to pair the phone of a child of the guardian's family, valid for pairingCodeMinutes. The
-- code is in this answer only: the database keeps its hash. The child's previous active code stops
-- working. A child of another family: not_found.
create function public.create_pairing_code(child_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  config jsonb := public.rules_config();
  child public.profiles;
  code text;
  code_row public.pairing_codes;
begin
  child := public.lock_child_for(create_pairing_code.child_id, actor);

  -- One generation at a time in the whole database, so a new code never matches another active
  -- code of any family: an active code names exactly one child.
  perform pg_advisory_xact_lock(hashtext('public.pairing_codes'));

  update public.pairing_codes as pc
  set expires_at = now()
  where pc.child_id = child.id and pc.used_at is null and pc.expires_at > now();

  loop
    code := public.random_pairing_code();
    exit when not exists (
      select 1 from public.pairing_codes as pc
      where pc.code_hash = public.pairing_code_hash(code) and pc.used_at is null and pc.expires_at > now()
    );
  end loop;

  insert into public.pairing_codes (child_id, code_hash, created_by, expires_at)
  values (
    child.id,
    public.pairing_code_hash(code),
    actor.profile_id,
    now() + make_interval(mins => (config ->> 'pairingCodeMinutes')::int)
  )
  returning * into code_row;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'create_pairing_code', 'pairing_code', code_row.id,
    null, public.pairing_code_snapshot(code_row)
  );
  return jsonb_build_object('code', code, 'expires_at', code_row.expires_at);
end;
$$;

-- Pairs the calling phone (an anonymous user) with the child of the code. Returns the new context,
-- same shape as get_my_context: the child, the family and the mode.
--
-- Order: not anonymous (a guardian, or any user with an e-mail): not_allowed_for_actor. Then the
-- attempt limit (pairingMaxFailedPerUser failures in pairingAttemptWindowMinutes: too_many_attempts
-- with retry_after), then a user that is already a child's (invalid_transition), the platform
-- (invalid_input), and only then the code. A wrong, expired or used code writes a failed attempt and
-- returns invalid_code through rule_error_result, so the attempt stays written.
create function public.pair_device(code text, platform public.device_platform)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  caller_id uuid := auth.uid();
  config jsonb := public.rules_config();
  window_minutes int := (config ->> 'pairingAttemptWindowMinutes')::int;
  retry_after timestamptz;
  normalized text;
  target_child uuid;
  child public.profiles;
  code_row public.pairing_codes;
  used_row public.pairing_codes;
  replaced public.devices;
  device public.devices;
begin
  if caller_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if not public.is_anonymous_user() then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;

  -- The caller's Auth user, locked until the end: the daily cleanup locks it too before deleting an
  -- anonymous user, so it never deletes a user this call is linking to a child.
  perform 1 from auth.users as u where u.id = caller_id for share;
  if not found then
    perform public.raise_rule_error('not_found');
  end if;

  -- The limit: with max failures inside the window, wait until the oldest of them leaves it.
  select a.attempted_at + make_interval(mins => window_minutes)
  into retry_after
  from public.pairing_attempts as a
  where a.user_id = caller_id and not a.succeeded and a.attempted_at > now() - make_interval(mins => window_minutes)
  order by a.attempted_at desc
  offset (config ->> 'pairingMaxFailedPerUser')::int - 1
  limit 1;
  if retry_after is not null then
    perform public.raise_rule_error(
      'too_many_attempts',
      jsonb_build_object('retry_after', to_char(retry_after at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
    );
  end if;

  if exists (select 1 from public.profiles as p where p.user_id = caller_id) then
    perform public.raise_rule_error('invalid_transition');
  end if;
  if pair_device.platform is null then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- The child of the active code, read without a lock; then the child, then the code, locked in the
  -- same order as create_pairing_code (profile, then codes), and the code checked again: a new code
  -- or another phone may have taken it in between.
  normalized := public.normalize_pairing_code(pair_device.code);
  if normalized ~ '^[0-9]{6}$' then
    select pc.child_id into target_child
    from public.pairing_codes as pc
    where pc.code_hash = public.pairing_code_hash(normalized) and pc.used_at is null and pc.expires_at > now();
  end if;
  if target_child is not null then
    select p.* into child from public.profiles as p where p.id = target_child for update;
    select pc.* into code_row
    from public.pairing_codes as pc
    where pc.code_hash = public.pairing_code_hash(normalized)
      and pc.child_id = target_child
      and pc.used_at is null
      and pc.expires_at > now()
    for update;
  end if;

  if code_row.id is null then
    insert into public.pairing_attempts (user_id, succeeded) values (caller_id, false);
    return public.rule_error_result('invalid_code');
  end if;

  update public.pairing_codes as pc
  set used_at = now()
  where pc.id = code_row.id
  returning pc.* into used_row;

  -- One phone per child: the previous one is revoked and, with the user_id below, reads nothing.
  update public.devices as d
  set revoked_at = now(), revoked_reason = 'replaced'
  where d.child_id = child.id and d.revoked_at is null
  returning d.* into replaced;

  begin
    insert into public.devices (child_id, auth_user_id, platform)
    values (child.id, caller_id, pair_device.platform)
    returning * into device;

    update public.profiles as p set user_id = caller_id where p.id = child.id;
  exception when unique_violation then
    -- The same phone pairing with two codes at the same time.
    perform public.raise_rule_error('invalid_transition');
  end;

  insert into public.pairing_attempts (user_id, succeeded) values (caller_id, true);

  perform public.create_alert(
    child.family_id, 'device_paired', child_id => child.id,
    payload => jsonb_build_object('platform', device.platform, 'replaced', replaced.id is not null)
  );

  -- The child is the actor: the phone is theirs from now on.
  perform public.write_audit(
    child.family_id, child.id, 'pair_device', 'pairing_code', used_row.id,
    public.pairing_code_snapshot(code_row), public.pairing_code_snapshot(used_row)
  );
  if replaced.id is not null then
    perform public.write_audit(
      child.family_id, child.id, 'pair_device', 'device', replaced.id,
      public.device_snapshot(replaced) || jsonb_build_object('revoked_at', null, 'revoked_reason', null),
      public.device_snapshot(replaced)
    );
  end if;
  perform public.write_audit(
    child.family_id, child.id, 'pair_device', 'device', device.id, null, public.device_snapshot(device)
  );
  return public.get_my_context();
end;
$$;

-- The child's phone calls this when the app opens. last_seen_at moves at most once an hour, so
-- opening the app many times does not write each time. A phone that is no longer the child's (or
-- was never paired): not_found, which tells the app it lost access.
create function public.touch_device()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  device public.devices;
begin
  select d.* into device
  from public.devices as d
  join public.profiles as p on p.id = d.child_id and p.user_id = d.auth_user_id
  where d.auth_user_id = caller_id and d.revoked_at is null;
  if device.id is null then
    perform public.raise_rule_error('not_found');
  end if;

  if device.last_seen_at <= now() - interval '1 hour' then
    update public.devices as d set last_seen_at = now() where d.id = device.id;
  end if;
end;
$$;

-- A guardian disconnects the child's phone: the active device is revoked ('guardian') and the
-- profile loses its user, so the phone reads nothing on its next call. Returns the revoked device
-- (null when the profile had a user but no device). A child without a phone: invalid_transition.
create function public.revoke_device(child_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  child public.profiles;
  revoked public.devices;
begin
  child := public.lock_child_for(revoke_device.child_id, actor);

  update public.devices as d
  set revoked_at = now(), revoked_reason = 'guardian'
  where d.child_id = child.id and d.revoked_at is null
  returning d.* into revoked;

  if revoked.id is null and child.user_id is null then
    perform public.raise_rule_error('invalid_transition');
  end if;

  update public.profiles as p set user_id = null where p.id = child.id;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'revoke_device', 'profile', child.id,
    jsonb_build_object('paired', true), jsonb_build_object('paired', false)
  );
  if revoked.id is not null then
    perform public.write_audit(
      actor.family_id, actor.profile_id, 'revoke_device', 'device', revoked.id,
      public.device_snapshot(revoked) || jsonb_build_object('revoked_at', null, 'revoked_reason', null),
      public.device_snapshot(revoked)
    );
  end if;
  return public.device_json(revoked);
end;
$$;

-- Daily cleanup -------------------------------------------------------------------------------

-- Deletes the pairing attempts older than 7 days (counted back from as_of), like invite_attempts.
create function public.clean_pairing_attempts(as_of timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted int;
begin
  delete from public.pairing_attempts as a
  where a.attempted_at < clean_pairing_attempts.as_of - interval '7 days';
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

-- Revokes ('inactive') the devices not seen for deviceInactiveDays before as_of, and takes the user
-- off the child's profile. Each one under the child's lock, checked again, so a phone that opened
-- the app meanwhile stays. Returns how many.
create function public.revoke_inactive_devices(as_of timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := revoke_inactive_devices.as_of
    - make_interval(days => (public.rules_config() ->> 'deviceInactiveDays')::int);
  candidate public.devices;
  revoked public.devices;
  family uuid;
  revoked_count int := 0;
begin
  for candidate in
    select d.* from public.devices as d where d.revoked_at is null and d.last_seen_at < cutoff
  loop
    select p.family_id into family from public.profiles as p where p.id = candidate.child_id for update;

    revoked := null;
    update public.devices as d
    set revoked_at = revoke_inactive_devices.as_of, revoked_reason = 'inactive'
    where d.id = candidate.id and d.revoked_at is null and d.last_seen_at < cutoff
    returning d.* into revoked;
    continue when revoked.id is null;

    update public.profiles as p
    set user_id = null
    where p.id = revoked.child_id and p.user_id = revoked.auth_user_id;

    perform public.write_audit(
      family, null, 'revoke_inactive_device', 'device', revoked.id,
      public.device_snapshot(candidate), public.device_snapshot(revoked)
    );
    revoked_count := revoked_count + 1;
  end loop;
  return revoked_count;
end;
$$;

-- Anonymous users that are no child's for more than a day before as_of: never paired and created
-- before that, or unpaired (replaced, revoked, inactive) before that. A user of a profile or of an
-- active device is never listed. Read by the cleanup below and by the tests.
create function public.orphan_anonymous_users(as_of timestamptz default now())
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users as u
  where u.is_anonymous
    and not exists (select 1 from public.profiles as p where p.user_id = u.id)
    and not exists (select 1 from public.devices as d where d.auth_user_id = u.id and d.revoked_at is null)
    and coalesce(
      (select max(d.revoked_at) from public.devices as d where d.auth_user_id = u.id),
      u.created_at
    ) < orphan_anonymous_users.as_of - interval '1 day';
$$;

-- Deletes the orphan anonymous users, one by one, safely:
-- 1. only rows with is_anonymous = true, listed by orphan_anonymous_users;
-- 2. each one locked first (for update skip locked: a user pair_device is linking right now holds a
--    share lock and is skipped until the next day);
-- 3. checked again under the lock, in a new statement (a new snapshot): still of no profile and of
--    no active device;
-- 4. deleted from auth.users, which removes its sessions, refresh tokens and identities (foreign keys
--    of the auth schema) and its pairing and invite attempts; devices keep their history with
--    auth_user_id null. Even if a profile pointed to the user, it would only lose it (on delete set
--    null), never be deleted.
-- Returns how many.
create function public.delete_orphan_anonymous_users(as_of timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate uuid;
  deleted int := 0;
begin
  for candidate in select o from public.orphan_anonymous_users(delete_orphan_anonymous_users.as_of) as o loop
    perform 1 from auth.users as u where u.id = candidate and u.is_anonymous for update skip locked;
    continue when not found;
    continue when exists (select 1 from public.profiles as p where p.user_id = candidate)
      or exists (select 1 from public.devices as d where d.auth_user_id = candidate and d.revoked_at is null);

    delete from auth.users as u where u.id = candidate and u.is_anonymous;
    if found then
      deleted := deleted + 1;
    end if;
  end loop;
  return deleted;
end;
$$;

-- Everything the daily job cleans, in order (inactive devices first, so their users become orphans
-- and go the next day), with how many rows each part removed.
create or replace function public.daily_cleanup(as_of timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_attempts int := public.clean_invite_attempts(daily_cleanup.as_of);
  pairing_attempts int := public.clean_pairing_attempts(daily_cleanup.as_of);
  inactive_devices int := public.revoke_inactive_devices(daily_cleanup.as_of);
  anonymous_users int := public.delete_orphan_anonymous_users(daily_cleanup.as_of);
  cron_runs int := public.clean_cron_history(daily_cleanup.as_of);
begin
  return jsonb_build_object(
    'invite_attempts', invite_attempts,
    'pairing_attempts', pairing_attempts,
    'inactive_devices', inactive_devices,
    'anonymous_users', anonymous_users,
    'cron_runs', cron_runs
  );
end;
$$;

-- Function privileges ---------------------------------------------------------------------------

revoke execute on function
  public.ensure_pairing_code_consistency(),
  public.ensure_device_consistency()
from public, anon, authenticated;

revoke execute on function
  public.random_pairing_code(),
  public.normalize_pairing_code(text),
  public.pairing_code_hash(text),
  public.pairing_code_snapshot(public.pairing_codes),
  public.device_snapshot(public.devices),
  public.device_json(public.devices)
from public, anon, authenticated, service_role;

revoke execute on function
  public.create_pairing_code(uuid),
  public.pair_device(text, public.device_platform),
  public.touch_device(),
  public.revoke_device(uuid)
from public, anon, service_role;

grant execute on function
  public.create_pairing_code(uuid),
  public.pair_device(text, public.device_platform),
  public.touch_device(),
  public.revoke_device(uuid)
to authenticated;

-- System jobs: callable only with the secret key (and by pg_cron, as the owner).
revoke execute on function
  public.clean_pairing_attempts(timestamptz),
  public.revoke_inactive_devices(timestamptz),
  public.orphan_anonymous_users(timestamptz),
  public.delete_orphan_anonymous_users(timestamptz)
from public, anon, authenticated;
grant execute on function
  public.clean_pairing_attempts(timestamptz),
  public.revoke_inactive_devices(timestamptz),
  public.orphan_anonymous_users(timestamptz),
  public.delete_orphan_anonymous_users(timestamptz)
to service_role;
