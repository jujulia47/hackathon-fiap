-- Anonymous users (ADR-018): the child's phone signs in as an anonymous Supabase Auth user and
-- pair_device (next migration) links it to the child's profile. An anonymous user is only ever a
-- child's phone, so every function that a user without a profile could call to become someone
-- (create_family, accept_invite), and every function for guardians, refuses it with
-- not_allowed_for_actor. "Anonymous" is the is_anonymous claim of the JWT, which Supabase Auth signs.
--
-- Reads: a user without a profile reads no row of any table. The only policy that let them read
-- something was the one of the default skills (family_id is null); it now needs a profile too.

-- Helper ----------------------------------------------------------------------------------

-- True for an anonymous Supabase Auth user (the is_anonymous claim of the JWT). False without a JWT.
create function public.is_anonymous_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

-- Internal: called by the security definer functions, as their owner.
revoke execute on function public.is_anonymous_user() from public, anon, authenticated, service_role;

-- Guardians -------------------------------------------------------------------------------

-- The acting guardian. An anonymous user: not_allowed_for_actor, before anything else (even with a
-- profile, which can only be a child's). Then, as before: not_found without a profile,
-- not_allowed_for_actor for a child. Every guardian function goes through here.
create or replace function public.require_guardian()
returns public.occurrence_actor
language plpgsql
set search_path = ''
as $$
declare
  actor public.occurrence_actor;
begin
  if public.is_anonymous_user() then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  actor := public.current_actor();
  if actor.profile_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if actor.kind <> 'guardian' then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  return actor;
end;
$$;

-- Same as before, now through require_guardian (it checked the actor by hand).
create or replace function public.mark_alerts_read(alert_ids uuid[])
returns setof public.alerts
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.require_guardian();
begin
  update public.alerts as a
  set read_by = array_append(a.read_by, actor.profile_id)
  where a.id = any (mark_alerts_read.alert_ids)
    and a.family_id = actor.family_id
    and not actor.profile_id = any (a.read_by);

  return query
  select a.*
  from public.alerts as a
  where a.id = any (mark_alerts_read.alert_ids)
    and a.family_id = actor.family_id
  order by a.created_at;
end;
$$;

-- First access: unchanged, except for the anonymous check ------------------------------------

create or replace function public.create_family(
  family_name text,
  display_name text,
  avatar_color text,
  timezone text default 'America/Sao_Paulo'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  caller_id uuid := auth.uid();
  new_family public.families;
  new_profile public.profiles;
begin
  if caller_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  -- A child's phone (anonymous user) never becomes a guardian.
  if public.is_anonymous_user() then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  if exists (select 1 from public.profiles as p where p.user_id = caller_id) then
    perform public.raise_rule_error('invalid_transition');
  end if;

  perform public.assert_valid_name(create_family.family_name, 60);
  perform public.assert_valid_name(create_family.display_name, 40);
  perform public.assert_avatar_color(create_family.avatar_color);
  perform public.assert_timezone(create_family.timezone);

  insert into public.families (name, timezone)
  values (create_family.family_name, create_family.timezone)
  returning * into new_family;

  -- Two calls at the same time: the second one hits the unique user_id.
  begin
    insert into public.profiles (family_id, kind, user_id, display_name, avatar_color)
    values (new_family.id, 'guardian', caller_id, create_family.display_name, create_family.avatar_color)
    returning * into new_profile;
  exception when unique_violation then
    perform public.raise_rule_error('invalid_transition');
  end;

  perform public.write_audit(
    new_family.id, new_profile.id, 'create_family', 'family', new_family.id, null, to_jsonb(new_family)
  );
  perform public.write_audit(
    new_family.id, new_profile.id, 'create_family', 'profile', new_profile.id, null, to_jsonb(new_profile)
  );
  return public.get_my_context();
end;
$$;

create or replace function public.accept_invite(code text, display_name text, avatar_color text)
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
  -- A child's phone (anonymous user) never becomes a guardian. Refused before the attempt limit:
  -- nothing is written.
  if public.is_anonymous_user() then
    perform public.raise_rule_error('not_allowed_for_actor');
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

-- Reads ------------------------------------------------------------------------------------

-- The default skills need a profile too: a user without one reads nothing.
drop policy "skills: users read the default skills and the ones of their family" on public.skills;

create policy "skills: members read the default skills and the ones of their family"
on public.skills
for select
to authenticated
using (
  (select public.current_family_id()) is not null
  and (family_id is null or family_id = (select public.current_family_id()))
);
