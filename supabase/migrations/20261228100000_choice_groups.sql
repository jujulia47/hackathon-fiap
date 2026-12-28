-- B4-4 · "Eu escolho": choice groups, built by the guardians on the web and used by the child on
-- the phone. Block 1 created the kind (order, one_of_three), choice_groups (family, child, kind,
-- title), tasks.choice_group_id and the read policies. This migration completes them:
--
-- - The group has the schedule (days and time); its tasks follow it (a trigger copies it), and
--   tasks.choice_position keeps the guardians' order of the options.
-- - choice_group_days: the group on one day, with the child's choice (one_of_three) or order
--   (order). Created by the jobs and by save_choice_group, like today's occurrences (ADR-005).
-- - One of three: choose_option makes the chosen option the normal task of the day and cancels
--   the others with canceled_reason 'not_chosen' (they leave the day and never become not_done).
--   The child may change the choice until the chosen one starts. Starting an option before
--   choosing is refused (choice_required). A day closed without a choice turns the first option
--   into not_done, flagged missed_choice: it counts only in its primary skill (the group's).
-- - Order: set_order keeps the child's order of the day; every task is still due.
-- - save_choice_group and remove_choice_group for the guardians (ADR-004: every write through a
--   function, with audit_log).

-- Rules ------------------------------------------------------------------------------------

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
    'orphanAnonymousHours', 24,
    'choiceGroupMinOptions', 2,
    'choiceGroupMaxOptions', 3
  );
$$;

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
    'choice_required'
  ];
$$;

-- Tables -----------------------------------------------------------------------------------

-- The schedule is null only on groups written before B4-4 (tests of block 1): their tasks keep
-- their own schedule. save_choice_group always sets it.
alter table public.choice_groups
  add column days_of_week smallint[] check (days_of_week is null or public.is_valid_days_of_week(days_of_week)),
  add column time_of_day time,
  add column status public.task_status not null default 'active',
  add column version int not null default 1,
  add column updated_by uuid references public.profiles (id) on delete set null,
  add constraint choice_groups_title_not_blank check (btrim(title) <> ''),
  add constraint choice_groups_schedule_complete check (
    (days_of_week is null and time_of_day is null)
    or (cardinality(days_of_week) > 0 and time_of_day is not null)
  );

create index choice_groups_updated_by_idx on public.choice_groups (updated_by);

alter table public.tasks
  -- The guardians' order of the options (0 first). Null outside a group.
  add column choice_position smallint check (choice_position >= 0);

-- Backfill for groups of block 1 (the tests' rows): the options in creation order.
update public.tasks as t
set choice_position = ranked.position
from (
  select id, (row_number() over (partition by choice_group_id order by created_at, id) - 1)::smallint as position
  from public.tasks
  where choice_group_id is not null
) as ranked
where t.id = ranked.id;

alter table public.occurrences
  -- A one_of_three group closed without a choice: this option became the group's not_done, and
  -- it counts only in its primary skill.
  add column missed_choice boolean not null default false,
  drop constraint occurrences_canceled_reason_valid,
  add constraint occurrences_canceled_reason_valid check (
    canceled_reason is null
    or (status = 'canceled' and canceled_reason in ('task_changed', 'not_chosen'))
  ),
  add constraint occurrences_missed_choice_not_done check (not missed_choice or status = 'not_done');

create table public.choice_group_days (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  group_id uuid not null references public.choice_groups (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  -- Local date in the family's timezone.
  day date not null,
  -- one_of_three: the option the child chose (an occurrence of that day).
  chosen_occurrence_id uuid references public.occurrences (id) on delete set null,
  chosen_at timestamptz,
  -- order: the occurrences of that day in the child's order.
  child_order uuid[],
  ordered_at timestamptz,
  -- Set by the day close.
  closed_at timestamptz,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, day),
  constraint choice_group_days_chosen_at check ((chosen_occurrence_id is null) or (chosen_at is not null)),
  constraint choice_group_days_ordered_at check ((child_order is null) = (ordered_at is null))
);

create index choice_group_days_family_id_idx on public.choice_group_days (family_id);
create index choice_group_days_child_id_day_idx on public.choice_group_days (child_id, day);
create index choice_group_days_chosen_idx on public.choice_group_days (chosen_occurrence_id);

create trigger choice_group_days_set_updated_at before update on public.choice_group_days
for each row execute function public.set_updated_at();

alter table public.choice_group_days enable row level security;

create policy "choice_group_days: guardians read the days of their family"
on public.choice_group_days
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

create policy "choice_group_days: children read their own"
on public.choice_group_days
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

revoke all on public.choice_group_days from anon, authenticated;
grant select on public.choice_group_days to authenticated;

-- The phone hears the choice and the order (ADR-009: INSERT and UPDATE only).
alter publication supabase_realtime add table public.choice_group_days;

-- Triggers ---------------------------------------------------------------------------------

-- A task of a group with a schedule follows it: same days and time, never a due date.
create function public.follow_choice_group_schedule()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_group public.choice_groups;
begin
  if new.choice_group_id is null then
    return new;
  end if;
  select g.* into target_group from public.choice_groups as g where g.id = new.choice_group_id;
  if target_group.time_of_day is not null then
    new.days_of_week := target_group.days_of_week;
    new.time_of_day := target_group.time_of_day;
    new.due_date := null;
  end if;
  return new;
end;
$$;

create trigger tasks_choice_schedule
before insert or update of choice_group_id, days_of_week, time_of_day, due_date on public.tasks
for each row execute function public.follow_choice_group_schedule();

-- An option of a one_of_three group starts only once it is the chosen one.
create function public.require_choice_before_start()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'todo' and new.status = 'in_progress' and exists (
    select 1
    from public.tasks as t
    join public.choice_groups as g on g.id = t.choice_group_id
    left join public.choice_group_days as d on d.group_id = g.id and d.day = new.day
    where t.id = new.task_id
      and g.kind = 'one_of_three'
      and g.time_of_day is not null
      and d.chosen_occurrence_id is distinct from new.id
  ) then
    perform public.raise_rule_error('choice_required');
  end if;
  return new;
end;
$$;

create trigger occurrences_choice_before_start
before update of status on public.occurrences
for each row execute function public.require_choice_before_start();

create function public.ensure_choice_group_day_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.choice_groups as g
    where g.id = new.group_id and g.family_id = new.family_id and g.child_id = new.child_id
  ) then
    raise exception 'choice_group_days must match the family and child of its group'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger choice_group_days_consistency
before insert or update of family_id, group_id, child_id on public.choice_group_days
for each row execute function public.ensure_choice_group_day_consistency();

-- Snapshots --------------------------------------------------------------------------------

create function public.choice_group_snapshot(group_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(g)
    || jsonb_build_object(
      'options', coalesce(
        (
          select jsonb_agg(jsonb_build_object('task_id', t.id, 'position', t.choice_position) order by t.choice_position)
          from public.tasks as t
          where t.choice_group_id = g.id
        ),
        '[]'
      )
    )
  from public.choice_groups as g
  where g.id = $1;
$$;

-- The occurrences of the group's options on a day, in the guardians' order.
create function public.choice_day_options(group_id uuid, day date)
returns setof public.occurrences
language sql
stable
set search_path = ''
as $$
  select o.*
  from public.occurrences as o
  join public.tasks as t on t.id = o.task_id
  where t.choice_group_id = $1 and o.day = $2
  order by t.choice_position nulls last, t.created_at, o.id;
$$;

-- Today's group day --------------------------------------------------------------------------

-- Keeps today's row of the group in step with the group, after its tasks were synced
-- (sync_today_occurrence). One of three: with a choice, the other options are canceled as
-- 'not_chosen'; without one (or with a choice that is no longer an option), they come back to todo.
-- Order: nothing is ever 'not_chosen'.
create function public.sync_today_choice_group(
  group_id uuid,
  actor_id uuid default null,
  as_of timestamptz default now()
)
returns void
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  target_group public.choice_groups;
  today date;
  group_day public.choice_group_days;
  option_row public.occurrences;
  after_row public.occurrences;
  chosen uuid;
begin
  select g.* into target_group from public.choice_groups as g where g.id = sync_today_choice_group.group_id;
  if target_group.id is null then
    return;
  end if;
  today := (sync_today_choice_group.as_of at time zone public.family_timezone(target_group.family_id))::date;

  select d.* into group_day
  from public.choice_group_days as d
  where d.group_id = target_group.id and d.day = today
  for update;

  if target_group.status <> 'active'
    or target_group.time_of_day is null
    or not extract(dow from today)::smallint = any (target_group.days_of_week) then
    -- Not due today: a row nobody used goes away; one with a choice or an order stays as history.
    if group_day.id is not null and group_day.chosen_occurrence_id is null and group_day.child_order is null then
      delete from public.choice_group_days as d where d.id = group_day.id;
    end if;
    return;
  end if;

  if group_day.id is null then
    insert into public.choice_group_days (family_id, group_id, child_id, day)
    values (target_group.family_id, target_group.id, target_group.child_id, today)
    on conflict (group_id, day) do nothing;
    select d.* into group_day
    from public.choice_group_days as d
    where d.group_id = target_group.id and d.day = today
    for update;
  end if;

  if group_day.closed_at is not null then
    return;
  end if;

  -- The choice still holds only for an option of the group that was not canceled.
  chosen := group_day.chosen_occurrence_id;
  if target_group.kind <> 'one_of_three' or not exists (
    select 1 from public.choice_day_options(target_group.id, today) as o
    where o.id = chosen and o.status <> 'canceled'
  ) then
    chosen := null;
  end if;
  if chosen is distinct from group_day.chosen_occurrence_id then
    update public.choice_group_days as d
    set chosen_occurrence_id = null, chosen_at = null, version = d.version + 1
    where d.id = group_day.id;
  end if;

  for option_row in
    select o.*
    from public.occurrences as o
    join public.tasks as t on t.id = o.task_id
    where t.choice_group_id = target_group.id
      and o.day = today
      and (
        (chosen is null and o.status = 'canceled' and o.canceled_reason = 'not_chosen')
        or (chosen is not null and o.id <> chosen and o.status = 'todo')
      )
    for update of o
  loop
    update public.occurrences as o
    set status = case when chosen is null then 'todo' else 'canceled' end::public.occurrence_status,
        canceled_reason = case when chosen is null then null else 'not_chosen' end,
        version = o.version + 1
    where o.id = option_row.id
    returning o.* into after_row;
    perform public.write_audit(
      target_group.family_id, sync_today_choice_group.actor_id,
      case when chosen is null then 'reactivate' else 'cancel' end, 'occurrence', option_row.id,
      to_jsonb(option_row), to_jsonb(after_row)
    );
  end loop;
end;
$$;

-- The jobs generate today's occurrences and then today's group days.
create or replace function public.generate_today(family_id uuid, as_of timestamptz)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  task record;
  target_group record;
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
  for target_group in
    select g.id
    from public.choice_groups as g
    where g.family_id = generate_today.family_id and g.status = 'active'
    order by g.created_at
  loop
    perform public.sync_today_choice_group(target_group.id, null, generate_today.as_of);
  end loop;
  return synced;
end;
$$;

-- Day close --------------------------------------------------------------------------------

-- Before the usual close: each group day of a past day is closed. A one_of_three without a choice
-- becomes one not_done, on its first option still in todo (flagged missed_choice; the generic
-- close below expires it, with the alert and the skill level); its other options are canceled as
-- 'not_chosen', so they never become not_done.
create or replace function public.close_past_days(family_id uuid, as_of timestamptz)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  system_actor public.occurrence_actor := row(null, null, null, null);
  today date := (close_past_days.as_of at time zone public.family_timezone(close_past_days.family_id))::date;
  group_day record;
  first_option uuid;
  option_row public.occurrences;
  target public.occurrences;
  after_row public.occurrences;
  closed int := 0;
begin
  for group_day in
    select d.id, d.group_id, d.day, d.chosen_occurrence_id, g.kind
    from public.choice_group_days as d
    join public.choice_groups as g on g.id = d.group_id
    where d.family_id = close_past_days.family_id
      and d.day < today
      and d.closed_at is null
    order by d.day
    for update of d skip locked
  loop
    if group_day.kind = 'one_of_three' and group_day.chosen_occurrence_id is null then
      select o.id into first_option
      from public.choice_day_options(group_day.group_id, group_day.day) as o
      where o.status = 'todo'
      limit 1;

      for option_row in
        select o.*
        from public.occurrences as o
        join public.tasks as t on t.id = o.task_id
        where t.choice_group_id = group_day.group_id
          and o.day = group_day.day
          and o.status = 'todo'
          and o.id is distinct from first_option
        for update of o
      loop
        update public.occurrences as o
        set status = 'canceled', canceled_reason = 'not_chosen', version = o.version + 1
        where o.id = option_row.id
        returning o.* into after_row;
        perform public.write_audit(
          after_row.family_id, null, 'cancel', 'occurrence', after_row.id,
          to_jsonb(option_row), to_jsonb(after_row)
        );
      end loop;

      if first_option is not null then
        select o.* into target from public.occurrences as o where o.id = first_option for update;
        perform public.assert_transition(target.status, 'expire', system_actor);
        update public.occurrences as o
        set status = 'not_done', missed_choice = true, version = o.version + 1
        where o.id = target.id
        returning o.* into after_row;
        perform public.write_audit(
          after_row.family_id, null, 'expire', 'occurrence', after_row.id,
          to_jsonb(target), to_jsonb(after_row)
        );
        perform public.create_alert(
          after_row.family_id, 'not_done', after_row.child_id, after_row.id, after_row.task_id,
          jsonb_build_object('day', after_row.day, 'from', target.status, 'missed_choice', true)
        );
        perform public.recalculate_skill_levels(after_row.id);
        closed := closed + 1;
      end if;
    end if;

    update public.choice_group_days as d
    set closed_at = close_past_days.as_of, version = d.version + 1
    where d.id = group_day.id;
  end loop;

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

-- The skill history: a missed choice counts only in the option's primary skill.
create or replace function public.next_skill_level(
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
        and (not o.missed_choice or ts.is_primary)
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

  if total < window_weight then
    return current_level;
  end if;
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

-- Guardians: save and remove ------------------------------------------------------------------

-- Creates (no id) or updates a group. The JSON:
--   { id?, child_id, kind, title, days_of_week: [..], time_of_day: "HH:MM",
--     options: [ { task_id } | { task: { title, icon, category, crystals, ... as save_task } } ] }
-- choiceGroupMinOptions to choiceGroupMaxOptions options, in the guardians' order. A task_id is a
-- task of the same child, not canceled and in no other group; a task object creates a new task
-- (save_task, with the group's schedule). Tasks that leave the group are paused (they keep their
-- history and can be turned on again in Tarefas). The child of a group does not change.
create function public.save_choice_group(choice_group jsonb, expected_version int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  config jsonb := public.rules_config();
  group_id uuid;
  existing public.choice_groups;
  draft public.choice_groups;
  saved public.choice_groups;
  before_snapshot jsonb;
  options_json jsonb;
  option jsonb;
  option_index int := 0;
  option_task_ids uuid[] := '{}';
  option_task public.tasks;
  created public.tasks;
  left_task record;
  child_ok boolean;
begin
  -- Only this function and remove_choice_group move tasks in and out of groups.
  perform set_config('app.choice_group_write', 'on', true);
  if jsonb_typeof(save_choice_group.choice_group) is distinct from 'object' then
    perform public.raise_rule_error('invalid_input');
  end if;

  begin
    group_id := nullif(save_choice_group.choice_group ->> 'id', '')::uuid;
    draft.child_id := (save_choice_group.choice_group ->> 'child_id')::uuid;
    draft.kind := (save_choice_group.choice_group ->> 'kind')::public.choice_group_kind;
    draft.title := btrim(coalesce(save_choice_group.choice_group ->> 'title', ''));
    draft.days_of_week := coalesce(
      (
        select array_agg(value::smallint order by ordinality)
        from jsonb_array_elements_text(coalesce(save_choice_group.choice_group -> 'days_of_week', '[]')) with ordinality
      ),
      '{}'
    );
    draft.time_of_day := (save_choice_group.choice_group ->> 'time_of_day')::time;
  exception when data_exception then
    perform public.raise_rule_error('invalid_input');
  end;

  if group_id is not null then
    select g.* into existing
    from public.choice_groups as g
    where g.id = group_id and g.family_id = actor.family_id
    for update;
    if existing.id is null then
      perform public.raise_rule_error('not_found');
    end if;
    if save_choice_group.expected_version is null then
      perform public.raise_rule_error('invalid_input');
    end if;
    if save_choice_group.expected_version <> existing.version then
      perform public.raise_rule_error(
        'version_conflict',
        jsonb_build_object(
          'current_version', existing.version,
          'updated_by', existing.updated_by,
          'updated_by_name', (select p.display_name from public.profiles as p where p.id = existing.updated_by),
          'updated_at', existing.updated_at
        )
      );
    end if;
    if existing.status = 'canceled' or draft.child_id is distinct from existing.child_id then
      perform public.raise_rule_error(case when existing.status = 'canceled' then 'invalid_transition' else 'invalid_input' end);
    end if;
    before_snapshot := public.choice_group_snapshot(existing.id);
  end if;

  select exists (
    select 1 from public.profiles as p
    where p.id = draft.child_id and p.family_id = actor.family_id and p.kind = 'child'
  ) into child_ok;

  options_json := save_choice_group.choice_group -> 'options';
  if not child_ok
    or draft.kind is null
    or char_length(draft.title) not between 1 and (config ->> 'taskTitleMaxLength')::int
    or draft.time_of_day is null
    or cardinality(draft.days_of_week) = 0
    or not public.is_valid_days_of_week(draft.days_of_week)
    or jsonb_typeof(options_json) is distinct from 'array' then
    perform public.raise_rule_error('invalid_input');
  end if;
  if jsonb_array_length(options_json) not between
    (config ->> 'choiceGroupMinOptions')::int and (config ->> 'choiceGroupMaxOptions')::int then
    perform public.raise_rule_error('invalid_input');
  end if;

  -- The group row first: new tasks need it to exist.
  if existing.id is null then
    insert into public.choice_groups (family_id, child_id, kind, title, days_of_week, time_of_day, updated_by)
    values (actor.family_id, draft.child_id, draft.kind, draft.title, draft.days_of_week, draft.time_of_day, actor.profile_id)
    returning * into saved;
  else
    update public.choice_groups as g
    set kind = draft.kind,
        title = draft.title,
        days_of_week = draft.days_of_week,
        time_of_day = draft.time_of_day,
        version = g.version + 1,
        updated_by = actor.profile_id
    where g.id = existing.id
    returning g.* into saved;
  end if;

  for option in select value from jsonb_array_elements(options_json) loop
    if jsonb_typeof(option) <> 'object' then
      perform public.raise_rule_error('invalid_input');
    end if;
    if option ? 'task_id' then
      begin
        select t.* into option_task
        from public.tasks as t
        where t.id = (option ->> 'task_id')::uuid and t.family_id = actor.family_id
        for update;
      exception when data_exception then
        perform public.raise_rule_error('invalid_input');
      end;
      if option_task.id is null
        or option_task.child_id <> saved.child_id
        or option_task.status = 'canceled'
        or (option_task.choice_group_id is not null and option_task.choice_group_id <> saved.id) then
        perform public.raise_rule_error('invalid_input');
      end if;
    elsif jsonb_typeof(option -> 'task') = 'object' then
      -- A new task, through save_task (its checks, steps, skills and audit), on the group's schedule.
      created := public.save_task(
        (option -> 'task') - 'id' - 'choice_group_id' - 'due_date'
          || jsonb_build_object(
            'child_id', saved.child_id,
            'days_of_week', to_jsonb(saved.days_of_week),
            'time_of_day', to_char(saved.time_of_day, 'HH24:MI')
          )
      );
      option_task := created;
    else
      perform public.raise_rule_error('invalid_input');
    end if;

    if option_task.id = any (option_task_ids) then
      perform public.raise_rule_error('invalid_input');
    end if;
    option_task_ids := option_task_ids || option_task.id;

    update public.tasks as t
    set choice_group_id = saved.id,
        choice_position = option_index,
        status = 'active',
        version = t.version + 1,
        updated_by = actor.profile_id
    where t.id = option_task.id;
    option_index := option_index + 1;
  end loop;

  -- Tasks that left the group: paused, out of the group.
  for left_task in
    select t.id from public.tasks as t
    where t.choice_group_id = saved.id and not t.id = any (option_task_ids)
    for update
  loop
    update public.tasks as t
    set choice_group_id = null,
        choice_position = null,
        status = case when t.status = 'active' then 'paused' else t.status end,
        version = t.version + 1,
        updated_by = actor.profile_id
    where t.id = left_task.id;
    perform public.sync_today_occurrence(left_task.id, actor.profile_id);
  end loop;

  for left_task in select unnest(option_task_ids) as id loop
    perform public.sync_today_occurrence(left_task.id, actor.profile_id);
  end loop;
  perform public.sync_today_choice_group(saved.id, actor.profile_id);

  perform public.write_audit(
    saved.family_id, actor.profile_id,
    case when existing.id is null then 'create_choice_group' else 'update_choice_group' end,
    'choice_group', saved.id, before_snapshot, public.choice_group_snapshot(saved.id)
  );
  perform set_config('app.choice_group_write', 'off', true);
  return public.choice_group_snapshot(saved.id);
end;
$$;

-- Removes a group: it is canceled, and its tasks leave it paused (as when an option leaves).
-- Today's options not started yet leave the child's day (sync_today_occurrence cancels them).
create function public.remove_choice_group(group_id uuid, expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  existing public.choice_groups;
  before_snapshot jsonb;
  member record;
begin
  perform set_config('app.choice_group_write', 'on', true);
  select g.* into existing
  from public.choice_groups as g
  where g.id = remove_choice_group.group_id and g.family_id = actor.family_id
  for update;
  if existing.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if remove_choice_group.expected_version is null then
    perform public.raise_rule_error('invalid_input');
  end if;
  if remove_choice_group.expected_version <> existing.version then
    perform public.raise_rule_error(
      'version_conflict',
      jsonb_build_object(
        'current_version', existing.version,
        'updated_by', existing.updated_by,
        'updated_by_name', (select p.display_name from public.profiles as p where p.id = existing.updated_by),
        'updated_at', existing.updated_at
      )
    );
  end if;
  if existing.status = 'canceled' then
    perform public.raise_rule_error('invalid_transition');
  end if;
  before_snapshot := public.choice_group_snapshot(existing.id);

  update public.choice_groups as g
  set status = 'canceled', version = g.version + 1, updated_by = actor.profile_id
  where g.id = existing.id;

  for member in
    select t.id from public.tasks as t where t.choice_group_id = existing.id for update
  loop
    update public.tasks as t
    set choice_group_id = null,
        choice_position = null,
        status = case when t.status = 'active' then 'paused' else t.status end,
        version = t.version + 1,
        updated_by = actor.profile_id
    where t.id = member.id;
    perform public.sync_today_occurrence(member.id, actor.profile_id);
  end loop;
  perform public.sync_today_choice_group(existing.id, actor.profile_id);

  perform public.write_audit(
    existing.family_id, actor.profile_id, 'remove_choice_group', 'choice_group', existing.id,
    before_snapshot, public.choice_group_snapshot(existing.id)
  );
  perform set_config('app.choice_group_write', 'off', true);
  return public.choice_group_snapshot(existing.id);
end;
$$;

-- Child: choose and order -------------------------------------------------------------------

-- Locks today's open group day of the calling child, or raises: not_found (not theirs),
-- not_allowed_for_actor (not a child), invalid_transition (another day, or closed).
create function public.lock_choice_day_for_child(target_id uuid)
returns public.choice_group_days
language plpgsql
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  found_row public.choice_group_days;
begin
  if actor.profile_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  select d.* into found_row
  from public.choice_group_days as d
  where d.id = target_id
    and (
      (actor.kind = 'child' and d.child_id = actor.profile_id)
      or (actor.kind = 'guardian' and d.family_id = actor.family_id)
    )
  for update;
  if found_row.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if actor.kind <> 'child' then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  if found_row.closed_at is not null
    or found_row.day <> (now() at time zone public.family_timezone(found_row.family_id))::date then
    perform public.raise_rule_error('invalid_transition');
  end if;
  return found_row;
end;
$$;

-- One of three: the child chooses an option of today. Choosing the same one again changes
-- nothing (no audit). Another one is accepted until the chosen one starts (choice_locked).
create function public.choose_option(group_day_id uuid, occurrence_id uuid)
returns public.choice_group_days
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  before_row public.choice_group_days;
  after_row public.choice_group_days;
  target_kind public.choice_group_kind;
  target public.occurrences;
  current_choice public.occurrences;
begin
  before_row := public.lock_choice_day_for_child(choose_option.group_day_id);
  select g.kind into target_kind from public.choice_groups as g where g.id = before_row.group_id;
  if target_kind <> 'one_of_three' then
    perform public.raise_rule_error('invalid_input');
  end if;

  select o.* into target
  from public.choice_day_options(before_row.group_id, before_row.day) as o
  where o.id = choose_option.occurrence_id;
  if target.id is null then
    perform public.raise_rule_error('invalid_input');
  end if;

  if before_row.chosen_occurrence_id = target.id then
    return before_row;
  end if;

  if before_row.chosen_occurrence_id is not null then
    select o.* into current_choice from public.occurrences as o where o.id = before_row.chosen_occurrence_id;
    if current_choice.status <> 'todo' then
      perform public.raise_rule_error('choice_locked');
    end if;
  end if;
  -- Only an option still open, or one set aside by an earlier choice.
  if not (target.status = 'todo' or (target.status = 'canceled' and target.canceled_reason = 'not_chosen')) then
    perform public.raise_rule_error('invalid_transition');
  end if;

  -- An option set aside by the earlier choice comes back to todo.
  if target.status = 'canceled' then
    update public.occurrences as o
    set status = 'todo', canceled_reason = null, version = o.version + 1
    where o.id = target.id
    returning o.* into current_choice;
    perform public.write_audit(
      target.family_id, before_row.child_id, 'reactivate', 'occurrence', target.id,
      to_jsonb(target), to_jsonb(current_choice)
    );
  end if;

  update public.choice_group_days as d
  set chosen_occurrence_id = target.id, chosen_at = now(), version = d.version + 1
  where d.id = before_row.id
  returning d.* into after_row;

  -- The others set aside ('not_chosen').
  perform public.sync_today_choice_group(before_row.group_id, after_row.child_id);

  perform public.write_audit(
    after_row.family_id, after_row.child_id, 'choose_option', 'choice_group_day', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  perform public.award_badge(after_row.child_id, 'i_decide');
  select d.* into after_row from public.choice_group_days as d where d.id = before_row.id;
  return after_row;
end;
$$;

-- Order: the child's order of today's tasks of the group (every occurrence of the group that day,
-- once). The same order again changes nothing (no audit).
create function public.set_order(group_day_id uuid, occurrence_ids uuid[])
returns public.choice_group_days
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  before_row public.choice_group_days;
  after_row public.choice_group_days;
  target_kind public.choice_group_kind;
  expected uuid[];
begin
  before_row := public.lock_choice_day_for_child(set_order.group_day_id);
  select g.kind into target_kind from public.choice_groups as g where g.id = before_row.group_id;
  if target_kind <> 'order' then
    perform public.raise_rule_error('invalid_input');
  end if;

  expected := array(select o.id from public.choice_day_options(before_row.group_id, before_row.day) as o order by o.id);
  if set_order.occurrence_ids is null
    or array_position(set_order.occurrence_ids, null) is not null
    or cardinality(set_order.occurrence_ids) <> cardinality(expected)
    or array(select u from unnest(set_order.occurrence_ids) as u order by u) <> expected then
    perform public.raise_rule_error('invalid_input');
  end if;

  if before_row.child_order = set_order.occurrence_ids then
    return before_row;
  end if;

  update public.choice_group_days as d
  set child_order = set_order.occurrence_ids, ordered_at = now(), version = d.version + 1
  where d.id = before_row.id
  returning d.* into after_row;

  perform public.write_audit(
    after_row.family_id, after_row.child_id, 'set_order', 'choice_group_day', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  perform public.award_badge(after_row.child_id, 'i_decide');
  return after_row;
end;
$$;

-- save_task never changes a task's group (only save_choice_group and remove_choice_group do):
-- the task form does not send it, and an edit must not take an option out of its group.
create or replace function public.keep_task_choice_group()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('app.choice_group_write', true), '') <> 'on' then
    new.choice_group_id := old.choice_group_id;
    new.choice_position := old.choice_position;
  end if;
  return new;
end;
$$;

-- Runs before tasks_choice_schedule (triggers fire by name), so the schedule follows the kept group.
create trigger tasks_choice_group_kept
before update of choice_group_id, choice_position on public.tasks
for each row execute function public.keep_task_choice_group();

-- Function privileges ----------------------------------------------------------------------

revoke execute on function
  public.follow_choice_group_schedule(),
  public.require_choice_before_start(),
  public.ensure_choice_group_day_consistency(),
  public.choice_group_snapshot(uuid),
  public.choice_day_options(uuid, date),
  public.sync_today_choice_group(uuid, uuid, timestamptz),
  public.lock_choice_day_for_child(uuid),
  public.keep_task_choice_group()
from public, anon, authenticated, service_role;

revoke execute on function
  public.save_choice_group(jsonb, int),
  public.remove_choice_group(uuid, int),
  public.choose_option(uuid, uuid),
  public.set_order(uuid, uuid[])
from public, anon, service_role;
grant execute on function
  public.save_choice_group(jsonb, int),
  public.remove_choice_group(uuid, int),
  public.choose_option(uuid, uuid),
  public.set_order(uuid, uuid[])
to authenticated;
