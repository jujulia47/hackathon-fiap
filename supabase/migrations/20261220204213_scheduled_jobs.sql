-- System jobs: close past days, return paused occurrences to todo, generate today's
-- occurrences and approve what waited too long, per family and on a pg_cron schedule.
-- Every job takes as_of: "today" and "how long" come from it, in the family's timezone.
-- Recorded timestamps (approved_at, done_at, audit created_at) stay the real time.

-- Table changes -----------------------------------------------------------------

-- Why an occurrence was canceled. 'task_changed': the task stopped being due today (paused,
-- canceled or edited), so reactivating the task the same day brings it back. Null when a
-- guardian canceled the occurrence itself.
alter table public.occurrences
  add column canceled_reason text,
  add constraint occurrences_canceled_reason_valid check (
    canceled_reason is null or (status = 'canceled' and canceled_reason = 'task_changed')
  );

-- When the occurrence was paused. Set and cleared by a trigger whenever the status enters or
-- leaves paused (pause, resume, postpone, return_to_todo, expire, cancel).
alter table public.occurrences add column paused_at timestamptz;

update public.occurrences set paused_at = updated_at where status = 'paused';

alter table public.occurrences
  add constraint occurrences_paused_has_paused_at check ((status = 'paused') = (paused_at is not null));

create index occurrences_status_paused_at_idx on public.occurrences (status, paused_at);

create function public.track_paused_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'paused' then
    new.paused_at := null;
  elsif tg_op = 'INSERT' or old.status <> 'paused' then
    new.paused_at := coalesce(new.paused_at, now());
  end if;
  return new;
end;
$$;

create trigger occurrences_track_paused_at
before insert or update of status, paused_at on public.occurrences
for each row execute function public.track_paused_at();

-- Demo family for the video: only the database changes it (no update grant on families).
alter table public.families add column is_demo boolean not null default false;

-- Rule numbers ----------------------------------------------------------------------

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
    'pausedReturnMinutes', 60
  );
$$;

-- lastOpenDate in the core: todo and paused stay open until the end of their day, in_review
-- until the end of the day after the review started. Null for statuses that do not expire.
create function public.last_open_date(
  status public.occurrence_status,
  day date,
  review_started_on date
)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when status in ('todo', 'paused') then day
    when status = 'in_review' then coalesce(review_started_on, day) + 1
  end;
$$;

-- Today's occurrence, now with as_of and same-day reactivation ------------------------

drop function public.sync_today_occurrence(uuid, uuid);

create function public.sync_today_occurrence(
  task_id uuid,
  actor_id uuid default null,
  as_of timestamptz default now()
)
returns void
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  target_task public.tasks;
  family_tz text;
  today date;
  target_day date;
  scheduled timestamptz;
  occurrence public.occurrences;
  after_row public.occurrences;
begin
  select t.* into target_task from public.tasks as t where t.id = sync_today_occurrence.task_id;
  family_tz := public.family_timezone(target_task.family_id);
  today := (sync_today_occurrence.as_of at time zone family_tz)::date;

  if target_task.status = 'active' then
    if target_task.due_date is not null then
      if target_task.due_date >= today then
        target_day := target_task.due_date;
      end if;
    elsif extract(dow from today)::smallint = any (target_task.days_of_week) then
      target_day := today;
    end if;
  end if;

  -- Occurrences from today on that are no longer due: cancel the ones still in todo and
  -- never postponed, marked as canceled by a task change. Past days belong to close_past_days.
  for occurrence in
    select o.*
    from public.occurrences as o
    where o.task_id = target_task.id
      and o.day >= today
      and o.day is distinct from target_day
      and o.status = 'todo'
      and o.postpone_count = 0
    for update
  loop
    update public.occurrences as o
    set status = 'canceled', canceled_reason = 'task_changed', version = o.version + 1
    where o.id = occurrence.id
    returning o.* into after_row;
    perform public.write_audit(
      target_task.family_id, sync_today_occurrence.actor_id, 'cancel', 'occurrence', occurrence.id,
      to_jsonb(occurrence), to_jsonb(after_row)
    );
  end loop;

  if target_day is null then
    return;
  end if;

  scheduled := (target_day + target_task.time_of_day) at time zone family_tz;

  select o.* into occurrence
  from public.occurrences as o
  where o.task_id = target_task.id and o.day = target_day
  for update;

  if occurrence.id is null then
    insert into public.occurrences (
      family_id, task_id, child_id, day, scheduled_at, status, crystals, needs_confirmation
    )
    values (
      target_task.family_id, target_task.id, target_task.child_id, target_day, scheduled, 'todo',
      target_task.crystals, target_task.needs_confirmation
    )
    on conflict (task_id, day) do nothing;
  elsif occurrence.status = 'todo' then
    -- A postponed occurrence keeps its time, so the task edit does not undo the postpone.
    update public.occurrences as o
    set crystals = target_task.crystals,
        needs_confirmation = target_task.needs_confirmation,
        scheduled_at = case when o.postpone_count = 0 then scheduled else o.scheduled_at end,
        version = o.version + 1
    where o.id = occurrence.id
      and (o.crystals, o.needs_confirmation, o.scheduled_at) is distinct from (
        target_task.crystals,
        target_task.needs_confirmation,
        case when o.postpone_count = 0 then scheduled else o.scheduled_at end
      );
  elsif occurrence.status = 'canceled' and occurrence.canceled_reason = 'task_changed' then
    -- The task is due again the same day: the occurrence comes back with the task's values.
    -- One canceled by a guardian (no reason) stays canceled.
    update public.occurrences as o
    set status = 'todo',
        canceled_reason = null,
        crystals = target_task.crystals,
        needs_confirmation = target_task.needs_confirmation,
        scheduled_at = scheduled,
        version = o.version + 1
    where o.id = occurrence.id
    returning o.* into after_row;
    perform public.write_audit(
      target_task.family_id, sync_today_occurrence.actor_id, 'reactivate', 'occurrence', occurrence.id,
      to_jsonb(occurrence), to_jsonb(after_row)
    );
  end if;
end;
$$;

-- Approval with as_of -----------------------------------------------------------------

drop function public.approve_locked(public.occurrences, public.occurrence_actor);

-- Same as in guardian_actions; the system's 24h check now counts up to as_of.
create function public.approve_locked(
  target public.occurrences,
  actor public.occurrence_actor,
  as_of timestamptz default now()
)
returns public.occurrences
language plpgsql
set search_path = ''
as $$
declare
  approver_name text;
  approved_id uuid;
  after_row public.occurrences;
begin
  if target.status = 'done' and target.approved_at is not null then
    select p.display_name into approver_name from public.profiles as p where p.id = target.approved_by;
    perform public.raise_rule_error(
      'already_approved',
      jsonb_build_object(
        'approved_by', target.approved_by,
        'approved_by_name', approver_name,
        'approved_at', target.approved_at
      )
    );
  end if;
  perform public.assert_transition(target.status, 'approve', actor);
  if actor.profile_id is null
    and target.awaiting_confirmation_since > as_of - public.rules_hours('autoApprovalAfterHours') then
    perform public.raise_rule_error('too_early_for_auto_approval');
  end if;

  -- Conditional update: only an occurrence still awaiting confirmation is approved.
  update public.occurrences as o
  set approved_by = actor.profile_id, approved_at = now()
  where o.id = target.id and o.status = 'awaiting_confirmation'
  returning o.id into approved_id;
  if approved_id is null then
    perform public.raise_rule_error('invalid_transition');
  end if;

  after_row := public.settle_occurrence(target.id);

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'approve', 'occurrence', after_row.id,
    to_jsonb(target), to_jsonb(after_row)
  );
  if actor.profile_id is null then
    perform public.create_alert(
      after_row.family_id, 'auto_approved', after_row.child_id, after_row.id, after_row.task_id
    );
  end if;
  return after_row;
end;
$$;

drop function public.system_approve_due();

-- Approves every occurrence that has waited autoApprovalAfterHours or more by as_of.
-- Without family_id, every family. Returns how many it approved.
create function public.system_approve_due(
  family_id uuid default null,
  as_of timestamptz default now()
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  system_actor public.occurrence_actor := row(null, null, null, null);
  target public.occurrences;
  approved int := 0;
begin
  for target in
    select o.*
    from public.occurrences as o
    where o.status = 'awaiting_confirmation'
      and (system_approve_due.family_id is null or o.family_id = system_approve_due.family_id)
      and o.awaiting_confirmation_since
        <= system_approve_due.as_of - public.rules_hours('autoApprovalAfterHours')
    order by o.awaiting_confirmation_since
    for update skip locked
  loop
    perform public.approve_locked(target, system_actor, system_approve_due.as_of);
    approved := approved + 1;
  end loop;
  return approved;
end;
$$;

-- Family jobs ---------------------------------------------------------------------------

-- Expires what stayed open past its last day (lastOpenDate): todo and paused of earlier days,
-- in_review whose next day already ended. Each one creates the not_done alert and counts
-- for the skill level. Returns how many it closed.
create function public.close_past_days(family_id uuid, as_of timestamptz)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  system_actor public.occurrence_actor := row(null, null, null, null);
  today date := (close_past_days.as_of at time zone public.family_timezone(close_past_days.family_id))::date;
  target public.occurrences;
  after_row public.occurrences;
  closed int := 0;
begin
  for target in
    select o.*
    from public.occurrences as o
    where o.family_id = close_past_days.family_id
      and o.status in ('todo', 'paused', 'in_review')
      and public.last_open_date(o.status, o.day, o.review_started_on) < today
    order by o.day, o.scheduled_at
    for update skip locked
  loop
    perform public.assert_transition(target.status, 'expire', system_actor);

    update public.occurrences as o
    set status = 'not_done', version = o.version + 1
    where o.id = target.id
    returning o.* into after_row;

    perform public.write_audit(
      after_row.family_id, null, 'expire', 'occurrence', after_row.id,
      to_jsonb(target), to_jsonb(after_row)
    );
    perform public.create_alert(
      after_row.family_id, 'not_done', after_row.child_id, after_row.id, after_row.task_id,
      jsonb_build_object('day', after_row.day, 'from', target.status)
    );
    perform public.recalculate_skill_levels(after_row.id);
    closed := closed + 1;
  end loop;
  return closed;
end;
$$;

-- Returns to todo the occurrences paused for pausedReturnMinutes or more by as_of. They keep
-- their scheduled_at and the steps already marked. Returns how many it returned.
create function public.return_paused(family_id uuid, as_of timestamptz)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  system_actor public.occurrence_actor := row(null, null, null, null);
  target public.occurrences;
  after_row public.occurrences;
  returned int := 0;
begin
  for target in
    select o.*
    from public.occurrences as o
    where o.family_id = return_paused.family_id
      and o.status = 'paused'
      and o.paused_at <= return_paused.as_of
        - (public.rules_config() ->> 'pausedReturnMinutes')::int * interval '1 minute'
    order by o.paused_at
    for update skip locked
  loop
    perform public.assert_transition(target.status, 'return_to_todo', system_actor);

    update public.occurrences as o
    set status = 'todo', version = o.version + 1
    where o.id = target.id
    returning o.* into after_row;

    perform public.write_audit(
      after_row.family_id, null, 'return_to_todo', 'occurrence', after_row.id,
      to_jsonb(target), to_jsonb(after_row)
    );
    perform public.create_alert(
      after_row.family_id, 'returned_to_todo', after_row.child_id, after_row.id, after_row.task_id,
      jsonb_build_object('paused_at', target.paused_at)
    );
    returned := returned + 1;
  end loop;
  return returned;
end;
$$;

-- Creates or updates today's occurrence of every active task of the family. Idempotent.
-- Returns how many tasks it went through.
create function public.generate_today(family_id uuid, as_of timestamptz)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  task record;
  synced int := 0;
begin
  for task in
    select t.id
    from public.tasks as t
    where t.family_id = generate_today.family_id and t.status = 'active'
    order by t.created_at
  loop
    perform public.sync_today_occurrence(task.id, null, generate_today.as_of);
    synced := synced + 1;
  end loop;
  return synced;
end;
$$;

-- Every job of one family, in order. Returns what each job did.
create function public.run_family_jobs(family_id uuid, as_of timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  closed int;
  returned int;
  generated int;
  approved int;
begin
  closed := public.close_past_days(run_family_jobs.family_id, run_family_jobs.as_of);
  returned := public.return_paused(run_family_jobs.family_id, run_family_jobs.as_of);
  generated := public.generate_today(run_family_jobs.family_id, run_family_jobs.as_of);
  approved := public.system_approve_due(run_family_jobs.family_id, run_family_jobs.as_of);
  return jsonb_build_object(
    'closed', closed,
    'returned', returned,
    'generated', generated,
    'approved', approved
  );
end;
$$;

-- Runs the jobs of every family, each on its own: a failing family is logged with a warning
-- and the others go on. Returns how many families ran without error. Called by pg_cron.
create function public.run_all_families()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  family record;
  succeeded int := 0;
begin
  for family in select f.id from public.families as f order by f.created_at loop
    begin
      perform public.run_family_jobs(family.id, now());
      succeeded := succeeded + 1;
    exception when others then
      raise warning 'run_family_jobs failed for family %: % (SQLSTATE %)', family.id, sqlerrm, sqlstate;
    end;
  end loop;
  return succeeded;
end;
$$;

-- Demo ---------------------------------------------------------------------------------

-- Hidden button of the demo video: a guardian of a demo family runs the family jobs, for
-- example with tomorrow's as_of to show the day turning.
create function public.run_demo_jobs(as_of timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.require_guardian();
begin
  if not exists (
    select 1 from public.families as f where f.id = actor.family_id and f.is_demo
  ) then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  return public.run_family_jobs(actor.family_id, run_demo_jobs.as_of);
end;
$$;

-- Schedule ------------------------------------------------------------------------------

create extension if not exists pg_cron;

-- cron.schedule updates the job when one with this name already exists.
select cron.schedule('run-family-jobs', '*/15 * * * *', 'select public.run_all_families()');

-- The cron schema is not exposed by the API. This lets the service role (and the tests)
-- check the schedule.
create function public.cron_jobs()
returns table (jobname text, schedule text, command text, active boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select j.jobname::text, j.schedule::text, j.command::text, j.active from cron.job as j order by j.jobname;
$$;

-- Function privileges ---------------------------------------------------------------------

revoke execute on function
  public.track_paused_at(),
  public.last_open_date(public.occurrence_status, date, date),
  public.sync_today_occurrence(uuid, uuid, timestamptz),
  public.approve_locked(public.occurrences, public.occurrence_actor, timestamptz)
from public, anon, authenticated, service_role;

-- System jobs: callable only with the secret key (and by pg_cron, as the owner).
revoke execute on function
  public.system_approve_due(uuid, timestamptz),
  public.close_past_days(uuid, timestamptz),
  public.return_paused(uuid, timestamptz),
  public.generate_today(uuid, timestamptz),
  public.run_family_jobs(uuid, timestamptz),
  public.run_all_families(),
  public.cron_jobs()
from public, anon, authenticated;

grant execute on function
  public.system_approve_due(uuid, timestamptz),
  public.close_past_days(uuid, timestamptz),
  public.return_paused(uuid, timestamptz),
  public.generate_today(uuid, timestamptz),
  public.run_family_jobs(uuid, timestamptz),
  public.run_all_families(),
  public.cron_jobs()
to service_role;

revoke execute on function public.run_demo_jobs(timestamptz) from public, anon, service_role;
grant execute on function public.run_demo_jobs(timestamptz) to authenticated;
