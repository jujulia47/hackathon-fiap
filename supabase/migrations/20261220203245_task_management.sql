-- Task management: saving tasks and their status, today's occurrence that follows the task,
-- and the confirmation automation (release when the primary skill reaches independent,
-- restore when it leaves it). Same pattern as occurrence_actions and guardian_actions.

-- Table changes -----------------------------------------------------------------

-- Stable key of the default skills, used to pick the primary skill from the category.
alter table public.skills add column key text;

update public.skills
set key = case name
  when 'Cuidado comigo' then 'self_care'
  when 'Organização' then 'organization'
  when 'Casa e família' then 'home'
  when 'Escola e estudos' then 'school'
  when 'Tempo e rotina' then 'time'
  when 'Dinheiro' then 'money'
end
where family_id is null;

alter table public.skills
  add constraint skills_key_only_on_defaults check ((family_id is null) = (key is not null));

create unique index skills_default_key_idx on public.skills (key) where family_id is null;

-- Last guardian who changed the task. Null when the change came from the system.
alter table public.tasks
  add column updated_by uuid references public.profiles (id) on delete set null;

create index tasks_updated_by_idx on public.tasks (updated_by);

create or replace function public.ensure_task_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.assert_child_of_family(new.child_id, new.family_id);
  perform public.assert_profile_of_family(new.created_by, new.family_id, 'tasks.created_by');
  perform public.assert_profile_of_family(new.updated_by, new.family_id, 'tasks.updated_by');
  if new.choice_group_id is not null and not exists (
    select 1
    from public.choice_groups as g
    where g.id = new.choice_group_id
      and g.family_id = new.family_id
      and g.child_id = new.child_id
  ) then
    raise exception 'tasks.choice_group_id must reference a group of the same family and child'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger tasks_consistency on public.tasks;

create trigger tasks_consistency
before insert or update of family_id, child_id, created_by, updated_by, choice_group_id on public.tasks
for each row execute function public.ensure_task_consistency();

-- Internal helpers -----------------------------------------------------------------

-- The acting guardian, or not_found (no profile) / not_allowed_for_actor (a child).
create function public.require_guardian()
returns public.occurrence_actor
language plpgsql
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
begin
  if actor.profile_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if actor.kind <> 'guardian' then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  return actor;
end;
$$;

-- Locks a task of the actor's family, or raises not_found.
create function public.lock_task_for(target_id uuid, actor public.occurrence_actor)
returns public.tasks
language plpgsql
set search_path = ''
as $$
declare
  found_row public.tasks;
begin
  select t.* into found_row
  from public.tasks as t
  where t.id = target_id and t.family_id = actor.family_id
  for update;
  if found_row.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  return found_row;
end;
$$;

-- The task row with its steps (texts, in order) and skills, for the audit log and conflicts.
create function public.task_snapshot(task_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(t)
    || jsonb_build_object(
      'steps', coalesce(
        (select jsonb_agg(s.text order by s.position) from public.task_steps as s where s.task_id = t.id),
        '[]'
      ),
      'skills', coalesce(
        (
          select jsonb_agg(jsonb_build_object('skill_id', ts.skill_id, 'is_primary', ts.is_primary)
            order by ts.is_primary desc, ts.skill_id)
          from public.task_skills as ts
          where ts.task_id = t.id
        ),
        '[]'
      )
    )
  from public.tasks as t
  where t.id = $1;
$$;

-- Optimistic concurrency: the caller must send the version it read.
create function public.assert_task_version(target public.tasks, expected_version int)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if expected_version is null then
    perform public.raise_rule_error('invalid_input');
  end if;
  if expected_version <> target.version then
    perform public.raise_rule_error(
      'version_conflict',
      jsonb_build_object(
        'current_version', target.version,
        'updated_by', target.updated_by,
        'updated_by_name', (select p.display_name from public.profiles as p where p.id = target.updated_by),
        'updated_at', target.updated_at,
        'task', public.task_snapshot(target.id)
      )
    );
  end if;
end;
$$;

-- Today's occurrence ------------------------------------------------------------------

-- Keeps the occurrence of today (recurring task) or of the due date (one-off task) in step
-- with the task. Only occurrences still in todo change: a started, postponed or finished one
-- keeps what it had. Future days of recurring tasks are not stored; the day close creates them.
create function public.sync_today_occurrence(task_id uuid, actor_id uuid default null)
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
  today := (now() at time zone family_tz)::date;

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
  -- never postponed. Past days belong to the day close.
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
    set status = 'canceled', version = o.version + 1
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
  end if;
end;
$$;

-- Saving tasks ---------------------------------------------------------------------

-- Creates (no id) or updates (with id) a task, with its steps and skills.
-- Update needs expected_version; steps and skills are replaced.
create function public.save_task(task jsonb, expected_version int default null)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  existing public.tasks;
  draft public.tasks;
  saved public.tasks;
  before_snapshot jsonb;
  task_id uuid;
  child_mode public.child_mode;
  today date;
  steps_json jsonb;
  step_texts text[];
  skill_ids uuid[];
  primary_flags boolean[];
  skill_count int;
  released public.confirmation_released_by;
begin
  if jsonb_typeof(save_task.task) is distinct from 'object' then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- Fields. A value of the wrong type (bad uuid, date, time, number) is invalid_input.
  begin
    task_id := nullif(save_task.task ->> 'id', '')::uuid;
    draft.child_id := (save_task.task ->> 'child_id')::uuid;
    draft.title := btrim(coalesce(save_task.task ->> 'title', ''));
    draft.icon := btrim(coalesce(save_task.task ->> 'icon', ''));
    draft.category := (save_task.task ->> 'category')::public.task_category;
    draft.needs_confirmation := coalesce((save_task.task ->> 'needs_confirmation')::boolean, false);
    draft.crystals := coalesce((save_task.task ->> 'crystals')::int, 0);
    draft.timer_minutes := (save_task.task ->> 'timer_minutes')::int;
    draft.days_of_week := coalesce(
      (
        select array_agg(value::smallint order by ordinality)
        from jsonb_array_elements_text(coalesce(save_task.task -> 'days_of_week', '[]')) with ordinality
      ),
      '{}'
    );
    draft.time_of_day := (save_task.task ->> 'time_of_day')::time;
    draft.due_date := (save_task.task ->> 'due_date')::date;
    draft.choice_group_id := (save_task.task ->> 'choice_group_id')::uuid;
  exception when data_exception then
    perform public.raise_rule_error('invalid_input');
  end;

  if task_id is not null then
    existing := public.lock_task_for(task_id, actor);
    perform public.assert_task_version(existing, save_task.expected_version);
    if existing.status = 'canceled' then
      perform public.raise_rule_error('invalid_transition');
    end if;
    -- The child of a task does not change: a new child means a new task.
    if draft.child_id is distinct from existing.child_id then
      perform public.raise_rule_error('invalid_input');
    end if;
  end if;

  select d.mode into child_mode
  from public.profiles as p
  join public.child_details as d on d.profile_id = p.id
  where p.id = draft.child_id and p.family_id = actor.family_id and p.kind = 'child';

  today := (now() at time zone public.family_timezone(actor.family_id))::date;

  if child_mode is null
    or char_length(draft.title) not between 1 and 80
    or draft.icon = ''
    or draft.category is null
    or draft.time_of_day is null
    or draft.crystals not between 0 and 1000
    -- A new or moved due date cannot be in the past.
    or (
      draft.due_date is not null
      and draft.due_date < today
      and draft.due_date is distinct from existing.due_date
    ) then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- Steps: up to 10 texts, each 1 to 120 characters after trimming.
  steps_json := save_task.task -> 'steps';
  if steps_json is null or jsonb_typeof(steps_json) = 'null' then
    steps_json := '[]';
  end if;
  if jsonb_typeof(steps_json) <> 'array'
    or exists (select 1 from jsonb_array_elements(steps_json) as e where jsonb_typeof(e) <> 'string') then
    perform public.raise_rule_error('invalid_input');
  end if;
  step_texts := array(
    select btrim(e.value #>> '{}')
    from jsonb_array_elements(steps_json) with ordinality as e (value, ordinality)
    order by e.ordinality
  );
  if cardinality(step_texts) > 10
    or exists (select 1 from unnest(step_texts) as s where char_length(s) not between 1 and 120) then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- Skills: from the JSON, or the default skill of the category as the only (primary) one.
  if save_task.task ? 'skills' and jsonb_typeof(save_task.task -> 'skills') <> 'null' then
    if jsonb_typeof(save_task.task -> 'skills') <> 'array' then
      perform public.raise_rule_error('invalid_input');
    end if;
    begin
      select
        array_agg((e.value ->> 'skill_id')::uuid order by e.ordinality),
        array_agg(coalesce((e.value ->> 'is_primary')::boolean, false) order by e.ordinality)
      into skill_ids, primary_flags
      from jsonb_array_elements(save_task.task -> 'skills') with ordinality as e (value, ordinality);
    exception when data_exception then
      perform public.raise_rule_error('invalid_input');
    end;
  else
    skill_ids := array(
      select s.id
      from public.skills as s
      where s.family_id is null
        and s.key = case draft.category
          when 'home' then 'home'
          when 'family' then 'home'
          when 'school' then 'school'
          when 'self_care' then 'self_care'
          when 'leisure' then 'time'
        end
    );
    primary_flags := array[true];
  end if;

  skill_count := coalesce(cardinality(skill_ids), 0);
  if skill_count not between 1 and 3
    or array_position(skill_ids, null) is not null
    or (select count(distinct s) from unnest(skill_ids) as s) <> skill_count
    or (select count(*) from unnest(primary_flags) as f where f) <> 1
    -- Each skill is a default one or of the family, and applies to the child's mode.
    or exists (
      select 1
      from unnest(skill_ids) as wanted (id)
      where not exists (
        select 1
        from public.skills as s
        where s.id = wanted.id
          and (s.family_id is null or s.family_id = actor.family_id)
          and child_mode = any (s.modes)
      )
    ) then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- The row. Table checks (one-off or recurring, days, timer) become invalid_input too.
  begin
    if existing.id is null then
      insert into public.tasks (
        family_id, child_id, title, icon, category, needs_confirmation, crystals, timer_minutes,
        days_of_week, time_of_day, due_date, choice_group_id, created_by, updated_by
      )
      values (
        actor.family_id, draft.child_id, draft.title, draft.icon, draft.category,
        draft.needs_confirmation, draft.crystals, draft.timer_minutes, draft.days_of_week,
        draft.time_of_day, draft.due_date, draft.choice_group_id, actor.profile_id, actor.profile_id
      )
      returning * into saved;
    else
      before_snapshot := public.task_snapshot(existing.id);
      -- Turning confirmation off by hand is a release by the guardians; turning it on clears it.
      released := case
        when existing.needs_confirmation and not draft.needs_confirmation then 'guardians'
        when draft.needs_confirmation then null
        else existing.confirmation_released_by
      end;
      update public.tasks as t
      set title = draft.title,
          icon = draft.icon,
          category = draft.category,
          needs_confirmation = draft.needs_confirmation,
          confirmation_released_by = released,
          crystals = draft.crystals,
          timer_minutes = draft.timer_minutes,
          days_of_week = draft.days_of_week,
          time_of_day = draft.time_of_day,
          due_date = draft.due_date,
          choice_group_id = draft.choice_group_id,
          version = t.version + 1,
          updated_by = actor.profile_id
      where t.id = existing.id
      returning t.* into saved;
    end if;
  exception when check_violation or foreign_key_violation or not_null_violation then
    perform public.raise_rule_error('invalid_input');
  end;

  delete from public.task_steps as s where s.task_id = saved.id;
  insert into public.task_steps (task_id, position, text)
  select saved.id, (u.ordinality - 1)::smallint, u.value
  from unnest(step_texts) with ordinality as u (value, ordinality);

  delete from public.task_skills as ts where ts.task_id = saved.id;
  insert into public.task_skills (task_id, skill_id, is_primary)
  select saved.id, u.skill_id, u.is_primary
  from unnest(skill_ids, primary_flags) as u (skill_id, is_primary);

  -- Every skill in use is active for the child.
  insert into public.child_skills (child_id, skill_id)
  select saved.child_id, s
  from unnest(skill_ids) as s
  on conflict (child_id, skill_id) do update
  set active = true
  where not public.child_skills.active;

  if existing.id is not null and existing.needs_confirmation and not saved.needs_confirmation then
    perform public.award_badge(saved.child_id, 'trust');
  end if;

  perform public.write_audit(
    saved.family_id, actor.profile_id,
    case when existing.id is null then 'create_task' else 'update_task' end,
    'task', saved.id, before_snapshot, public.task_snapshot(saved.id)
  );
  perform public.sync_today_occurrence(saved.id, actor.profile_id);
  return saved;
end;
$$;

-- Changes the task status. canceled is final.
create function public.set_task_status(
  task_id uuid,
  status public.task_status,
  expected_version int
)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  existing public.tasks;
  saved public.tasks;
begin
  existing := public.lock_task_for(set_task_status.task_id, actor);
  perform public.assert_task_version(existing, set_task_status.expected_version);
  if existing.status = 'canceled' then
    perform public.raise_rule_error('invalid_transition');
  end if;
  if existing.status = set_task_status.status then
    return existing;
  end if;

  update public.tasks as t
  set status = set_task_status.status, version = t.version + 1, updated_by = actor.profile_id
  where t.id = existing.id
  returning t.* into saved;

  perform public.write_audit(
    saved.family_id, actor.profile_id, 'set_task_status', 'task', saved.id,
    to_jsonb(existing), to_jsonb(saved)
  );
  perform public.sync_today_occurrence(saved.id, actor.profile_id);
  return saved;
end;
$$;

-- Confirmation automation -------------------------------------------------------------

-- A suggestion alert, unless the same kind already exists for the task since the last level change.
create function public.suggest_once(
  target public.tasks,
  kind public.alert_kind,
  skill_id uuid,
  since timestamptz
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.alerts as a
    where a.kind = suggest_once.kind
      and a.task_id = target.id
      and a.created_at >= since
  ) then
    perform public.create_alert(
      target.family_id, kind, target.child_id, null, target.id,
      jsonb_build_object('skill_id', skill_id)
    );
  end if;
end;
$$;

-- Runs when the child's level in a skill changes, for the child's active tasks whose primary
-- skill it is. Reaching independent releases confirmation (auto_release_confirmation) or
-- suggests it; leaving independent restores what the app or a suggestion released, and
-- suggests restoring what the guardians released. Tasks created without confirmation stay.
create function public.apply_confirmation_automation(
  child_id uuid,
  skill_id uuid,
  old_level public.skill_level,
  new_level public.skill_level
)
returns void
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  reached_top boolean := new_level = 'independent' and old_level <> 'independent';
  left_top boolean := old_level = 'independent' and new_level <> 'independent';
  changed_at timestamptz;
  auto_release boolean;
  target public.tasks;
  before_snapshot jsonb;
begin
  if not reached_top and not left_top then
    return;
  end if;

  select cs.level_changed_at into changed_at
  from public.child_skills as cs
  where cs.child_id = apply_confirmation_automation.child_id
    and cs.skill_id = apply_confirmation_automation.skill_id;
  select d.auto_release_confirmation into auto_release
  from public.child_details as d
  where d.profile_id = apply_confirmation_automation.child_id;

  for target in
    select t.*
    from public.tasks as t
    join public.task_skills as ts on ts.task_id = t.id and ts.is_primary
    where t.child_id = apply_confirmation_automation.child_id
      and ts.skill_id = apply_confirmation_automation.skill_id
      and t.status = 'active'
    order by t.created_at
    for update of t
  loop
    if reached_top and target.needs_confirmation then
      if auto_release then
        before_snapshot := public.task_snapshot(target.id);
        update public.tasks as t
        set needs_confirmation = false,
            confirmation_released_by = 'app',
            version = t.version + 1,
            updated_by = null
        where t.id = target.id;
        perform public.award_badge(target.child_id, 'trust');
        perform public.create_alert(
          target.family_id, 'confirmation_released', target.child_id, null, target.id,
          jsonb_build_object('skill_id', apply_confirmation_automation.skill_id)
        );
        perform public.write_audit(
          target.family_id, null, 'release_confirmation', 'task', target.id,
          before_snapshot, public.task_snapshot(target.id)
        );
        perform public.sync_today_occurrence(target.id);
      else
        perform public.suggest_once(
          target, 'confirmation_release_suggested', apply_confirmation_automation.skill_id, changed_at
        );
      end if;
    elsif left_top and not target.needs_confirmation then
      if target.confirmation_released_by in ('app', 'suggestion') then
        before_snapshot := public.task_snapshot(target.id);
        update public.tasks as t
        set needs_confirmation = true,
            confirmation_released_by = null,
            version = t.version + 1,
            updated_by = null
        where t.id = target.id;
        perform public.create_alert(
          target.family_id, 'confirmation_restored', target.child_id, null, target.id,
          jsonb_build_object('skill_id', apply_confirmation_automation.skill_id)
        );
        perform public.write_audit(
          target.family_id, null, 'restore_confirmation', 'task', target.id,
          before_snapshot, public.task_snapshot(target.id)
        );
        perform public.sync_today_occurrence(target.id);
      elsif target.confirmation_released_by = 'guardians' then
        perform public.suggest_once(
          target, 'confirmation_restore_suggested', apply_confirmation_automation.skill_id, changed_at
        );
      end if;
    end if;
  end loop;
end;
$$;

-- Same as in guardian_actions, plus the confirmation automation after each level change.
create or replace function public.recalculate_skill_levels(occurrence_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  target public.occurrences;
  skill record;
  levels public.skill_level[] := enum_range(null::public.skill_level);
  old_level public.skill_level;
  new_level public.skill_level;
  moved_up boolean := false;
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
    continue when new_level = old_level;

    update public.child_skills as cs
    set level = new_level, level_changed_at = now()
    where cs.child_id = target.child_id and cs.skill_id = skill.skill_id;

    if array_position(levels, new_level) > array_position(levels, old_level) then
      moved_up := true;
      perform public.create_alert(
        target.family_id, 'level_up', target.child_id, target.id, target.task_id,
        jsonb_build_object('skill_id', skill.skill_id, 'from', old_level, 'to', new_level)
      );
      if new_level = 'with_reminder' then
        perform public.award_badge(target.child_id, 'path_opened', skill.skill_id);
      elsif new_level = 'independent' then
        perform public.award_badge(target.child_id, 'on_my_own', skill.skill_id);
      end if;
    else
      perform public.create_alert(
        target.family_id, 'level_down', target.child_id, target.id, target.task_id,
        jsonb_build_object('skill_id', skill.skill_id, 'from', old_level, 'to', new_level)
      );
    end if;

    perform public.apply_confirmation_automation(target.child_id, skill.skill_id, old_level, new_level);
  end loop;

  if moved_up
    and exists (
      select 1 from public.child_skills as cs
      where cs.child_id = target.child_id and cs.active
    )
    and not exists (
      select 1 from public.child_skills as cs
      where cs.child_id = target.child_id and cs.active and cs.level <> 'independent'
    ) then
    perform public.award_badge(target.child_id, 'map_revealed');
  end if;
end;
$$;

-- A guardian accepts the suggestion to release confirmation: the task must still need it and
-- its primary skill must be at independent.
create function public.accept_confirmation_release(task_id uuid)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  existing public.tasks;
  saved public.tasks;
  before_snapshot jsonb;
begin
  existing := public.lock_task_for(accept_confirmation_release.task_id, actor);
  if existing.status = 'canceled'
    or not existing.needs_confirmation
    or not exists (
      select 1
      from public.task_skills as ts
      join public.child_skills as cs on cs.skill_id = ts.skill_id and cs.child_id = existing.child_id
      where ts.task_id = existing.id and ts.is_primary and cs.level = 'independent'
    ) then
    perform public.raise_rule_error('invalid_transition');
  end if;

  before_snapshot := public.task_snapshot(existing.id);
  update public.tasks as t
  set needs_confirmation = false,
      confirmation_released_by = 'suggestion',
      version = t.version + 1,
      updated_by = actor.profile_id
  where t.id = existing.id
  returning t.* into saved;

  perform public.award_badge(saved.child_id, 'trust');
  perform public.write_audit(
    saved.family_id, actor.profile_id, 'accept_confirmation_release', 'task', saved.id,
    before_snapshot, public.task_snapshot(saved.id)
  );
  perform public.sync_today_occurrence(saved.id, actor.profile_id);
  return saved;
end;
$$;

-- Function privileges -------------------------------------------------------------------

revoke execute on function
  public.require_guardian(),
  public.lock_task_for(uuid, public.occurrence_actor),
  public.task_snapshot(uuid),
  public.assert_task_version(public.tasks, int),
  public.sync_today_occurrence(uuid, uuid),
  public.suggest_once(public.tasks, public.alert_kind, uuid, timestamptz),
  public.apply_confirmation_automation(uuid, uuid, public.skill_level, public.skill_level)
from public, anon, authenticated, service_role;

revoke execute on function
  public.save_task(jsonb, int),
  public.set_task_status(uuid, public.task_status, int),
  public.accept_confirmation_release(uuid)
from public, anon, service_role;

grant execute on function
  public.save_task(jsonb, int),
  public.set_task_status(uuid, public.task_status, int),
  public.accept_confirmation_release(uuid)
to authenticated;
