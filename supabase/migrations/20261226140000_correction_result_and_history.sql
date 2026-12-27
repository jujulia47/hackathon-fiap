-- B4-3: correcting an approval from the web.
--
-- 1. already_corrected: two guardians correct the same occurrence at once. The second one waits on
--    the occurrence's lock and then finds it already in review because of the first: instead of a
--    plain invalid_transition it gets who corrected it, when, and the note (like already_approved).
-- 2. correct_occurrence returns what the correction did, not only the occurrence: the crystals
--    reversed and how many of them the family absorbed (the child had already spent them). Same
--    rules as before (ADR-004): reversal, new cycle, family_adjustment, footprints removed.
-- 3. correction_preview: the credit a correction would reverse and the child's balance now, for the
--    dialog to say it in plain words before the guardian confirms.
-- 4. The alerts center shows the corrections made by the other guardians ("Ana corrigiu a aprovação
--    de Arrumar a mochila"), next to the system's changes, read or not read per guardian.

-- Same list as RULE_ERROR_CODES in packages/core/src/tasks/rule-errors.ts. A test compares them.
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
    'already_corrected'
  ];
$$;

drop function public.correct_occurrence(uuid, text);

-- A guardian sends a done occurrence back to review, within the correction window. The credit is
-- reversed; when the child already spent part of it, the family absorbs the difference, so the
-- balance never goes below zero. Badges stay. Returns { occurrence, reversed, absorbed }.
create function public.correct_occurrence(occurrence_id uuid, reason text)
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

  perform public.recalculate_skill_levels(after_row.id);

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

-- What a correction of this occurrence would reverse now: the credit not reversed yet (0 without
-- crystals) and the child's balance. The split (from the balance, absorbed by the family) is the
-- core's correctionSplit, the same rule as correct_occurrence. Guardians of the family only.
create function public.correction_preview(occurrence_id uuid)
returns table (credit int, balance int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.occurrence_actor := public.require_guardian();
  target public.occurrences;
begin
  select o.* into target
  from public.occurrences as o
  where o.id = correction_preview.occurrence_id and o.family_id = actor.family_id;
  if target.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  return query
  select
    coalesce((
      select l.amount
      from public.ledger_entries as l
      where l.occurrence_id = target.id
        and l.kind = 'credit'
        and not exists (select 1 from public.ledger_entries as r where r.reverses_id = l.id)
      order by l.occurrence_cycle desc, l.created_at desc
      limit 1
    ), 0),
    coalesce((select sum(l.amount) from public.ledger_entries as l where l.child_id = target.child_id), 0)::int;
end;
$$;

-- The alerts center: the system's changes and, since B4-3, the corrections made by the other
-- guardians (never the caller's own), each with who made it.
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
  read boolean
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
    )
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
    and (
      a.actor_id is null
      or (a.action = 'correct' and a.entity = 'occurrence' and a.actor_id <> actor.profile_id)
    )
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
    and (
      a.actor_id is null
      or (a.action = 'correct' and a.entity = 'occurrence' and a.actor_id <> actor.profile_id)
    )
  on conflict do nothing;
  get diagnostics marked = row_count;
  return marked;
end;
$$;

revoke execute on function
  public.correct_occurrence(uuid, text),
  public.correction_preview(uuid),
  public.list_system_notices(int)
from public, anon, service_role;
grant execute on function
  public.correct_occurrence(uuid, text),
  public.correction_preview(uuid),
  public.list_system_notices(int)
to authenticated;
