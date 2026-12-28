-- B4-5: postponing, on the phone and by the guardians.
--
-- postpone_occurrence (block 1) already had the limits by mode (child 1, teen 2, from rules_config,
-- counted in the audit log), the guardian's postpone outside the limit, paused → todo and the
-- audit. What changes:
-- 1. The new time is today only: after now and inside the family's day (the occurrence's day is
--    today). Before, a one-off task could take a time on a later day while its occurrence kept the
--    day, so the day close would treat it as today's. A time outside the day is postpone_time_invalid.
-- 2. A double tap is one postpone: the same time again, right after the same person's postpone,
--    returns the occurrence as it is, with no audit and without spending the limit again.
-- 3. A guardian's postpone reaches the other guardians in "O que mudou" (list_system_notices), with
--    the new time, as the corrections do since B4-3. Never the guardian's own, never the child's.

-- 1. The error code, with the core's RULE_ERROR_CODES (parity test).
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
    'too_many_attempts',
    'already_corrected',
    'choice_locked',
    'choice_required',
    'postpone_time_invalid'
  ];
$$;

create or replace function public.postpone_occurrence(occurrence_id uuid, new_time timestamptz)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
  family_tz text;
  today date;
  new_day date;
  task_due_date date;
  postpones_today int;
  is_child boolean;
  last_entry record;
begin
  if postpone_occurrence.new_time is null then
    perform public.raise_rule_error('invalid_input');
  end if;
  before_row := public.lock_occurrence_for(postpone_occurrence.occurrence_id, actor);

  -- A double tap: the same time, right after this person's postpone. Nothing more to do.
  if before_row.status = 'todo' and before_row.postpone_count > 0
    and before_row.scheduled_at = postpone_occurrence.new_time then
    select a.action, a.actor_id into last_entry
    from public.audit_log as a
    where a.entity = 'occurrence' and a.entity_id = before_row.id
    order by a.seq desc
    limit 1;
    if last_entry.action = 'postpone' and last_entry.actor_id = actor.profile_id then
      return before_row;
    end if;
  end if;

  perform public.assert_transition(before_row.status, 'postpone', actor);

  is_child := actor.kind = 'child';
  family_tz := public.family_timezone(before_row.family_id);
  today := (now() at time zone family_tz)::date;
  new_day := (postpone_occurrence.new_time at time zone family_tz)::date;
  select t.due_date into task_due_date from public.tasks as t where t.id = before_row.task_id;

  -- checkPostpone in the core. The day's count comes from the audit log, so it is the same
  -- for recurring and one-off tasks. A guardian's postpone does not count.
  if is_child and not (task_due_date is not null and today < task_due_date) then
    if task_due_date is not null and today > task_due_date then
      perform public.raise_rule_error('postpone_limit_reached');
    end if;
    select count(*) into postpones_today
    from public.audit_log as a
    where a.entity = 'occurrence'
      and a.entity_id = before_row.id
      and a.action = 'postpone'
      and a.actor_id = actor.profile_id
      and (a.created_at at time zone family_tz)::date = today;
    if postpones_today >= (public.rules_config() #>> array['postponeLimitPerDay', actor.mode::text])::int then
      perform public.raise_rule_error('postpone_limit_reached');
    end if;
  end if;

  -- checkPostponeTime in the core: today's occurrence, a time after now and before the day ends.
  if before_row.day <> today
    or new_day <> today
    or postpone_occurrence.new_time <= now() then
    perform public.raise_rule_error(
      'postpone_time_invalid',
      jsonb_build_object('day', today, 'time_zone', family_tz)
    );
  end if;

  update public.occurrences as o
  set status = 'todo',
      scheduled_at = postpone_occurrence.new_time,
      postpone_count = o.postpone_count + 1,
      child_postpone_count = o.child_postpone_count + case when is_child then 1 else 0 end,
      version = o.version + 1
  where o.id = before_row.id
  returning o.* into after_row;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'postpone', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- 3. "O que mudou": the system's changes, and another guardian's correction (B4-3) or postpone.
-- The new column scheduled_at is the occurrence's time after the change (the postpone's new time).
create or replace function public.is_guardian_notice(
  entry public.audit_log,
  reader uuid
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select entry.actor_id is null
    or (
      entry.entity = 'occurrence'
      and entry.action in ('correct', 'postpone')
      and entry.actor_id <> reader
      and exists (
        select 1 from public.profiles as p
        where p.id = entry.actor_id and p.kind = 'guardian'
      )
    );
$$;

drop function public.list_system_notices(int);

create function public.list_system_notices(max_count int default 50)
returns table (
  id uuid,
  seq bigint,
  action text,
  entity text,
  entity_id uuid,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  child_id uuid,
  task_id uuid,
  task_title text,
  read boolean,
  scheduled_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.require_guardian();
begin
  return query
  select
    a.id,
    a.seq,
    a.action,
    a.entity,
    a.entity_id,
    a.created_at,
    a.actor_id,
    p.display_name,
    coalesce(a.after ->> 'child_id', a.before ->> 'child_id')::uuid,
    t.id,
    t.title,
    exists (
      select 1 from public.audit_log_reads as r
      where r.audit_id = a.id and r.profile_id = actor.profile_id
    ),
    case when a.entity = 'occurrence' then (a.after ->> 'scheduled_at')::timestamptz end
  from public.audit_log as a
  left join public.profiles as p on p.id = a.actor_id
  left join public.tasks as t
    on t.family_id = a.family_id
    and t.id = (
      case a.entity
        when 'task' then a.entity_id
        when 'occurrence' then coalesce(a.after ->> 'task_id', a.before ->> 'task_id')::uuid
      end
    )
  where a.family_id = actor.family_id
    and public.is_guardian_notice(a, actor.profile_id)
  order by a.seq desc
  limit least(greatest(coalesce(list_system_notices.max_count, 50), 1), 100);
end;
$$;

create or replace function public.mark_notices_read(audit_ids uuid[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.require_guardian();
  marked int;
begin
  insert into public.audit_log_reads (audit_id, profile_id)
  select a.id, actor.profile_id
  from public.audit_log as a
  where a.id = any (coalesce(mark_notices_read.audit_ids, '{}'))
    and a.family_id = actor.family_id
    and public.is_guardian_notice(a, actor.profile_id)
  on conflict do nothing;
  get diagnostics marked = row_count;
  return marked;
end;
$$;

revoke execute on function public.is_guardian_notice(public.audit_log, uuid) from public, anon, authenticated, service_role;
revoke execute on function public.list_system_notices(int) from public, anon, service_role;
grant execute on function public.list_system_notices(int) to authenticated;
