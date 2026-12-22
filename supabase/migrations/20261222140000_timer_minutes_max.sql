-- Longest suggested time of a task: timerMinutesMax in rules_config() (ADR-016), checked by
-- save_task. The rest of both functions is unchanged; same signatures, so the grants stay.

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
    'timerMinutesMax', 180
  );
$$;

create or replace function public.save_task(task jsonb, expected_version int default null)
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
  config jsonb := public.rules_config();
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
    or char_length(draft.title) not between 1 and (config ->> 'taskTitleMaxLength')::int
    or draft.icon = ''
    or draft.category is null
    or draft.time_of_day is null
    or draft.crystals not between 0 and (config ->> 'crystalsMax')::int
    -- The table checks timer_minutes > 0; the longest suggested time comes from the rules.
    or draft.timer_minutes > (config ->> 'timerMinutesMax')::int
    -- A new or moved due date cannot be in the past.
    or (
      draft.due_date is not null
      and draft.due_date < today
      and draft.due_date is distinct from existing.due_date
    ) then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- Steps: up to taskStepsMax texts, each 1 to taskStepMaxLength characters after trimming.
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
  if cardinality(step_texts) > (config ->> 'taskStepsMax')::int
    or exists (
      select 1 from unnest(step_texts) as s
      where char_length(s) not between 1 and (config ->> 'taskStepMaxLength')::int
    ) then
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
  if skill_count not between 1 and (config ->> 'taskSkillsMax')::int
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
