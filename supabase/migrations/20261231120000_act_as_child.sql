-- B4-8, ADR-019: "Usar como [filho]" on a guardian's phone. The session stays the guardian's; one
-- function, act_as_child, runs a child's action as that child, only for a guardian of the same family
-- and only for the child's own actions (a fixed list). Inside it, and only for that transaction,
-- current_actor() answers with the child, so every rule of the action (transitions, the postpone
-- limit, the child's own occurrences) is the child's, and the audit log writes the child as the actor
-- and the guardian as who had the phone (acting_guardian_id). Nothing is paired: the child's own
-- phone keeps its pairing.

-- The audit log: who had the phone ------------------------------------------------------------------

-- Null for every entry not written inside act_as_child. Filled by the column's default
-- (acting_guardian_id()), so no writer of the log has to remember it, and it cannot be forged: the
-- guardian is always the caller of the request, never a value passed in.
alter table public.audit_log add column acting_guardian_id uuid references public.profiles (id);

create index audit_log_acting_guardian_id_idx on public.audit_log (acting_guardian_id)
where acting_guardian_id is not null;

comment on column public.audit_log.acting_guardian_id is
  'The guardian whose phone was in child mode ("Usar como"), when actor_id is the child. Null otherwise. ADR-019.';

-- The child the transaction acts as: set only by act_as_child, local to its transaction.
create function public.acting_child_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('app.acting_child_id', true), '')::uuid;
$$;

-- The guardian who called act_as_child: the request's own user, never the setting's value.
create function public.acting_guardian_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select g.id
  from public.profiles as g
  where public.acting_child_id() is not null
    and g.user_id = auth.uid()
    and g.kind = 'guardian';
$$;

alter table public.audit_log alter column acting_guardian_id set default public.acting_guardian_id();

-- The actor -----------------------------------------------------------------------------------------

-- As before, unless the transaction acts as a child: then the child, after checking again that the
-- caller is a guardian (not anonymous) of the child's family. The check is here too, and not only in
-- act_as_child, so the setting alone never makes anyone a child.
create or replace function public.current_actor()
returns public.occurrence_actor
language plpgsql
stable
set search_path = ''
as $$
declare
  child_id uuid := public.acting_child_id();
  actor public.occurrence_actor;
begin
  if child_id is null then
    select p.id, p.family_id, p.kind, d.mode
    into actor
    from public.current_profile() as p
    left join public.child_details as d on d.profile_id = p.id;
    return actor;
  end if;

  if public.is_anonymous_user() then
    perform public.raise_rule_error('not_allowed_for_actor');
  end if;
  select c.id, c.family_id, c.kind, d.mode
  into actor
  from public.profiles as c
  join public.child_details as d on d.profile_id = c.id
  join public.profiles as g on g.family_id = c.family_id and g.kind = 'guardian' and g.user_id = auth.uid()
  where c.id = child_id and c.kind = 'child';
  if actor.profile_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  return actor;
end;
$$;

-- Acting as the child ----------------------------------------------------------------------------

-- Runs one of the child's actions as the child. The guardian must be of the child's family (another
-- family's child, or a profile that is not a child: not_found, the same as one that does not exist).
-- A child or an anonymous user calling it: not_allowed_for_actor. An action not in the list:
-- invalid_input. Answers what the action's own function answers, as json (the same row).
create function public.act_as_child(child_id uuid, action text, args jsonb default '{}'::jsonb)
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
    else
      perform public.raise_rule_error('invalid_input');
  end case;

  -- Back to the caller for anything after this in the same transaction.
  perform set_config('app.acting_child_id', '', true);
  return result;
end;
$$;

revoke execute on function public.acting_child_id(), public.acting_guardian_id() from public, anon, authenticated;
revoke execute on function public.act_as_child(uuid, text, jsonb) from public, anon;
grant execute on function public.act_as_child(uuid, text, jsonb) to authenticated;
