-- Ending a pairing code no longer assumes the clock only moves forward.
--
-- The cause of the intermittent 23514 (pairing_codes_expires_after_creation): create_pairing_code
-- ends the child's previous active code with expires_at = now(), and the check demanded
-- expires_at >= created_at. now() is the wall clock at the start of the transaction, and the wall
-- clock can step back: NTP, or Hyper-V time sync in WSL2 and Docker Desktop, corrects a clock that ran
-- ahead. A code created just before such a step has a created_at "in the future" of the next
-- transaction, and ending it then broke the check (seen locally: created_at 18:51:22.533, ended at
-- 18:51:21.102 by the next call).
--
-- The rule the check protected is about creating a code: it is valid for a positive time. That is
-- now checked when the code is inserted. Ending it early writes the clock as it is: a code whose
-- expires_at is before its created_at is simply not active (every reader asks expires_at > now()).
-- used_at <= expires_at keeps holding: pair_device writes used_at = now() only on a code with
-- expires_at > now(), in the same transaction.

alter table public.pairing_codes drop constraint pairing_codes_expires_after_creation;

-- A pairing code is a child's, created by a guardian of the same family, valid for a positive time.
create or replace function public.ensure_pairing_code_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  child_family uuid;
begin
  if tg_op = 'INSERT' and new.expires_at <= new.created_at then
    raise exception 'pairing_codes.expires_at must be after created_at' using errcode = 'check_violation';
  end if;

  select p.family_id into child_family from public.profiles as p where p.id = new.child_id and p.kind = 'child';
  if child_family is null then
    raise exception 'pairing_codes.child_id must reference a child profile' using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.profiles as p
    where p.id = new.created_by and p.family_id = child_family and p.kind = 'guardian'
  ) then
    raise exception 'pairing_codes.created_by must reference a guardian of the child''s family'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.ensure_pairing_code_consistency() from public, anon, authenticated;
