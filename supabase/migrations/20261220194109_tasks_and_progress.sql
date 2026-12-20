-- Tasks, occurrences and progress (skills, footprints, badges and the crystal ledger).
-- Users only read: guardians read their whole family, a child reads their own rows.
-- Every write goes through security definer functions in a later migration.
-- Enum values match packages/core, so the infrastructure package needs no translation.

-- Types ---------------------------------------------------------------------

create type public.task_category as enum ('home', 'school', 'self_care', 'family', 'leisure');
create type public.task_status as enum ('active', 'paused', 'canceled');
create type public.occurrence_status as enum (
  'todo',
  'in_progress',
  'paused',
  'awaiting_confirmation',
  'in_review',
  'done',
  'not_done',
  'canceled'
);
create type public.occurrence_mark as enum ('independent', 'reminded', 'helped');
create type public.skill_level as enum ('with_help', 'with_reminder', 'independent');
create type public.confirmation_released_by as enum ('guardians', 'suggestion', 'app');
create type public.choice_group_kind as enum ('order', 'one_of_three');
create type public.badge_type as enum (
  'first_task',
  'step_by_step',
  'focus',
  'path_opened',
  'on_my_own',
  'trust',
  'map_revealed',
  'did_not_give_up',
  'i_decide',
  'prepared',
  'family_moment',
  'my_proposal',
  'new_agreement',
  'my_week'
);
create type public.ledger_kind as enum ('credit', 'redemption', 'reversal', 'family_adjustment');

-- Shared helpers ------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Days of the week 0 (Sunday) to 6, no repeats and no nulls.
create function public.is_valid_days_of_week(days smallint[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
    and array_position(days, null) is null
    and cardinality(days) = (select count(distinct day) from unnest(days) as day);
$$;

-- Raises unless the profile is a child of the family.
create function public.assert_child_of_family(child_id uuid, family_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles as p
    where p.id = assert_child_of_family.child_id
      and p.family_id = assert_child_of_family.family_id
      and p.kind = 'child'
  ) then
    raise exception 'child_id must reference a child profile of the same family'
      using errcode = 'check_violation';
  end if;
end;
$$;

-- Raises unless the profile belongs to the family. Null passes: the column is optional.
create function public.assert_profile_of_family(profile_id uuid, family_id uuid, column_name text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if profile_id is not null and not exists (
    select 1
    from public.profiles as p
    where p.id = assert_profile_of_family.profile_id
      and p.family_id = assert_profile_of_family.family_id
  ) then
    raise exception '% must reference a profile of the same family', column_name
      using errcode = 'check_violation';
  end if;
end;
$$;

-- Raises unless the skill is a default skill or belongs to the family.
create function public.assert_skill_available(skill_id uuid, family_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.skills as s
    where s.id = assert_skill_available.skill_id
      and (s.family_id is null or s.family_id = assert_skill_available.family_id)
  ) then
    raise exception 'skill_id must reference a default skill or a skill of the same family'
      using errcode = 'check_violation';
  end if;
end;
$$;

-- Tables --------------------------------------------------------------------

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  -- Null for the default skills, which every family uses.
  family_id uuid references public.families (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  icon text not null,
  description text not null,
  -- Child modes the skill applies to.
  modes public.child_mode[] not null check (cardinality(modes) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (family_id, name)
);

create table public.child_skills (
  child_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  active boolean not null default true,
  level public.skill_level not null default 'with_help',
  level_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (child_id, skill_id)
);

create index child_skills_skill_id_idx on public.child_skills (skill_id);

create table public.choice_groups (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  kind public.choice_group_kind not null,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index choice_groups_family_id_idx on public.choice_groups (family_id);
create index choice_groups_child_id_idx on public.choice_groups (child_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  icon text not null,
  category public.task_category not null,
  needs_confirmation boolean not null default false,
  -- Who removed the confirmation: the guardians, an accepted suggestion or the app's automatic
  -- release. Null while the task needs confirmation, or when it never needed it.
  confirmation_released_by public.confirmation_released_by,
  crystals int not null default 0 check (crystals >= 0),
  timer_minutes int check (timer_minutes > 0),
  days_of_week smallint[] not null default '{}' check (public.is_valid_days_of_week(days_of_week)),
  time_of_day time not null,
  due_date date,
  choice_group_id uuid references public.choice_groups (id) on delete set null,
  status public.task_status not null default 'active',
  version int not null default 1,
  -- No action on delete: a profile with tasks is only removed together with its family.
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_released_only_without_confirmation check (
    not needs_confirmation or confirmation_released_by is null
  ),
  -- One-off (a due date, no days) or recurring (days, no due date).
  constraint tasks_one_off_or_recurring check (
    (due_date is not null and cardinality(days_of_week) = 0)
    or (due_date is null and cardinality(days_of_week) > 0)
  )
);

create index tasks_family_id_idx on public.tasks (family_id);
create index tasks_child_id_idx on public.tasks (child_id);
create index tasks_choice_group_id_idx on public.tasks (choice_group_id);
create index tasks_created_by_idx on public.tasks (created_by);

create table public.task_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  position smallint not null check (position >= 0),
  text text not null check (btrim(text) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, position)
);

create table public.task_skills (
  task_id uuid not null references public.tasks (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (task_id, skill_id)
);

create index task_skills_skill_id_idx on public.task_skills (skill_id);
-- At most one primary skill per task. Having one is checked by the function that saves tasks.
create unique index task_skills_one_primary_idx on public.task_skills (task_id) where is_primary;

create table public.occurrences (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  -- Local date in the family's timezone.
  day date not null,
  scheduled_at timestamptz not null,
  status public.occurrence_status not null default 'todo',
  -- Copied from the task when the occurrence is generated.
  crystals int not null check (crystals >= 0),
  needs_confirmation boolean not null,
  postpone_count int not null default 0 check (postpone_count >= 0),
  -- Only the child's postpones: they count for the daily limit and for the mark.
  child_postpone_count int not null default 0
    check (child_postpone_count >= 0 and child_postpone_count <= postpone_count),
  reminders_sent int not null default 0 check (reminders_sent >= 0),
  revision_count int not null default 0 check (revision_count >= 0),
  -- Each correction reverses the credit and starts a new cycle, which can earn a new credit.
  correction_count int not null default 0 check (correction_count >= 0),
  completed_step_positions smallint[] not null default '{}'
    check (0 <= all (completed_step_positions)),
  mark public.occurrence_mark,
  awaiting_confirmation_since timestamptz,
  done_at timestamptz,
  -- Null with approved_at set means the system approved it.
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  review_started_on date,
  revision_note text,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, day),
  -- The core rules read these fields in these statuses.
  constraint occurrences_mark_only_when_done check (mark is null or status = 'done'),
  constraint occurrences_done_has_done_at check (status <> 'done' or done_at is not null),
  constraint occurrences_awaiting_has_since check (
    status <> 'awaiting_confirmation' or awaiting_confirmation_since is not null
  ),
  constraint occurrences_in_review_has_start check (
    status <> 'in_review' or review_started_on is not null
  )
);

create index occurrences_family_id_idx on public.occurrences (family_id);
create index occurrences_child_id_day_idx on public.occurrences (child_id, day);
create index occurrences_status_awaiting_idx on public.occurrences (status, awaiting_confirmation_since);
create index occurrences_approved_by_idx on public.occurrences (approved_by);

create table public.help_requests (
  id uuid primary key default gen_random_uuid(),
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  step_position smallint check (step_position >= 0),
  attended_by uuid references public.profiles (id) on delete set null,
  attended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index help_requests_occurrence_id_idx on public.help_requests (occurrence_id);
create index help_requests_attended_by_idx on public.help_requests (attended_by);

-- One footprint per done occurrence and skill of its task.
create table public.footprints (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  mark public.occurrence_mark not null,
  -- 1 for the task's primary skill, 0.5 for a secondary one.
  weight numeric not null check (weight in (1, 0.5)),
  -- Set when a correction takes the footprint back.
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index footprints_family_id_idx on public.footprints (family_id);
create index footprints_occurrence_id_idx on public.footprints (occurrence_id);
create index footprints_child_id_idx on public.footprints (child_id);
create index footprints_skill_id_idx on public.footprints (skill_id);
-- One active footprint per occurrence and skill. A correction sets removed_at, and redoing the
-- task leaves a new footprint.
create unique index footprints_one_active_idx on public.footprints (occurrence_id, skill_id)
where removed_at is null;

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.profiles (id) on delete cascade,
  type public.badge_type not null,
  skill_id uuid references public.skills (id) on delete cascade,
  earned_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique nulls not distinct (child_id, type, skill_id)
);

create index badges_skill_id_idx on public.badges (skill_id);

-- Append only: nobody updates or deletes an entry, not even the service role. A mistake is
-- fixed with a reversal. Removing a family still cascades, as the table owner.
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  child_id uuid not null references public.profiles (id) on delete cascade,
  amount int not null check (amount <> 0),
  kind public.ledger_kind not null,
  -- No action on delete: an occurrence with crystals is only removed with its family.
  occurrence_id uuid references public.occurrences (id),
  -- Credits only: occurrences.correction_count when the credit was given.
  occurrence_cycle int check (occurrence_cycle >= 0),
  reverses_id uuid references public.ledger_entries (id),
  -- Null means the system.
  author_id uuid references public.profiles (id),
  idempotency_key text not null unique,
  reason text,
  created_at timestamptz not null default now(),
  constraint ledger_credit_has_occurrence check (
    kind <> 'credit' or (occurrence_id is not null and amount > 0)
  ),
  constraint ledger_cycle_only_on_credit check ((kind = 'credit') = (occurrence_cycle is not null)),
  constraint ledger_redemption_is_negative check (kind <> 'redemption' or amount < 0),
  constraint ledger_reversal_has_target check ((kind = 'reversal') = (reverses_id is not null))
);

create index ledger_entries_family_id_idx on public.ledger_entries (family_id);
create index ledger_entries_child_id_idx on public.ledger_entries (child_id);
create index ledger_entries_occurrence_id_idx on public.ledger_entries (occurrence_id);
create index ledger_entries_author_id_idx on public.ledger_entries (author_id);
-- One credit per occurrence and cycle, and one reversal per entry.
create unique index ledger_entries_one_credit_idx on public.ledger_entries (occurrence_id, occurrence_cycle)
where kind = 'credit';
create unique index ledger_entries_one_reversal_idx on public.ledger_entries (reverses_id)
where kind = 'reversal';

-- RLS of ledger_entries applies: each user only adds up the entries they can read.
-- A child with no entry has no row; the apps show 0.
create view public.child_balances
with (security_invoker = true)
as
select child_id, sum(amount)::int as balance
from public.ledger_entries
group by child_id;

-- updated_at ----------------------------------------------------------------

create trigger skills_set_updated_at before update on public.skills
for each row execute function public.set_updated_at();
create trigger child_skills_set_updated_at before update on public.child_skills
for each row execute function public.set_updated_at();
create trigger choice_groups_set_updated_at before update on public.choice_groups
for each row execute function public.set_updated_at();
create trigger tasks_set_updated_at before update on public.tasks
for each row execute function public.set_updated_at();
create trigger task_steps_set_updated_at before update on public.task_steps
for each row execute function public.set_updated_at();
create trigger task_skills_set_updated_at before update on public.task_skills
for each row execute function public.set_updated_at();
create trigger occurrences_set_updated_at before update on public.occurrences
for each row execute function public.set_updated_at();
create trigger help_requests_set_updated_at before update on public.help_requests
for each row execute function public.set_updated_at();
create trigger footprints_set_updated_at before update on public.footprints
for each row execute function public.set_updated_at();

-- Integrity across tables ---------------------------------------------------
-- A check constraint cannot read another table, so these triggers keep the family rules.

create function public.ensure_child_skill_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  child_family uuid;
begin
  select p.family_id into child_family
  from public.profiles as p
  where p.id = new.child_id and p.kind = 'child';
  if child_family is null then
    raise exception 'child_skills.child_id must reference a child profile'
      using errcode = 'check_violation';
  end if;
  perform public.assert_skill_available(new.skill_id, child_family);
  return new;
end;
$$;

create trigger child_skills_consistency
before insert or update of child_id, skill_id on public.child_skills
for each row execute function public.ensure_child_skill_consistency();

create function public.ensure_choice_group_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.assert_child_of_family(new.child_id, new.family_id);
  return new;
end;
$$;

create trigger choice_groups_consistency
before insert or update of family_id, child_id on public.choice_groups
for each row execute function public.ensure_choice_group_consistency();

create function public.ensure_task_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.assert_child_of_family(new.child_id, new.family_id);
  perform public.assert_profile_of_family(new.created_by, new.family_id, 'tasks.created_by');
  if new.choice_group_id is not null and not exists (
    select 1
    from public.choice_groups as g
    where g.id = new.choice_group_id
      and g.family_id = new.family_id
      and g.child_id = new.child_id
  ) then
    raise exception 'tasks.choice_group_id must reference a group of the same family and child'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tasks_consistency
before insert or update of family_id, child_id, created_by, choice_group_id on public.tasks
for each row execute function public.ensure_task_consistency();

create function public.ensure_task_skill_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  task_family uuid;
begin
  -- Locks the task, so two inserts at the same time cannot both pass the limit.
  select t.family_id into task_family
  from public.tasks as t
  where t.id = new.task_id
  for update;

  perform public.assert_skill_available(new.skill_id, task_family);

  if (
    select count(*)
    from public.task_skills as ts
    where ts.task_id = new.task_id
      and ts.skill_id <> new.skill_id
  ) >= 3 then
    raise exception 'a task has at most 3 skills'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger task_skills_consistency
before insert or update of task_id, skill_id on public.task_skills
for each row execute function public.ensure_task_skill_consistency();

create function public.ensure_occurrence_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.tasks as t
    where t.id = new.task_id
      and t.family_id = new.family_id
      and t.child_id = new.child_id
  ) then
    raise exception 'occurrences.family_id and child_id must match the task'
      using errcode = 'check_violation';
  end if;
  perform public.assert_child_of_family(new.child_id, new.family_id);
  perform public.assert_profile_of_family(new.approved_by, new.family_id, 'occurrences.approved_by');
  return new;
end;
$$;

create trigger occurrences_consistency
before insert or update of family_id, task_id, child_id, approved_by on public.occurrences
for each row execute function public.ensure_occurrence_consistency();

create function public.ensure_help_request_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  occurrence_family uuid;
begin
  select o.family_id into occurrence_family
  from public.occurrences as o
  where o.id = new.occurrence_id;
  perform public.assert_profile_of_family(new.attended_by, occurrence_family, 'help_requests.attended_by');
  return new;
end;
$$;

create trigger help_requests_consistency
before insert or update of occurrence_id, attended_by on public.help_requests
for each row execute function public.ensure_help_request_consistency();

create function public.ensure_footprint_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.occurrences as o
    where o.id = new.occurrence_id
      and o.family_id = new.family_id
      and o.child_id = new.child_id
  ) then
    raise exception 'footprints.family_id and child_id must match the occurrence'
      using errcode = 'check_violation';
  end if;
  perform public.assert_skill_available(new.skill_id, new.family_id);
  return new;
end;
$$;

create trigger footprints_consistency
before insert or update of family_id, occurrence_id, child_id, skill_id on public.footprints
for each row execute function public.ensure_footprint_consistency();

create function public.ensure_badge_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  child_family uuid;
begin
  select p.family_id into child_family
  from public.profiles as p
  where p.id = new.child_id and p.kind = 'child';
  if child_family is null then
    raise exception 'badges.child_id must reference a child profile'
      using errcode = 'check_violation';
  end if;
  if new.skill_id is not null then
    perform public.assert_skill_available(new.skill_id, child_family);
  end if;
  return new;
end;
$$;

create trigger badges_consistency
before insert or update of child_id, skill_id on public.badges
for each row execute function public.ensure_badge_consistency();

create function public.ensure_ledger_entry_consistency()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.assert_child_of_family(new.child_id, new.family_id);
  perform public.assert_profile_of_family(new.author_id, new.family_id, 'ledger_entries.author_id');
  if new.occurrence_id is not null and not exists (
    select 1
    from public.occurrences as o
    where o.id = new.occurrence_id
      and o.family_id = new.family_id
      and o.child_id = new.child_id
  ) then
    raise exception 'ledger_entries.occurrence_id must reference an occurrence of the same child'
      using errcode = 'check_violation';
  end if;
  if new.reverses_id is not null and not exists (
    select 1
    from public.ledger_entries as l
    where l.id = new.reverses_id
      and l.child_id = new.child_id
      and l.kind <> 'reversal'
  ) then
    raise exception 'ledger_entries.reverses_id must reference an entry of the same child that is not a reversal'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Insert only: the table accepts no update.
create trigger ledger_entries_consistency
before insert on public.ledger_entries
for each row execute function public.ensure_ledger_entry_consistency();

-- Function privileges -------------------------------------------------------
-- Helpers are for triggers and checks only, not for the API.

revoke execute on function
  public.set_updated_at(),
  public.is_valid_days_of_week(smallint[]),
  public.assert_child_of_family(uuid, uuid),
  public.assert_profile_of_family(uuid, uuid, text),
  public.assert_skill_available(uuid, uuid),
  public.ensure_child_skill_consistency(),
  public.ensure_choice_group_consistency(),
  public.ensure_task_consistency(),
  public.ensure_task_skill_consistency(),
  public.ensure_occurrence_consistency(),
  public.ensure_help_request_consistency(),
  public.ensure_footprint_consistency(),
  public.ensure_badge_consistency(),
  public.ensure_ledger_entry_consistency()
from public, anon, authenticated;

-- Default skills ------------------------------------------------------------
-- Reference data shared by every family, not demo data.

insert into public.skills (family_id, name, icon, description, modes) values
  (null, 'Cuidado comigo', 'self_care', 'Higiene, alimentação, sono e cuidado com o corpo.', '{child,teen}'),
  (null, 'Organização', 'organization', 'Guardar, arrumar e preparar as próprias coisas.', '{child,teen}'),
  (null, 'Casa e família', 'home', 'Ajudar em casa e participar da vida da família.', '{child,teen}'),
  (null, 'Escola e estudos', 'school', 'Lição de casa, leitura e preparação para a escola.', '{child,teen}'),
  (null, 'Tempo e rotina', 'time', 'Cumprir horários e seguir a rotina do dia.', '{child,teen}'),
  (null, 'Dinheiro', 'money', 'Planejar, guardar e decidir como usar o dinheiro.', '{teen}');

-- Privileges ----------------------------------------------------------------
-- Supabase grants everything on new public tables to anon and authenticated.
-- Start from nothing and grant only select: every write goes through functions.

revoke all on
  public.skills,
  public.child_skills,
  public.choice_groups,
  public.tasks,
  public.task_steps,
  public.task_skills,
  public.occurrences,
  public.help_requests,
  public.footprints,
  public.badges,
  public.ledger_entries,
  public.child_balances
from anon, authenticated;

-- The ledger stays append only for the service role too.
revoke update, delete, truncate on public.ledger_entries from service_role;

grant select on
  public.skills,
  public.child_skills,
  public.choice_groups,
  public.tasks,
  public.task_steps,
  public.task_skills,
  public.occurrences,
  public.help_requests,
  public.footprints,
  public.badges,
  public.child_balances
to authenticated;

-- Every column except idempotency_key, which only the writing functions use.
grant select (
  id,
  family_id,
  child_id,
  amount,
  kind,
  occurrence_id,
  occurrence_cycle,
  reverses_id,
  author_id,
  reason,
  created_at
) on public.ledger_entries to authenticated;

-- Row level security ----------------------------------------------------------
-- Only select policies. A guardian reads the whole family; a child reads their own rows.
-- Child tables without child_id (steps, task skills, help requests) follow their parent row,
-- whose own policies already filter it.

alter table public.skills enable row level security;
alter table public.child_skills enable row level security;
alter table public.choice_groups enable row level security;
alter table public.tasks enable row level security;
alter table public.task_steps enable row level security;
alter table public.task_skills enable row level security;
alter table public.occurrences enable row level security;
alter table public.help_requests enable row level security;
alter table public.footprints enable row level security;
alter table public.badges enable row level security;
alter table public.ledger_entries enable row level security;

create policy "skills: users read the default skills and the ones of their family"
on public.skills
for select
to authenticated
using (family_id is null or family_id = (select public.current_family_id()));

create policy "child_skills: guardians read the skills of the children in their family"
on public.child_skills
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and exists (
    select 1
    from public.profiles as p
    where p.id = child_skills.child_id
      and p.family_id = (select public.current_family_id())
  )
);

create policy "child_skills: children read their own"
on public.child_skills
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

create policy "choice_groups: guardians read the groups of their family"
on public.choice_groups
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

create policy "choice_groups: children read their own"
on public.choice_groups
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

create policy "tasks: guardians read the tasks of their family"
on public.tasks
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

create policy "tasks: children read their own"
on public.tasks
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

create policy "task_steps: users read the steps of the tasks they can read"
on public.task_steps
for select
to authenticated
using (exists (select 1 from public.tasks as t where t.id = task_steps.task_id));

create policy "task_skills: users read the skills of the tasks they can read"
on public.task_skills
for select
to authenticated
using (exists (select 1 from public.tasks as t where t.id = task_skills.task_id));

create policy "occurrences: guardians read the occurrences of their family"
on public.occurrences
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

create policy "occurrences: children read their own"
on public.occurrences
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

create policy "help_requests: users read the requests of the occurrences they can read"
on public.help_requests
for select
to authenticated
using (exists (select 1 from public.occurrences as o where o.id = help_requests.occurrence_id));

create policy "footprints: guardians read the footprints of their family"
on public.footprints
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

create policy "footprints: children read their own"
on public.footprints
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

create policy "badges: guardians read the badges of the children in their family"
on public.badges
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and exists (
    select 1
    from public.profiles as p
    where p.id = badges.child_id
      and p.family_id = (select public.current_family_id())
  )
);

create policy "badges: children read their own"
on public.badges
for select
to authenticated
using (child_id = (select (public.current_profile()).id));

create policy "ledger_entries: guardians read the entries of their family"
on public.ledger_entries
for select
to authenticated
using (
  (select (public.current_profile()).kind) = 'guardian'
  and family_id = (select public.current_family_id())
);

create policy "ledger_entries: children read their own"
on public.ledger_entries
for select
to authenticated
using (child_id = (select (public.current_profile()).id));
