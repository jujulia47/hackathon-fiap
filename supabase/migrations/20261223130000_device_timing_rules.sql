-- The two fixed numbers of the pairing go to the rules (ADR-016): how often touch_device writes
-- last_seen_at (was 1 hour) and how long an anonymous user stays after it is no child's (was 1 day).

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
    'deviceInactiveDays', 30,
    'deviceTouchIntervalMinutes', 60,
    'orphanAnonymousHours', 24
  );
$$;

-- The phone opened the app: last_seen_at moves, at most once every deviceTouchIntervalMinutes.
create or replace function public.touch_device()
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

  if device.last_seen_at
    <= now() - make_interval(mins => (public.rules_config() ->> 'deviceTouchIntervalMinutes')::int) then
    update public.devices as d set last_seen_at = now() where d.id = device.id;
  end if;
end;
$$;

-- Anonymous users that are no child's for more than orphanAnonymousHours before as_of.
create or replace function public.orphan_anonymous_users(as_of timestamptz default now())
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
    ) < orphan_anonymous_users.as_of
      - make_interval(hours => (public.rules_config() ->> 'orphanAnonymousHours')::int);
$$;
