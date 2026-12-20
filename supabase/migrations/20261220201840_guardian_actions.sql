-- Guardian actions on occurrences (approve, request revision, correct, cancel), the automatic
-- approval by the system, alerts for the guardians, and badges.
-- Same pattern as occurrence_actions: assert_transition, lock_occurrence_for, current_actor,
-- write_audit, raise_rule_error (SQLSTATE RL001) and rules_config().

-- Error codes -----------------------------------------------------------------

-- Same list as RULE_ERROR_CODES in packages/core/src/tasks/rule-errors.ts. A test compares them.
create function public.rule_error_codes()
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
    'version_conflict'
  ];
$$;

-- Now with an optional detail, sent as JSON text in the error's DETAIL field.
-- An unknown code is a bug, so it raises a plain exception instead.
drop function public.raise_rule_error(text);

create function public.raise_rule_error(code text, detail jsonb default null)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not code = any (public.rule_error_codes()) then
    raise exception 'unknown rule error code: %', code;
  end if;
  if detail is null then
    raise exception using errcode = 'RL001', message = code;
  end if;
  raise exception using errcode = 'RL001', message = code, detail = detail::text;
end;
$$;

-- Rule numbers ------------------------------------------------------------------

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
    'revisionNoteMaxLength', 280
  );
$$;

-- normalizeRevisionNote in the core: required, trimmed, at most revisionNoteMaxLength characters.
create function public.normalize_revision_note(note text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  trimmed text := btrim(coalesce(note, ''));
begin
  if trimmed = ''
    or char_length(trimmed) > (public.rules_config() ->> 'revisionNoteMaxLength')::int then
    perform public.raise_rule_error('invalid_input');
  end if;
  return trimmed;
end;
$$;

-- Hours from rules_config() as an interval.
create function public.rules_hours(key text)
returns interval
language sql
immutable
set search_path = ''
as $$
  select (public.rules_config() ->> key)::numeric * interval '1 hour';
$$;

-- Alerts ------------------------------------------------------------------------

create type public.alert_kind as enum (
  'help_requested',
  'auto_approved',
  'level_up',
  'level_down',
  'confirmation_released',
  'confirmation_release_suggested',
  'confirmation_restored',
  'confirmation_restore_suggested',
  'correction_made',
  'completed_without_confirmation',
  'not_done',
  'returned_to_todo'
);

create type public.alert_delivery as enum ('now', 'digest');

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  kind public.alert_kind not null,
  child_id uuid references public.profiles (id) on delete cascade,
  occurrence_id uuid references public.occurrences (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  payload jsonb not null default '{}',
  delivery public.alert_delivery not null,
  -- Guardians (profile ids) who read the alert.
  read_by uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create index alerts_family_id_idx on public.alerts (family_id, created_at);
create index alerts_child_id_idx on public.alerts (child_id);
create index alerts_occurrence_id_idx on public.alerts (occurrence_id);
create index alerts_task_id_idx on public.alerts (task_id);

create function public.ensure_alert_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.child_id is not null then
    perform public.assert_child_of_family(new.child_id, new.family_id);
  end if;
  if new.occurrence_id is not null and not exists (
    select 1 from public.occurrences as o
    where o.id = new.occurrence_id and o.family_id = new.family_id
  ) then
    raise exception 'alerts.occurrence_id must reference an occurrence of the same family'
      using errcode = 'check_violation';
  end if;
  if new.task_id is not null and not exists (
    select 1 from public.tasks as t
    where t.id = new.task_id and t.family_id = new.family_id
  ) then
    raise exception 'alerts.task_id must reference a task of the same family'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger alerts_consistency
before insert or update of family_id, child_id, occurrence_id, task_id on public.alerts
for each row execute function public.ensure_alert_consistency();

revoke all on public.alerts from anon, authenticated;
grant select on public.alerts to authenticated;

alter table public.alerts enable row level security;

create policy "alerts: guardians read the alerts of their family"
on public.alerts
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

-- Default delivery by kind, from the "Automações e alertas" table of the product doc.
-- Guardian preferences will override it per kind later, except auto_approved, which is
-- always delivered now.
create function public.alert_default_delivery(kind public.alert_kind)
returns public.alert_delivery
language sql
immutable
set search_path = ''
as $$
  select (
    case kind
      when 'completed_without_confirmation' then 'digest'
      when 'not_done' then 'digest'
      when 'returned_to_todo' then 'digest'
      else 'now'
    end
  )::public.alert_delivery;
$$;

create function public.create_alert(
  family_id uuid,
  kind public.alert_kind,
  child_id uuid default null,
  occurrence_id uuid default null,
  task_id uuid default null,
  payload jsonb default '{}'
)
returns public.alerts
language sql
set search_path = ''
as $$
  insert into public.alerts (family_id, kind, child_id, occurrence_id, task_id, payload, delivery)
  values ($1, $2, $3, $4, $5, coalesce($6, '{}'), public.alert_default_delivery($2))
  returning *;
$$;

-- A guardian marks alerts as read. Ids of other families are ignored. Returns the alerts.
create function public.mark_alerts_read(alert_ids uuid[])
returns setof public.alerts
language plpgsql
security definer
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

-- Badges ------------------------------------------------------------------------

-- Idempotent: the unique (child_id, type, skill_id) keeps one badge of each. True when new.
create function public.award_badge(
  child_id uuid,
  type public.badge_type,
  skill_id uuid default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  inserted int;
begin
  insert into public.badges (child_id, type, skill_id)
  values (award_badge.child_id, award_badge.type, award_badge.skill_id)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end;
$$;

-- Skill level, now with alerts and badges -----------------------------------------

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
  end loop;

  -- Every active skill of the child at independent reveals the whole map.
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

-- Settling, now with badges ---------------------------------------------------------

create or replace function public.settle_occurrence(occurrence_id uuid)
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

  perform public.award_badge(target.child_id, 'first_task');
  if exists (select 1 from public.task_steps as s where s.task_id = target.task_id)
    and not exists (
      select 1 from public.task_steps as s
      where s.task_id = target.task_id
        and not s.position = any (target.completed_step_positions)
    ) then
    perform public.award_badge(target.child_id, 'step_by_step');
  end if;
  if exists (select 1 from public.help_requests as h where h.occurrence_id = target.id) then
    perform public.award_badge(target.child_id, 'did_not_give_up');
  end if;

  -- Next prompts: the return of confirmation, and the badges focus, i_decide, prepared,
  -- family_moment, my_proposal, new_agreement and my_week go with their features.

  return target;
end;
$$;

-- Child actions, now with alerts ------------------------------------------------------

create or replace function public.complete_occurrence(occurrence_id uuid)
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
    perform public.create_alert(
      after_row.family_id, 'completed_without_confirmation',
      after_row.child_id, after_row.id, after_row.task_id
    );
  end if;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'complete', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

create or replace function public.request_help(occurrence_id uuid, step_position smallint default null)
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

  perform public.create_alert(
    target.family_id, 'help_requested', target.child_id, target.id, target.task_id,
    jsonb_build_object('help_request_id', created.id, 'step_position', created.step_position)
  );
  perform public.write_audit(
    target.family_id, actor.profile_id, 'request_help', 'help_request', created.id,
    null, to_jsonb(created)
  );
  return created;
end;
$$;

-- Approval ----------------------------------------------------------------------

-- Approves an occurrence the caller already locked. Used by approve_occurrence (a guardian)
-- and system_approve_due (the system, actor with a null profile_id).
create function public.approve_locked(target public.occurrences, actor public.occurrence_actor)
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
    and target.awaiting_confirmation_since > now() - public.rules_hours('autoApprovalAfterHours') then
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

create function public.approve_occurrence(occurrence_id uuid)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
begin
  return public.approve_locked(
    public.lock_occurrence_for(approve_occurrence.occurrence_id, actor),
    actor
  );
end;
$$;

-- Approves each id on its own: a failing id does not undo the others. Rule errors become a
-- result row; any other error is a bug and stops the whole call.
create function public.approve_occurrences(occurrence_ids uuid[])
returns table (occurrence_id uuid, result text, error_code text, detail jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
  item uuid;
  code text;
  detail_text text;
begin
  foreach item in array coalesce(approve_occurrences.occurrence_ids, '{}') loop
    occurrence_id := item;
    error_code := null;
    detail := null;
    begin
      perform public.approve_occurrence(item);
      result := 'approved';
    exception when sqlstate 'RL001' then
      get stacked diagnostics code = message_text, detail_text = pg_exception_detail;
      if code = 'already_approved' then
        result := 'already_approved';
        detail := nullif(detail_text, '')::jsonb;
      else
        result := 'error';
        error_code := code;
      end if;
    end;
    return next;
  end loop;
end;
$$;

-- The system approves every occurrence that has waited autoApprovalAfterHours or more.
-- Scheduled by pg_cron in a later migration. Returns how many it approved.
create function public.system_approve_due()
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
      and o.awaiting_confirmation_since <= now() - public.rules_hours('autoApprovalAfterHours')
    order by o.awaiting_confirmation_since
    for update skip locked
  loop
    perform public.approve_locked(target, system_actor);
    approved := approved + 1;
  end loop;
  return approved;
end;
$$;

-- Revision and correction ----------------------------------------------------------

create function public.request_revision(occurrence_id uuid, note text)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
  clean_note text;
begin
  before_row := public.lock_occurrence_for(request_revision.occurrence_id, actor);
  perform public.assert_transition(before_row.status, 'request_revision', actor);
  clean_note := public.normalize_revision_note(request_revision.note);

  update public.occurrences as o
  set status = 'in_review',
      awaiting_confirmation_since = null,
      revision_count = o.revision_count + 1,
      review_started_on = (now() at time zone public.family_timezone(o.family_id))::date,
      revision_note = clean_note,
      version = o.version + 1
  where o.id = before_row.id
  returning o.* into after_row;

  perform public.write_audit(
    after_row.family_id, actor.profile_id, 'request_revision', 'occurrence', after_row.id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- Serializes ledger writes of one child, so a balance read stays true until the transaction ends.
create function public.lock_child_ledger(child_id uuid)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('ledger:' || child_id::text, 0));
$$;

-- A guardian sends a done occurrence back to review, within the correction window.
-- The credit is reversed; when the child already spent part of it, the family absorbs the
-- difference, so the balance never goes below zero. Badges stay.
create function public.correct_occurrence(occurrence_id uuid, reason text)
returns public.occurrences
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.current_actor();
  before_row public.occurrences;
  after_row public.occurrences;
  clean_reason text;
  done_since timestamptz;
  credit public.ledger_entries;
  balance int;
  absorbed int := 0;
begin
  before_row := public.lock_occurrence_for(correct_occurrence.occurrence_id, actor);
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

  perform public.recalculate_skill_levels(after_row.id);

  -- The credit not reversed yet. None when the occurrence had no crystals.
  select l.* into credit
  from public.ledger_entries as l
  where l.occurrence_id = before_row.id
    and l.kind = 'credit'
    and not exists (select 1 from public.ledger_entries as r where r.reverses_id = l.id)
  order by l.created_at desc
  limit 1;

  if credit.id is not null then
    perform public.lock_child_ledger(credit.child_id);
    select coalesce(sum(l.amount), 0) into balance
    from public.ledger_entries as l
    where l.child_id = credit.child_id;

    if balance < credit.amount then
      absorbed := credit.amount - balance;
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
  return after_row;
end;
$$;

create function public.cancel_occurrence(occurrence_id uuid)
returns public.occurrences
language sql
security definer
set search_path = ''
as $$
  select public.move_occurrence(occurrence_id, 'cancel', 'canceled');
$$;

-- Function privileges -------------------------------------------------------------
-- Replaced functions (create or replace) keep their privileges. New ones start from
-- Supabase's default grants, so they are revoked here.

revoke execute on function
  public.raise_rule_error(text, jsonb),
  public.normalize_revision_note(text),
  public.rules_hours(text),
  public.ensure_alert_consistency(),
  public.alert_default_delivery(public.alert_kind),
  public.create_alert(uuid, public.alert_kind, uuid, uuid, uuid, jsonb),
  public.award_badge(uuid, public.badge_type, uuid),
  public.approve_locked(public.occurrences, public.occurrence_actor),
  public.lock_child_ledger(uuid)
from public, anon, authenticated, service_role;

-- Internal, but callable with the secret key, for the scheduler and the tests.
revoke execute on function public.system_approve_due() from public, anon, authenticated;
grant execute on function public.system_approve_due() to service_role;

revoke execute on function
  public.rule_error_codes(),
  public.mark_alerts_read(uuid[]),
  public.approve_occurrence(uuid),
  public.approve_occurrences(uuid[]),
  public.request_revision(uuid, text),
  public.correct_occurrence(uuid, text),
  public.cancel_occurrence(uuid)
from public, anon, service_role;

grant execute on function
  public.rule_error_codes(),
  public.mark_alerts_read(uuid[]),
  public.approve_occurrence(uuid),
  public.approve_occurrences(uuid[]),
  public.request_revision(uuid, text),
  public.correct_occurrence(uuid, text),
  public.cancel_occurrence(uuid)
to authenticated;
