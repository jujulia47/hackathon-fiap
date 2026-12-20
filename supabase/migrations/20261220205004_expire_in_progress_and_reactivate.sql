-- Core and database give the same result:
-- 1. expire also takes in_progress: an occurrence still in progress when its day ends becomes
--    not_done. Its open help requests stay as they are. awaiting_confirmation still does not
--    expire: the automatic approval takes care of it.
-- 2. reactivate (canceled -> todo, system only, only with canceled_reason 'task_changed') is a
--    real transition, checked by assert_transition in sync_today_occurrence.

-- Transition table ------------------------------------------------------------------------

-- Same as in occurrence_actions, plus in_progress in expire and the reactivate action, which
-- needs the occurrence's canceled_reason. Checks run in the core's order: status, actor, then
-- the reason.
drop function public.assert_transition(public.occurrence_status, text, public.occurrence_actor);

create function public.assert_transition(
  current_status public.occurrence_status,
  action text,
  actor public.occurrence_actor,
  canceled_reason text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  is_child boolean := coalesce(actor.kind = 'child', false);
  is_teen boolean := coalesce(actor.kind = 'child' and actor.mode = 'teen', false);
  is_guardian boolean := coalesce(actor.kind = 'guardian', false);
  is_system boolean := actor.profile_id is null;
  allowed_from public.occurrence_status[];
  allowed boolean;
begin
  case action
    when 'start' then allowed_from := '{todo}'; allowed := is_child;
    when 'pause' then allowed_from := '{in_progress}'; allowed := is_child;
    when 'resume' then allowed_from := '{paused}'; allowed := is_child;
    when 'complete' then allowed_from := '{in_progress}'; allowed := is_child;
    when 'postpone' then allowed_from := '{todo,paused}'; allowed := is_child or is_guardian;
    when 'skip_today' then allowed_from := '{todo}'; allowed := is_teen;
    when 'approve' then allowed_from := '{awaiting_confirmation}'; allowed := is_guardian or is_system;
    when 'request_revision' then allowed_from := '{awaiting_confirmation}'; allowed := is_guardian;
    when 'adjust' then allowed_from := '{in_review}'; allowed := is_child;
    when 'correct' then allowed_from := '{done}'; allowed := is_guardian;
    when 'cancel' then
      allowed_from := '{todo,in_progress,paused,awaiting_confirmation,in_review}';
      allowed := is_guardian;
    when 'return_to_todo' then allowed_from := '{paused}'; allowed := is_system;
    when 'expire' then allowed_from := '{todo,in_progress,paused,in_review}'; allowed := is_system;
    when 'reactivate' then allowed_from := '{canceled}'; allowed := is_system;
    when 'mark_step' then allowed_from := '{in_progress,paused}'; allowed := is_child;
    when 'request_help' then allowed_from := '{in_progress}'; allowed := is_child;
    else raise exception 'unknown occurrence action: %', action;
  end case;

  if not current_status = any (allowed_from) then
    perform public.raise_rule_error('invalid_transition');
  end if;
  if not allowed then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  if action = 'reactivate' and canceled_reason is distinct from 'task_changed' then
    perform public.raise_rule_error('invalid_transition');
  end if;
end;
$$;

-- lastOpenDate --------------------------------------------------------------------------

-- lastOpenDate in the core: todo, in_progress and paused stay open until the end of their day,
-- in_review until the end of the day after the review started. Null for statuses that do not
-- expire.
create or replace function public.last_open_date(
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
    when status in ('todo', 'in_progress', 'paused') then day
    when status = 'in_review' then coalesce(review_started_on, day) + 1
  end;
$$;

-- Closing past days, now with in_progress -------------------------------------------------

-- Expires what stayed open past its last day (lastOpenDate): todo, in_progress and paused of
-- earlier days, in_review whose next day already ended. Each one creates the not_done alert and
-- counts for the skill level. Help requests are left as they are. Returns how many it closed.
create or replace function public.close_past_days(family_id uuid, as_of timestamptz)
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
      and o.status in ('todo', 'in_progress', 'paused', 'in_review')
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

-- Today's occurrence: reactivation through the transition table ---------------------------

create or replace function public.sync_today_occurrence(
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
    -- The task is due again the same day: the system reactivates the occurrence with the
    -- task's values. One canceled by a guardian (no reason) stays canceled.
    perform public.assert_transition(
      occurrence.status, 'reactivate', row(null, null, null, null)::public.occurrence_actor,
      occurrence.canceled_reason
    );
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

-- Function privileges ---------------------------------------------------------------------

revoke execute on function
  public.assert_transition(public.occurrence_status, text, public.occurrence_actor, text)
from public, anon, authenticated, service_role;
