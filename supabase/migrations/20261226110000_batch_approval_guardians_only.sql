-- B4-1: the confirmation queue of the web approves in batch with approve_occurrences.
-- Two changes to the function of the guardian actions:
-- 1. Only a guardian calls it: a child (or an anonymous user) gets not_allowed_for_actor for the
--    whole call, as with approve_occurrence, instead of one error row per id.
-- 2. An id repeated in the array is approved once (the first time it appears), so a double tap
--    never reports "already approved by you" for the same item.
-- Each id is still approved on its own by approve_occurrence (lock, transition, credit with the
-- idempotency key, audit_log): a failing id does not undo the others.

create or replace function public.approve_occurrences(occurrence_ids uuid[])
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
  perform public.require_guardian();

  for item in
    select ids.id
    from unnest(coalesce(approve_occurrences.occurrence_ids, '{}')) with ordinality as ids (id, position)
    where ids.id is not null
    group by ids.id
    order by min(ids.position)
  loop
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
