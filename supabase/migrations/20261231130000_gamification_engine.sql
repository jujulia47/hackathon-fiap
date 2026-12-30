-- B5-1: the gamification engine on top of what block 1 left in place (footprints, child_skills,
-- badges, next_skill_level, recalculate_skill_levels, apply_confirmation_automation,
-- accept_confirmation_release). What this migration completes:
--
-- 1. A not_done occurrence leaves footprints too (mark null), in the same transaction that closes
--    it: the day's close, the missed choice (primary skill only) and the teen's "Hoje não vou fazer".
--    The skill's history is now the footprints alone; old not_done occurrences get theirs here.
-- 2. A level change is written to the audit log by the system (level_up / level_down, entity skill),
--    next to its alert, so the guardians' center says it.
-- 3. A badge is written to the audit log when it is earned (award_badge, entity badge). The unique
--    (child, type, skill) keeps it once; nothing ever removes it.
-- 4. Concentração (focus): finish_focus, called by the phone when the focus mode reaches the end of
--    the suggested time.
-- 5. Confidence: the suggestions go to the audit log too, with whether they still wait
--    (list_system_notices.pending); the guardians accept (accept_confirmation_release) or decline
--    (decline_confirmation_release) from the center. A correction alone never changes the
--    confidence: if its recalculation moves the level, the app only suggests.

-- 1. Footprints of not_done ----------------------------------------------------------------------

alter table public.footprints alter column mark drop not null;
comment on column public.footprints.mark is
  'The mark of a done occurrence. Null: the occurrence was not done (not_done), which counts against the level.';

-- The footprints an occurrence that just closed leaves: done with its mark, on every skill of its
-- task; not_done without a mark, on every skill, or only the primary one for a missed choice.
-- Idempotent (one active footprint per occurrence and skill). Takes the id, not the row: a function
-- of one table row would be a computed column of the API.
create function public.record_footprints(occurrence_id uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.footprints (family_id, occurrence_id, child_id, skill_id, mark, weight)
  select
    o.family_id,
    o.id,
    o.child_id,
    ts.skill_id,
    case when o.status = 'done' then o.mark end,
    case
      when ts.is_primary then (public.rules_config() #>> '{skillWeight,primary}')::numeric
      else (public.rules_config() #>> '{skillWeight,secondary}')::numeric
    end
  from public.occurrences as o
  join public.task_skills as ts on ts.task_id = o.task_id
  where o.id = record_footprints.occurrence_id
    and o.status in ('done', 'not_done')
    and (o.status = 'done' or not o.missed_choice or ts.is_primary)
  on conflict (occurrence_id, skill_id) where removed_at is null do nothing;
$$;

-- The not_done occurrences closed before this migration.
select public.record_footprints(o.id) from public.occurrences as o where o.status = 'not_done';

-- The level from the footprints alone (the core's nextSkillLevel), most recent first.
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
  levels public.skill_level[] := enum_range(null::public.skill_level);
  current_rank int := array_position(levels, current_level);
  total numeric := 0;
  up_weight numeric := 0;
  not_done_weight numeric := 0;
  entry record;
begin
  for entry in
    select f.mark, f.weight
    from public.footprints as f
    join public.occurrences as o on o.id = f.occurrence_id
    where f.child_id = next_skill_level.child_id
      and f.skill_id = next_skill_level.skill_id
      and f.removed_at is null
      and o.status in ('done', 'not_done')
    order by o.day desc, o.scheduled_at desc, o.id desc
  loop
    total := total + entry.weight;
    if entry.mark is null then
      not_done_weight := not_done_weight + entry.weight;
    elsif array_position(
      levels,
      (case entry.mark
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

-- 3. Badges in the audit log ---------------------------------------------------------------------

-- Caminho aberto and Por conta própria are earned per skill; every other badge once per child.
alter table public.badges add constraint badges_skill_by_type check (
  (type in ('path_opened', 'on_my_own')) = (skill_id is not null)
);

-- Once per child, type and skill (the unique index). True when it was earned now; then the system
-- writes it to the audit log, with the skill's name of the moment, for the guardians' center.
create or replace function public.award_badge(
  child_id uuid,
  type public.badge_type,
  skill_id uuid default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  saved public.badges;
  child_family uuid;
  skill_name text;
begin
  insert into public.badges (child_id, type, skill_id)
  values (award_badge.child_id, award_badge.type, award_badge.skill_id)
  on conflict do nothing
  returning * into saved;
  if saved.id is null then
    return false;
  end if;

  select p.family_id into child_family from public.profiles as p where p.id = saved.child_id;
  select s.name into skill_name from public.skills as s where s.id = saved.skill_id;
  perform public.write_audit(
    child_family, null, 'award_badge', 'badge', saved.id, null,
    jsonb_build_object(
      'child_id', saved.child_id,
      'type', saved.type,
      'skill_id', saved.skill_id,
      'skill_name', skill_name
    )
  );
  return true;
end;
$$;

-- 5. Confidence ----------------------------------------------------------------------------------

-- A suggestion to the guardians, once per task since the level last changed: the alert, and the
-- audit entry the center shows (with the buttons, for a release).
create or replace function public.suggest_once(
  target public.tasks,
  kind public.alert_kind,
  skill_id uuid,
  since timestamptz
)
returns void
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  skill_name text;
begin
  if exists (
    select 1
    from public.alerts as a
    where a.kind = suggest_once.kind
      and a.task_id = target.id
      and a.created_at >= since
  ) then
    return;
  end if;

  perform public.create_alert(
    target.family_id, kind, target.child_id, null, target.id,
    jsonb_build_object('skill_id', skill_id)
  );
  select s.name into skill_name from public.skills as s where s.id = suggest_once.skill_id;
  perform public.write_audit(
    target.family_id, null,
    case kind
      when 'confirmation_release_suggested' then 'suggest_release_confirmation'
      else 'suggest_restore_confirmation'
    end,
    'task', target.id, null,
    jsonb_build_object('child_id', target.child_id, 'skill_id', skill_id, 'skill_name', skill_name)
  );
end;
$$;

-- The tasks whose primary skill reached or left "independent". only_suggest (a correction's
-- recalculation): nothing changes by itself, the guardians get a suggestion.
drop function public.apply_confirmation_automation(uuid, uuid, public.skill_level, public.skill_level);

create function public.apply_confirmation_automation(
  child_id uuid,
  skill_id uuid,
  old_level public.skill_level,
  new_level public.skill_level,
  only_suggest boolean default false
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
  select d.auto_release_confirmation and not apply_confirmation_automation.only_suggest into auto_release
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
      if target.confirmation_released_by in ('app', 'suggestion') and not only_suggest then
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
      elsif target.confirmation_released_by is not null then
        perform public.suggest_once(
          target, 'confirmation_restore_suggested', apply_confirmation_automation.skill_id, changed_at
        );
      end if;
    end if;
  end loop;
end;
$$;

-- 1 and 2. The levels after an occurrence closed (or was corrected) ----------------------------

drop function public.recalculate_skill_levels(uuid);

-- Records the footprints of an occurrence that just closed (done or not_done), then recalculates
-- the level of every skill of its task. A change is written by the system (alert and audit log);
-- moving up earns Caminho aberto or Por conta própria, and Mapa revelado when every active skill is
-- at the top. after_correction: the occurrence was just corrected (its footprints removed); the
-- level follows the history that is left, and the confidence only gets suggestions.
create function public.recalculate_skill_levels(occurrence_id uuid, after_correction boolean default false)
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
  went_up boolean;
begin
  perform public.record_footprints(recalculate_skill_levels.occurrence_id);
  select o.* into target from public.occurrences as o where o.id = recalculate_skill_levels.occurrence_id;

  for skill in
    select ts.skill_id, s.name
    from public.task_skills as ts
    join public.skills as s on s.id = ts.skill_id
    where ts.task_id = target.task_id
    order by ts.is_primary desc, ts.skill_id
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

    went_up := array_position(levels, new_level) > array_position(levels, old_level);
    perform public.create_alert(
      target.family_id, case when went_up then 'level_up' else 'level_down' end::public.alert_kind,
      target.child_id, target.id, target.task_id,
      jsonb_build_object('skill_id', skill.skill_id, 'from', old_level, 'to', new_level)
    );
    perform public.write_audit(
      target.family_id, null, case when went_up then 'level_up' else 'level_down' end, 'skill', skill.skill_id,
      jsonb_build_object('child_id', target.child_id, 'skill_id', skill.skill_id, 'skill_name', skill.name, 'level', old_level),
      jsonb_build_object(
        'child_id', target.child_id, 'skill_id', skill.skill_id, 'skill_name', skill.name, 'level', new_level,
        'occurrence_id', target.id
      )
    );

    if went_up then
      moved_up := true;
      if new_level = 'with_reminder' then
        perform public.award_badge(target.child_id, 'path_opened', skill.skill_id);
      elsif new_level = 'independent' then
        perform public.award_badge(target.child_id, 'on_my_own', skill.skill_id);
      end if;
    end if;

    perform public.apply_confirmation_automation(
      target.child_id, skill.skill_id, old_level, new_level, recalculate_skill_levels.after_correction
    );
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

-- The correction (B4-3), unchanged but for the recalculation: after_correction.
create or replace function public.correct_occurrence(occurrence_id uuid, reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
  last_entry public.audit_log;
  corrector_name text;
  clean_reason text;
  done_since timestamptz;
  credit public.ledger_entries;
  balance int;
  absorbed int := 0;
begin
  before_row := public.lock_occurrence_for(correct_occurrence.occurrence_id, actor);

  -- Corrected meanwhile by someone else: the last thing that happened to it was a correction.
  if before_row.status <> 'done' and actor.kind = 'guardian' then
    select a.* into last_entry
    from public.audit_log as a
    where a.entity = 'occurrence' and a.entity_id = before_row.id
    order by a.seq desc
    limit 1;
    if last_entry.action = 'correct' then
      select p.display_name into corrector_name from public.profiles as p where p.id = last_entry.actor_id;
      perform public.raise_rule_error(
        'already_corrected',
        jsonb_build_object(
          'corrected_by', last_entry.actor_id,
          'corrected_by_name', corrector_name,
          'corrected_at', last_entry.created_at,
          'note', before_row.revision_note
        )
      );
    end if;
  end if;

  perform public.assert_transition(before_row.status, 'correct', actor);

  done_since := coalesce(before_row.approved_at, before_row.done_at);
  if done_since is null or now() - done_since > public.rules_hours('correctionWindowHours') then
    perform public.raise_rule_error('correction_window_closed');
  end if;
  clean_reason := public.normalize_revision_note(correct_occurrence.reason);

  update public.footprints as f
  set removed_at = now()
  where f.occurrence_id = before_row.id and f.removed_at is null;

  update public.occurrences as o
  set status = 'in_review',
      correction_count = o.correction_count + 1,
      revision_count = o.revision_count + 1,
      mark = null,
      done_at = null,
      approved_by = null,
      approved_at = null,
      review_started_on = (now() at time zone public.family_timezone(o.family_id))::date,
      revision_note = clean_reason,
      version = o.version + 1
  where o.id = before_row.id
  returning o.* into after_row;

  perform public.recalculate_skill_levels(after_row.id, true);

  -- The credit not reversed yet. None when the occurrence had no crystals.
  select l.* into credit
  from public.ledger_entries as l
  where l.occurrence_id = before_row.id
    and l.kind = 'credit'
    and not exists (select 1 from public.ledger_entries as r where r.reverses_id = l.id)
  order by l.occurrence_cycle desc, l.created_at desc
  limit 1;

  if credit.id is not null then
    perform public.lock_child_ledger(credit.child_id);
    select coalesce(sum(l.amount), 0) into balance
    from public.ledger_entries as l
    where l.child_id = credit.child_id;

    if balance < credit.amount then
      absorbed := credit.amount - greatest(balance, 0);
      insert into public.ledger_entries (
        family_id, child_id, amount, kind, occurrence_id, author_id, reason, idempotency_key
      )
      values (
        credit.family_id, credit.child_id, absorbed, 'family_adjustment', before_row.id,
        actor.profile_id, 'ajuste absorvido pela família', format('absorb:%s', credit.id)
      );
    end if;

    insert into public.ledger_entries (
      family_id, child_id, amount, kind, occurrence_id, reverses_id, author_id, idempotency_key
    )
    values (
      credit.family_id, credit.child_id, -credit.amount, 'reversal', before_row.id,
      credit.id, actor.profile_id, format('reversal:%s', credit.id)
    );
  end if;

  perform public.create_alert(
    after_row.family_id, 'correction_made', after_row.child_id, after_row.id, after_row.task_id,
    jsonb_build_object(
      'reason', clean_reason,
      'reversed', coalesce(credit.amount, 0),
      'absorbed', absorbed
    )
  );
  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'correct', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return jsonb_build_object(
    'occurrence', to_jsonb(after_row),
    'reversed', coalesce(credit.amount, 0),
    'absorbed', absorbed
  );
end;
$$;

-- Whether a release suggestion still waits for the guardians: the task still asks for
-- confirmation, its primary skill is still at the top and nobody answered since.
-- Takes the entry's fields, not its row: a function of one table row would be a computed column of
-- the API.
create function public.release_suggestion_pending(action text, task_id uuid, seq bigint)
returns boolean
language sql
stable
set search_path = ''
as $$
  select release_suggestion_pending.action = 'suggest_release_confirmation'
    and exists (
      select 1
      from public.tasks as t
      join public.task_skills as ts on ts.task_id = t.id and ts.is_primary
      join public.child_skills as cs on cs.child_id = t.child_id and cs.skill_id = ts.skill_id
      where t.id = release_suggestion_pending.task_id
        and t.status = 'active'
        and t.needs_confirmation
        and cs.level = 'independent'
    )
    and not exists (
      select 1
      from public.audit_log as later
      where later.entity = 'task'
        and later.entity_id = release_suggestion_pending.task_id
        and later.seq > release_suggestion_pending.seq
        and later.action in ('accept_confirmation_release', 'decline_confirmation_release', 'release_confirmation')
    );
$$;

-- The guardian who answers a suggestion has read it.
create function public.read_release_suggestions(task_id uuid, reader uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.audit_log_reads (audit_id, profile_id)
  select a.id, reader
  from public.audit_log as a
  where a.entity = 'task' and a.entity_id = read_release_suggestions.task_id
    and a.action = 'suggest_release_confirmation'
  on conflict do nothing;
$$;

create or replace function public.accept_confirmation_release(task_id uuid)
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
  perform public.read_release_suggestions(saved.id, actor.profile_id);
  perform public.sync_today_occurrence(saved.id, actor.profile_id);
  return saved;
end;
$$;

-- "Manter a conferência": the task keeps asking for confirmation. Only a suggestion that still
-- waits can be declined; the next one comes only after the level changes again.
create function public.decline_confirmation_release(task_id uuid)
returns public.tasks
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  existing public.tasks;
  snapshot jsonb;
begin
  existing := public.lock_task_for(decline_confirmation_release.task_id, actor);
  if not exists (
    select 1
    from public.audit_log as a
    where a.entity = 'task' and a.entity_id = existing.id
      and public.release_suggestion_pending(a.action, a.entity_id, a.seq)
  ) then
    perform public.raise_rule_error('invalid_transition');
  end if;

  snapshot := public.task_snapshot(existing.id);
  perform public.write_audit(
    existing.family_id, actor.profile_id, 'decline_confirmation_release', 'task', existing.id,
    snapshot, snapshot
  );
  perform public.read_release_suggestions(existing.id, actor.profile_id);
  return existing;
end;
$$;

-- The center: details (the skill's name, the level, the badge) and pending (a release suggestion
-- that still waits for an answer) are new.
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
  scheduled_at timestamptz,
  details jsonb,
  pending boolean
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
    case when a.entity = 'occurrence' then (a.after ->> 'scheduled_at')::timestamptz end,
    jsonb_strip_nulls(jsonb_build_object(
      'skill_name', a.after ->> 'skill_name',
      'level', case when a.entity = 'skill' then a.after ->> 'level' end,
      'badge', case when a.entity = 'badge' then a.after ->> 'type' end
    )),
    public.release_suggestion_pending(a.action, a.entity_id, a.seq)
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

-- 4. Concentração --------------------------------------------------------------------------------

-- The phone says the focus mode stayed open until the suggested time ended. The child's own task in
-- progress, with a suggested time; true when the badge was earned now (it is earned once).
create function public.finish_focus(occurrence_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  target public.occurrences;
begin
  if actor.profile_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if actor.kind <> 'child' then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  target := public.lock_occurrence_for(finish_focus.occurrence_id, actor);
  if target.status <> 'in_progress'
    or not exists (select 1 from public.tasks as t where t.id = target.task_id and t.timer_minutes is not null) then
    perform public.raise_rule_error('invalid_transition');
  end if;
  return public.award_badge(target.child_id, 'focus');
end;
$$;

-- "Usar como" (ADR-019): the focus is the child's action too.
create or replace function public.act_as_child(child_id uuid, action text, args jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  guardian public.occurrence_actor := public.require_guardian();
  occurrence uuid := (act_as_child.args ->> 'occurrence_id')::uuid;
  result jsonb;
begin
  if not exists (
    select 1
    from public.profiles as c
    where c.id = act_as_child.child_id and c.family_id = guardian.family_id and c.kind = 'child'
  ) then
    perform public.raise_rule_error('not_found');
  end if;

  perform set_config('app.acting_child_id', act_as_child.child_id::text, true);

  case act_as_child.action
    when 'start_occurrence' then
      result := to_jsonb(public.start_occurrence(occurrence));
    when 'pause_occurrence' then
      result := to_jsonb(public.pause_occurrence(occurrence));
    when 'resume_occurrence' then
      result := to_jsonb(public.resume_occurrence(occurrence));
    when 'complete_occurrence' then
      result := to_jsonb(public.complete_occurrence(occurrence));
    when 'adjust_occurrence' then
      result := to_jsonb(public.adjust_occurrence(occurrence));
    when 'postpone_occurrence' then
      result := to_jsonb(public.postpone_occurrence(occurrence, (act_as_child.args ->> 'new_time')::timestamptz));
    when 'mark_step' then
      result := to_jsonb(public.mark_step(
        occurrence,
        (act_as_child.args ->> 'step_position')::smallint,
        (act_as_child.args ->> 'done')::boolean
      ));
    when 'request_help' then
      result := to_jsonb(public.request_help(occurrence, (act_as_child.args ->> 'step_position')::smallint));
    when 'choose_option' then
      result := to_jsonb(public.choose_option((act_as_child.args ->> 'group_day_id')::uuid, occurrence));
    when 'set_order' then
      result := to_jsonb(public.set_order(
        (act_as_child.args ->> 'group_day_id')::uuid,
        array(select jsonb_array_elements_text(coalesce(act_as_child.args -> 'occurrence_ids', '[]'::jsonb))::uuid)
      ));
    when 'finish_focus' then
      result := to_jsonb(public.finish_focus(occurrence));
    else
      perform public.raise_rule_error('invalid_input');
  end case;

  -- Back to the caller for anything after this in the same transaction.
  perform set_config('app.acting_child_id', '', true);
  return result;
end;
$$;

-- Privileges --------------------------------------------------------------------------------------

revoke execute on function
  public.record_footprints(uuid),
  public.apply_confirmation_automation(uuid, uuid, public.skill_level, public.skill_level, boolean),
  public.recalculate_skill_levels(uuid, boolean),
  public.release_suggestion_pending(text, uuid, bigint),
  public.read_release_suggestions(uuid, uuid)
from public, anon, authenticated, service_role;

revoke execute on function
  public.list_system_notices(int),
  public.decline_confirmation_release(uuid),
  public.finish_focus(uuid)
from public, anon, service_role;

grant execute on function
  public.list_system_notices(int),
  public.decline_confirmation_release(uuid),
  public.finish_focus(uuid)
to authenticated;
