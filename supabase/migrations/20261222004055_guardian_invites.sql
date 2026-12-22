-- Guardian invites: a guardian creates a code, another person signs up on their own and accepts it,
-- becoming a guardian of the same family. A database function, not an Edge Function: the invited
-- person creates their own Auth user, so nothing here touches auth.users.
-- Same pattern as family_management: security definer, search_path = '', require_guardian,
-- write_audit, create_alert and raise_rule_error (SQLSTATE RL001).
--
-- Also here: the direct update of profiles is revoked; a guardian changes their profile only
-- through update_my_profile, which validates and writes the audit log.
--
-- Not here, on purpose: removing a guardian from the family is block 6 (Family and history).

-- Direct update of profiles: revoked ------------------------------------------------------

revoke update (display_name, avatar_color) on public.profiles from authenticated;
drop policy "profiles: guardians update their own profile" on public.profiles;

-- Error codes and rule numbers ----------------------------------------------------------

-- Same list as RULE_ERROR_CODES in packages/core/src/tasks/rule-errors.ts. A test compares them.
create or replace function public.rule_error_codes()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'not_found',
    'invalid_transition',
    'not_allowed_for_actor',
    'postpone_limit_reached',
    'correction_window_closed',
    'too_early_for_auto_approval',
    'invalid_input',
    'already_approved',
    'version_conflict',
    'invalid_code',
    'too_many_attempts'
  ];
$$;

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
    'inviteAttemptWindowMinutes', 15
  );
$$;

-- Alert -------------------------------------------------------------------------------------

-- Delivered now: alert_default_delivery sends every kind it does not list as digest.
alter type public.alert_kind add value 'guardian_joined';

-- Tables ------------------------------------------------------------------------------------

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  invited_name text not null check (char_length(invited_name) between 1 and 40 and invited_name !~ '^\s|\s$'),
  -- sha256 (hex) of the normalized code. The code itself is never stored.
  code_hash text not null unique,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_by uuid references public.profiles (id),
  accepted_at timestamptz,
  canceled_at timestamptz,
  canceled_by uuid references public.profiles (id),
  constraint invites_accepted_together check ((accepted_by is null) = (accepted_at is null)),
  constraint invites_canceled_together check ((canceled_by is null) = (canceled_at is null)),
  constraint invites_accepted_or_canceled check (accepted_at is null or canceled_at is null),
  constraint invites_expires_after_creation check (expires_at > created_at)
);

create index invites_family_id_idx on public.invites (family_id, created_at);
create index invites_created_by_idx on public.invites (created_by);
create index invites_accepted_by_idx on public.invites (accepted_by);
create index invites_canceled_by_idx on public.invites (canceled_by);

-- The profiles named by an invite belong to its family.
create function public.ensure_invite_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.assert_profile_of_family(new.created_by, new.family_id, 'invites.created_by');
  perform public.assert_profile_of_family(new.accepted_by, new.family_id, 'invites.accepted_by');
  perform public.assert_profile_of_family(new.canceled_by, new.family_id, 'invites.canceled_by');
  return new;
end;
$$;

create trigger invites_consistency
before insert or update of family_id, created_by, accepted_by, canceled_by on public.invites
for each row execute function public.ensure_invite_consistency();

-- Every code tried in accept_invite, by Auth user (the user may have no profile yet).
create table public.invite_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now(),
  succeeded boolean not null
);

create index invite_attempts_failures_idx on public.invite_attempts (user_id, attempted_at) where not succeeded;

-- Privileges and row level security -------------------------------------------------------

revoke all on public.invites, public.invite_attempts from anon, authenticated;

-- Every column except code_hash.
grant select (
  id,
  family_id,
  invited_name,
  created_by,
  created_at,
  expires_at,
  accepted_by,
  accepted_at,
  canceled_at,
  canceled_by
) on public.invites to authenticated;

alter table public.invites enable row level security;
-- No policy and no grant: nobody reads or writes the attempts through the API.
alter table public.invite_attempts enable row level security;

create policy "invites: guardians read the invites of their family"
on public.invites
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

-- Internal helpers ------------------------------------------------------------------------

-- Uppercase, without hyphens and spaces: "abcd-2345", "ABCD 2345" and "abcd2345" are one code.
create function public.normalize_invite_code(code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(code, ''), '[\s-]', '', 'g'));
$$;

create function public.invite_code_hash(normalized_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(normalized_code, 'UTF8')), 'hex');
$$;

-- 8 random characters of an alphabet without 0/O, 1/I/L. 256 is a multiple of 32, so taking each
-- byte modulo 32 keeps every character equally likely.
create function public.random_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(bytes, i) % 32 + 1, 1), '' order by i)
  from (select extensions.gen_random_bytes(8) as bytes) as random_bytes,
    generate_series(0, 7) as i;
$$;

-- The invite without code_hash, for the audit log.
create function public.invite_snapshot(invite public.invites)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select to_jsonb(invite) - 'code_hash';
$$;

-- A rule error returned instead of raised, for the errors that must keep what the function wrote
-- (the failed attempt). Raising would roll the whole transaction back, attempt included. So the
-- function returns normally, the transaction commits, and this asks PostgREST to answer HTTP 400
-- with the same body it builds for a raised error: supabase-js gets error.code = 'RL001' and
-- error.message = the code, exactly as with raise_rule_error. Called from SQL, the caller gets
-- this object as the result.
create function public.rule_error_result(code text, detail jsonb default null)
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  if not code = any (public.rule_error_codes()) then
    raise exception 'unknown rule error code: %', code;
  end if;
  perform set_config('response.status', '400', true);
  return jsonb_build_object('code', 'RL001', 'message', code, 'details', detail::text, 'hint', null);
end;
$$;

-- Functions -----------------------------------------------------------------------------------

-- A code for one more guardian. The code is in this answer only: the database keeps its hash.
create function public.create_invite(invited_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  config jsonb := public.rules_config();
  code text;
  invite public.invites;
begin
  perform public.assert_valid_name(create_invite.invited_name, 40);

  -- One invite at a time per family, so two calls cannot both take the last free place.
  perform 1 from public.families as f where f.id = actor.family_id for update;
  if (
    select count(*)
    from public.invites as i
    where i.family_id = actor.family_id
      and i.accepted_at is null
      and i.canceled_at is null
      and i.expires_at > now()
  ) >= (config ->> 'inviteMaxActive')::int then
    perform public.raise_rule_error('invalid_transition');
  end if;

  -- A new code that matches an old hash (used, expired or canceled) is drawn again.
  loop
    code := public.random_invite_code();
    begin
      insert into public.invites (family_id, invited_name, code_hash, created_by, expires_at)
      values (
        actor.family_id,
        create_invite.invited_name,
        public.invite_code_hash(code),
        actor.profile_id,
        now() + make_interval(hours => (config ->> 'inviteValidHours')::int)
      )
      returning * into invite;
      exit;
    exception when unique_violation then
      -- Try again with another code.
    end;
  end loop;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'create_invite', 'invite', invite.id, null, public.invite_snapshot(invite)
  );
  return jsonb_build_object(
    'invite_id', invite.id,
    'code', substr(code, 1, 4) || '-' || substr(code, 5, 4),
    'expires_at', invite.expires_at
  );
end;
$$;

-- An invite still open (not accepted, not canceled) of the guardian's family. Expired invites can
-- be canceled too, to leave the list tidy.
create function public.cancel_invite(invite_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  before_row public.invites;
  after_row public.invites;
begin
  select i.* into before_row
  from public.invites as i
  where i.id = cancel_invite.invite_id and i.family_id = actor.family_id
  for update;
  if before_row.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if before_row.accepted_at is not null or before_row.canceled_at is not null then
    perform public.raise_rule_error('invalid_transition');
  end if;

  update public.invites as i
  set canceled_at = now(), canceled_by = actor.profile_id
  where i.id = before_row.id
  returning i.* into after_row;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'cancel_invite', 'invite', after_row.id,
    public.invite_snapshot(before_row), public.invite_snapshot(after_row)
  );
  -- Without code_hash, like the direct reads.
  return public.invite_snapshot(after_row);
end;
$$;

-- Joins the family of the invite as a guardian. Returns the new context (same shape as
-- get_my_context).
--
-- Order: the attempt limit first (5 failures in 15 minutes: too_many_attempts with retry_after),
-- then a user that already has a profile (invalid_transition), the name and color (invalid_input),
-- and only then the code. A wrong, expired, canceled or used code writes a failed attempt and
-- returns invalid_code through rule_error_result, so the attempt stays written.
create function public.accept_invite(code text, display_name text, avatar_color text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  caller_id uuid := auth.uid();
  config jsonb := public.rules_config();
  window_start timestamptz;
  retry_after timestamptz;
  normalized text;
  invite public.invites;
  accepted public.invites;
  new_profile public.profiles;
  alert public.alerts;
begin
  if caller_id is null then
    perform public.raise_rule_error('not_found');
  end if;

  -- The limit: with max failures inside the window, wait until the oldest of them leaves it.
  window_start := now() - make_interval(mins => (config ->> 'inviteAttemptWindowMinutes')::int);
  select a.attempted_at + make_interval(mins => (config ->> 'inviteAttemptWindowMinutes')::int)
  into retry_after
  from public.invite_attempts as a
  where a.user_id = caller_id and not a.succeeded and a.attempted_at > window_start
  order by a.attempted_at desc
  offset (config ->> 'inviteMaxFailedAttempts')::int - 1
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
  perform public.assert_valid_name(accept_invite.display_name, 40);
  perform public.assert_avatar_color(accept_invite.avatar_color);

  -- Locked, and only while still open: of two people with the same code at the same time, the
  -- second waits for the first and, once the first commits, no longer finds an open invite.
  normalized := public.normalize_invite_code(accept_invite.code);
  select i.* into invite
  from public.invites as i
  where i.code_hash = public.invite_code_hash(normalized)
    and i.accepted_at is null
    and i.canceled_at is null
    and i.expires_at > now()
  for update;

  if invite.id is null then
    insert into public.invite_attempts (user_id, succeeded) values (caller_id, false);
    return public.rule_error_result('invalid_code');
  end if;

  begin
    insert into public.profiles (family_id, kind, user_id, display_name, avatar_color)
    values (invite.family_id, 'guardian', caller_id, accept_invite.display_name, accept_invite.avatar_color)
    returning * into new_profile;
  exception when unique_violation then
    -- The same user accepting in two calls at the same time.
    perform public.raise_rule_error('invalid_transition');
  end;

  update public.invites as i
  set accepted_by = new_profile.id, accepted_at = now()
  where i.id = invite.id
  returning i.* into accepted;

  insert into public.invite_attempts (user_id, succeeded) values (caller_id, true);

  alert := public.create_alert(
    invite.family_id, 'guardian_joined',
    payload => jsonb_build_object('profile_id', new_profile.id, 'name', new_profile.display_name)
  );
  -- The new guardian is the one who joined: for them the alert starts as read.
  update public.alerts as a set read_by = array[new_profile.id] where a.id = alert.id;

  perform public.write_audit(
    invite.family_id, new_profile.id, 'accept_invite', 'invite', invite.id,
    public.invite_snapshot(invite), public.invite_snapshot(accepted)
  );
  perform public.write_audit(
    invite.family_id, new_profile.id, 'accept_invite', 'profile', new_profile.id, null, to_jsonb(new_profile)
  );
  return public.get_my_context();
end;
$$;

-- Function privileges -------------------------------------------------------------------------

revoke execute on function public.ensure_invite_consistency() from public, anon, authenticated;

revoke execute on function
  public.normalize_invite_code(text),
  public.invite_code_hash(text),
  public.random_invite_code(),
  public.invite_snapshot(public.invites),
  public.rule_error_result(text, jsonb)
from public, anon, authenticated, service_role;

revoke execute on function
  public.create_invite(text),
  public.cancel_invite(uuid),
  public.accept_invite(text, text, text)
from public, anon, service_role;

grant execute on function
  public.create_invite(text),
  public.cancel_invite(uuid),
  public.accept_invite(text, text, text)
to authenticated;
