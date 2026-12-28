-- B4-7: a one-off task follows the same postpone limit as a recurring one (child 1, teen 2 per
-- task in the day). Before, a one-off task had no daily limit before its due date and could not be
-- postponed after it. Since B4-5 the new time is today only, so the exemption no longer made sense:
-- moving a task to another day is editing it, which is the guardians'.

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

  -- checkPostpone in the core: the same limit for every task, recurring or one-off (child 1, teen 2
  -- per task in the day), counted in the audit log. A guardian's postpone does not count.
  if is_child then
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
