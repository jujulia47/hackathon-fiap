-- Occurrence actions: the functions the apps call to move an occurrence, the audit log they
-- write, and the settling of a done occurrence (mark, crystals, footprints and skill level).
-- The rules match packages/core (tasks/occurrence-status, tasks/postpone-policy, tasks/mark,
-- skills/skill-level): same action names, same error codes, same numbers.
--
-- Errors: every rule error is raised with SQLSTATE RL001 and the error code as the message:
-- not_found, invalid_transition, not_allowed_for_actor, postpone_limit_reached,
-- correction_window_closed, too_early_for_auto_approval and invalid_input.

-- Audit log -----------------------------------------------------------------

-- Append only, like the ledger. Only the owner (the functions below) writes it.
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  -- Null means the system. No action on delete, like ledger_entries.author_id.
  actor_id uuid references public.profiles (id),
  -- The core action name (start, postpone...) or the function's own name.
  action text not null,
  -- Table of the changed row, in the singular: occurrence, help_request.
  entity text not null,
  entity_id uuid not null,
  before jsonb,
  after jsonb,
  -- The entry that undid this one, set by the undo function.
  undone_by uuid references public.audit_log (id),
  created_at timestamptz not null default now()
);

create index audit_log_family_id_idx on public.audit_log (family_id, created_at);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);
create index audit_log_actor_id_idx on public.audit_log (actor_id);
create index audit_log_undone_by_idx on public.audit_log (undone_by);

revoke all on public.audit_log from anon, authenticated;
revoke update, delete, truncate on public.audit_log from service_role;
grant select on public.audit_log to authenticated;

alter table public.audit_log enable row level security;

create policy "audit_log: guardians read the log of their family"
on public.audit_log
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

-- Rule numbers ----------------------------------------------------------------

-- Same values and keys as DEFAULT_RULES_CONFIG in packages/core/src/rules-config.ts.
-- A test compares the two.
create function public.rules_config()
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
    'skillLevelDownShare', 0.6
  );
$$;

-- Internal helpers ------------------------------------------------------------

create function public.raise_rule_error(code text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = 'RL001', message = code;
end;
$$;

-- Who is acting. A null profile_id means the system.
create type public.occurrence_actor as (
  profile_id uuid,
  family_id uuid,
  kind public.profile_kind,
  mode public.child_mode
);

create function public.current_actor()
returns public.occurrence_actor
language sql
stable
set search_path = ''
as $$
  select p.id, p.family_id, p.kind, d.mode
  from public.current_profile() as p
  left join public.child_details as d on d.profile_id = p.id;
$$;

create function public.write_audit(
  family_id uuid,
  actor_id uuid,
  action text,
  entity text,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb
)
returns uuid
language sql
set search_path = ''
as $$
  insert into public.audit_log (family_id, actor_id, action, entity, entity_id, before, after)
  values ($1, $2, $3, $4, $5, $6, $7)
  returning id;
$$;

create function public.family_timezone(family_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select f.timezone from public.families as f where f.id = $1;
$$;

-- Locks the occurrence the actor can see, or raises not_found. A guardian sees the whole
-- family, a child only their own occurrences, as in the RLS policies.
create function public.lock_occurrence_for(target_id uuid, actor public.occurrence_actor)
returns public.occurrences
language plpgsql
set search_path = ''
as $$
declare
  found_row public.occurrences;
begin
  if actor.profile_id is not null then
    select o.* into found_row
    from public.occurrences as o
    where o.id = target_id
      and (
        (actor.kind = 'guardian' and o.family_id = actor.family_id)
        or (actor.kind = 'child' and o.child_id = actor.profile_id)
      )
    for update;
  end if;
  if found_row.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  return found_row;
end;
$$;

-- Status and actor rules of every action, in the order of applyTransition in the core:
-- first the status (invalid_transition), then the actor (not_allowed_for_actor).
-- mark_step and request_help are not core transitions; they follow the same checks.
create function public.assert_transition(
  current_status public.occurrence_status,
  action text,
  actor public.occurrence_actor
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
    when 'expire' then allowed_from := '{todo,paused,in_review}'; allowed := is_system;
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
end;
$$;

-- markFor in the core: helped > reminded > independent. Only the child's postpones count.
create function public.occurrence_mark_for(target public.occurrences)
returns public.occurrence_mark
language sql
stable
set search_path = ''
as $$
  select (
    case
      when exists (select 1 from public.help_requests as h where h.occurrence_id = target.id)
        then 'helped'
      when target.child_postpone_count > 0
        or target.reminders_sent >= (public.rules_config() ->> 'remindersForRemindedMark')::int
        or target.revision_count > 0
        then 'reminded'
      else 'independent'
    end
  )::public.occurrence_mark;
$$;

-- nextSkillLevel in the core. History: active footprints of done occurrences and the not_done
-- occurrences of tasks with the skill, most recent first. Canceled ones never enter.
create function public.next_skill_level(
  child_id uuid,
  skill_id uuid,
  current_level public.skill_level
)
returns public.skill_level
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  config jsonb := public.rules_config();
  window_weight numeric := (config ->> 'skillWindowWeight')::numeric;
  primary_weight numeric := (config #>> '{skillWeight,primary}')::numeric;
  secondary_weight numeric := (config #>> '{skillWeight,secondary}')::numeric;
  levels public.skill_level[] := enum_range(null::public.skill_level);
  current_rank int := array_position(levels, current_level);
  total numeric := 0;
  up_weight numeric := 0;
  not_done_weight numeric := 0;
  entry record;
begin
  for entry in
    select history.result, history.weight
    from (
      select f.mark::text as result, f.weight, o.day, o.scheduled_at, o.id
      from public.footprints as f
      join public.occurrences as o on o.id = f.occurrence_id
      where f.child_id = next_skill_level.child_id
        and f.skill_id = next_skill_level.skill_id
        and f.removed_at is null
        and o.status = 'done'
      union all
      select
        'not_done',
        case when ts.is_primary then primary_weight else secondary_weight end,
        o.day,
        o.scheduled_at,
        o.id
      from public.occurrences as o
      join public.task_skills as ts on ts.task_id = o.task_id
      where o.child_id = next_skill_level.child_id
        and ts.skill_id = next_skill_level.skill_id
        and o.status = 'not_done'
    ) as history
    order by history.day desc, history.scheduled_at desc, history.id desc
  loop
    total := total + entry.weight;
    if entry.result = 'not_done' then
      not_done_weight := not_done_weight + entry.weight;
    elsif array_position(
      levels,
      (case entry.result
        when 'helped' then 'with_help'
        when 'reminded' then 'with_reminder'
        else 'independent'
      end)::public.skill_level
    ) > current_rank then
      up_weight := up_weight + entry.weight;
    end if;
    exit when total >= window_weight;
  end loop;

  -- Without a full window the level does not change.
  if total < window_weight then
    return current_level;
  end if;
  -- Moving down wins over moving up. One level at a time.
  if current_rank > 1
    and not_done_weight >= (config ->> 'skillLevelDownShare')::numeric * total then
    return levels[current_rank - 1];
  end if;
  if current_rank < array_length(levels, 1)
    and up_weight >= (config ->> 'skillLevelUpShare')::numeric * total then
    return levels[current_rank + 1];
  end if;
  return current_level;
end;
$$;

-- Recalculates the child's level in every skill of the occurrence's task, creating the
-- child_skills row when missing. Used by settle_occurrence, skip_today and the day close.
create function public.recalculate_skill_levels(occurrence_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  target public.occurrences;
  skill record;
  old_level public.skill_level;
  new_level public.skill_level;
begin
  select o.* into target from public.occurrences as o where o.id = recalculate_skill_levels.occurrence_id;

  for skill in
    select ts.skill_id from public.task_skills as ts where ts.task_id = target.task_id
  loop
    insert into public.child_skills (child_id, skill_id)
    values (target.child_id, skill.skill_id)
    on conflict do nothing;

    select cs.level into old_level
    from public.child_skills as cs
    where cs.child_id = target.child_id and cs.skill_id = skill.skill_id
    for update;

    new_level := public.next_skill_level(target.child_id, skill.skill_id, old_level);
    if new_level <> old_level then
      update public.child_skills as cs
      set level = new_level, level_changed_at = now()
      where cs.child_id = target.child_id and cs.skill_id = skill.skill_id;
    end if;
  end loop;
end;
$$;

-- Turns the occurrence into done and gives what it earned: mark, crystals, footprints and
-- skill levels. Called in the same transaction by complete_occurrence (no confirmation) and,
-- in the next migration, by the approval. A second call changes nothing: the status check
-- returns early, and the unique credit and active footprint indexes back it up.
create function public.settle_occurrence(occurrence_id uuid)
returns public.occurrences
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  config jsonb := public.rules_config();
  target public.occurrences;
begin
  select o.* into target
  from public.occurrences as o
  where o.id = settle_occurrence.occurrence_id
  for update;

  if target.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if target.status = 'done' then
    return target;
  end if;

  update public.occurrences as o
  set status = 'done',
      done_at = now(),
      mark = public.occurrence_mark_for(target),
      version = o.version + 1
  where o.id = target.id
  returning o.* into target;

  if target.crystals > 0 then
    insert into public.ledger_entries (
      family_id, child_id, amount, kind, occurrence_id, occurrence_cycle, idempotency_key
    )
    values (
      target.family_id,
      target.child_id,
      target.crystals,
      'credit',
      target.id,
      target.correction_count,
      format('credit:%s:%s', target.id, target.correction_count)
    )
    on conflict (occurrence_id, occurrence_cycle) where kind = 'credit' do nothing;
  end if;

  insert into public.footprints (family_id, occurrence_id, child_id, skill_id, mark, weight)
  select
    target.family_id,
    target.id,
    target.child_id,
    ts.skill_id,
    target.mark,
    case
      when ts.is_primary then (config #>> '{skillWeight,primary}')::numeric
      else (config #>> '{skillWeight,secondary}')::numeric
    end
  from public.task_skills as ts
  where ts.task_id = target.task_id
  on conflict (occurrence_id, skill_id) where removed_at is null do nothing;

  perform public.recalculate_skill_levels(target.id);

  -- Next migration: badges, guardian alerts and the return of confirmation go here.

  return target;
end;
$$;

-- Moves the occurrence to a new status with no other change, for the actions that only do that.
create function public.move_occurrence(
  target_id uuid,
  action text,
  new_status public.occurrence_status
)
returns public.occurrences
language plpgsql
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
begin
  before_row := public.lock_occurrence_for(target_id, actor);
  perform public.assert_transition(before_row.status, action, actor);

  update public.occurrences as o
  set status = new_status, version = o.version + 1
  where o.id = before_row.id
  returning o.* into after_row;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, action, 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- Child actions -----------------------------------------------------------------

create function public.start_occurrence(occurrence_id uuid)
returns public.occurrences
language sql
security definer
set search_path = ''
as $$
  select public.move_occurrence(occurrence_id, 'start', 'in_progress');
$$;

create function public.pause_occurrence(occurrence_id uuid)
returns public.occurrences
language sql
security definer
set search_path = ''
as $$
  select public.move_occurrence(occurrence_id, 'pause', 'paused');
$$;

create function public.resume_occurrence(occurrence_id uuid)
returns public.occurrences
language sql
security definer
set search_path = ''
as $$
  select public.move_occurrence(occurrence_id, 'resume', 'in_progress');
$$;

create function public.adjust_occurrence(occurrence_id uuid)
returns public.occurrences
language sql
security definer
set search_path = ''
as $$
  select public.move_occurrence(occurrence_id, 'adjust', 'in_progress');
$$;

create function public.complete_occurrence(occurrence_id uuid)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
begin
  before_row := public.lock_occurrence_for(complete_occurrence.occurrence_id, actor);
  perform public.assert_transition(before_row.status, 'complete', actor);

  if before_row.needs_confirmation then
    update public.occurrences as o
    set status = 'awaiting_confirmation',
        awaiting_confirmation_since = now(),
        version = o.version + 1
    where o.id = before_row.id
    returning o.* into after_row;
  else
    after_row := public.settle_occurrence(before_row.id);
  end if;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'complete', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- The child (within the daily limit) or a guardian (never counted) moves the occurrence to a
-- later time. Recurring task: same local day as the occurrence. One-off task: until the end of
-- its due date, with no daily limit before the due date.
create function public.postpone_occurrence(occurrence_id uuid, new_time timestamptz)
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
begin
  before_row := public.lock_occurrence_for(postpone_occurrence.occurrence_id, actor);
  perform public.assert_transition(before_row.status, 'postpone', actor);

  is_child := actor.kind = 'child';
  family_tz := public.family_timezone(before_row.family_id);
  today := (now() at time zone family_tz)::date;
  new_day := (postpone_occurrence.new_time at time zone family_tz)::date;
  select t.due_date into task_due_date from public.tasks as t where t.id = before_row.task_id;

  -- checkPostpone in the core. The day's count comes from the audit log, so it is the same
  -- for recurring and one-off tasks.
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

  if postpone_occurrence.new_time <= now()
    or (task_due_date is null and new_day <> before_row.day)
    or (task_due_date is not null and new_day > task_due_date) then
    perform public.raise_rule_error('invalid_input');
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

-- A teen skips today's occurrence. It counts as not_done for the skill level.
create function public.skip_today(occurrence_id uuid, reason text default null)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
begin
  before_row := public.lock_occurrence_for(skip_today.occurrence_id, actor);
  perform public.assert_transition(before_row.status, 'skip_today', actor);

  update public.occurrences as o
  set status = 'not_done', version = o.version + 1
  where o.id = before_row.id
  returning o.* into after_row;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'skip_today', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row) || jsonb_build_object('reason', skip_today.reason)
  );
  perform public.recalculate_skill_levels(after_row.id);
  return after_row;
end;
$$;

-- Marks or unmarks a step as done. Positions stay sorted and without repeats.
create function public.mark_step(occurrence_id uuid, step_position smallint, done boolean)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
begin
  before_row := public.lock_occurrence_for(mark_step.occurrence_id, actor);
  perform public.assert_transition(before_row.status, 'mark_step', actor);

  if not exists (
    select 1
    from public.task_steps as s
    where s.task_id = before_row.task_id and s.position = mark_step.step_position
  ) then
    perform public.raise_rule_error('invalid_input');
  end if;

  update public.occurrences as o
  set completed_step_positions = case
        when mark_step.done then (
          select array_agg(distinct p order by p)
          from unnest(array_append(o.completed_step_positions, mark_step.step_position)) as p
        )
        else array_remove(o.completed_step_positions, mark_step.step_position)
      end,
      version = o.version + 1
  where o.id = before_row.id
  returning o.* into after_row;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'mark_step', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- The child asks for help, optionally on a step. The occurrence keeps its status.
create function public.request_help(occurrence_id uuid, step_position smallint default null)
returns public.help_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  target public.occurrences;
  created public.help_requests;
begin
  target := public.lock_occurrence_for(request_help.occurrence_id, actor);
  perform public.assert_transition(target.status, 'request_help', actor);

  if request_help.step_position is not null and not exists (
    select 1
    from public.task_steps as s
    where s.task_id = target.task_id and s.position = request_help.step_position
  ) then
    perform public.raise_rule_error('invalid_input');
  end if;

  insert into public.help_requests (occurrence_id, step_position)
  values (target.id, request_help.step_position)
  returning * into created;

  perform public.write_audit(
    target.family_id, actor.profile_id, 'request_help', 'help_request', created.id,
    null, to_jsonb(created)
  );
  return created;
end;
$$;

-- Guardian actions ----------------------------------------------------------------

-- Attends a help request once. A later call returns the first attendance, without error.
create function public.attend_help_request(help_request_id uuid)
returns public.help_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.help_requests;
  after_row public.help_requests;
  occurrence_family uuid;
begin
  if actor.profile_id is not null then
    select h.* into before_row
    from public.help_requests as h
    join public.occurrences as o on o.id = h.occurrence_id
    where h.id = attend_help_request.help_request_id
      and (
        (actor.kind = 'guardian' and o.family_id = actor.family_id)
        or (actor.kind = 'child' and o.child_id = actor.profile_id)
      )
    for update of h;
  end if;
  if before_row.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if actor.kind <> 'guardian' then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  if before_row.attended_at is not null then
    return before_row;
  end if;
  select o.family_id into occurrence_family
  from public.occurrences as o
  where o.id = before_row.occurrence_id;

  update public.help_requests as h
  set attended_by = actor.profile_id, attended_at = now()
  where h.id = before_row.id
  returning h.* into after_row;

  perform public.write_audit(
    occurrence_family, actor.profile_id, 'attend_help_request', 'help_request', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- Function privileges -----------------------------------------------------------------
-- Supabase grants execute on new functions to anon, authenticated and service_role.
-- Internal helpers: nobody. Public actions: authenticated only.

revoke execute on function
  public.raise_rule_error(text),
  public.current_actor(),
  public.write_audit(uuid, uuid, text, text, uuid, jsonb, jsonb),
  public.family_timezone(uuid),
  public.lock_occurrence_for(uuid, public.occurrence_actor),
  public.assert_transition(public.occurrence_status, text, public.occurrence_actor),
  public.occurrence_mark_for(public.occurrences),
  public.next_skill_level(uuid, uuid, public.skill_level),
  public.recalculate_skill_levels(uuid),
  public.settle_occurrence(uuid),
  public.move_occurrence(uuid, text, public.occurrence_status)
from public, anon, authenticated, service_role;

revoke execute on function
  public.rules_config(),
  public.start_occurrence(uuid),
  public.pause_occurrence(uuid),
  public.resume_occurrence(uuid),
  public.adjust_occurrence(uuid),
  public.complete_occurrence(uuid),
  public.postpone_occurrence(uuid, timestamptz),
  public.skip_today(uuid, text),
  public.mark_step(uuid, smallint, boolean),
  public.request_help(uuid, smallint),
  public.attend_help_request(uuid)
from public, anon, service_role;

grant execute on function
  public.rules_config(),
  public.start_occurrence(uuid),
  public.pause_occurrence(uuid),
  public.resume_occurrence(uuid),
  public.adjust_occurrence(uuid),
  public.complete_occurrence(uuid),
  public.postpone_occurrence(uuid, timestamptz),
  public.skip_today(uuid, text),
  public.mark_step(uuid, smallint, boolean),
  public.request_help(uuid, smallint),
  public.attend_help_request(uuid)
to authenticated;
