-- B4-2: the web in real time (ADR-009) and the alerts center.
--
-- 1. Realtime: the guardians' web listens to its family on one channel. It already had occurrences,
--    tasks and help_requests; now the audit log (the system's changes, for the alerts center) and the
--    devices (the pairing dialog stops polling). Realtime checks each change against the subscriber's
--    select policies, with the subscriber's own token: "audit_log: guardians read the log of their
--    family" and "devices: guardians read the devices of the children of their family". A child reads
--    no audit entry, so receives none. The column privileges count too: devices.auth_user_id is not
--    granted to authenticated, so it is not in what reaches the web (a test checks it).
--    Deletes are not sent (RLS cannot check a row that is gone); nothing deletes these rows in the app.
alter publication supabase_realtime add table public.audit_log, public.devices;

-- 2. Read or not read, by guardian, for the system's changes the alerts center shows (entries of the
--    audit log with a null actor). One row per guardian and entry read. Written only by
--    mark_notices_read; each guardian reads only their own rows.
create table public.audit_log_reads (
  audit_id uuid not null references public.audit_log (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (audit_id, profile_id)
);

create index audit_log_reads_profile_id_idx on public.audit_log_reads (profile_id);

revoke all on public.audit_log_reads from anon, authenticated;
grant select on public.audit_log_reads to authenticated;

alter table public.audit_log_reads enable row level security;

create policy "audit_log_reads: guardians read their own reads"
on public.audit_log_reads
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and profile_id = (select (public.current_profile()).id)
);

-- The system's changes of the caller's family, newest first, each with the child and the task it is
-- about (when there is one) and whether this guardian read it. All the system's actions come back:
-- the core turns the ones it knows into notices and leaves the others out (kinds of later blocks).
create function public.list_system_notices(max_count int default 50)
returns table (
  id uuid,
  seq bigint,
  action text,
  entity text,
  entity_id uuid,
  created_at timestamptz,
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
    coalesce(a.after ->> 'child_id', a.before ->> 'child_id')::uuid,
    t.id,
    t.title,
    exists (
      select 1 from public.audit_log_reads as r
      where r.audit_id = a.id and r.profile_id = actor.profile_id
    )
  from public.audit_log as a
  left join public.tasks as t
    on t.family_id = a.family_id
    and t.id = (
      case a.entity
        when 'task' then a.entity_id
        when 'occurrence' then coalesce(a.after ->> 'task_id', a.before ->> 'task_id')::uuid
      end
    )
  where a.family_id = actor.family_id
    and a.actor_id is null
  order by a.seq desc
  limit least(greatest(coalesce(list_system_notices.max_count, 50), 1), 100);
end;
$$;

-- Marks the system's changes as read by the calling guardian. Ids of another family, or of entries
-- with an actor, are ignored. Returns how many were marked now.
create function public.mark_notices_read(audit_ids uuid[])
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
    and a.actor_id is null
  on conflict do nothing;
  get diagnostics marked = row_count;
  return marked;
end;
$$;

revoke execute on function public.list_system_notices(int), public.mark_notices_read(uuid[])
from public, anon, service_role;
grant execute on function public.list_system_notices(int), public.mark_notices_read(uuid[]) to authenticated;
