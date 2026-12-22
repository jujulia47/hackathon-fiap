-- Family management: the first access (a family and its first guardian), editing the family,
-- adding and editing children, and the guardian's own profile. Same pattern as the task functions:
-- security definer, search_path = '', current_actor / require_guardian, write_audit and
-- raise_rule_error (SQLSTATE RL001). No new direct write is granted.
--
-- A child profile has no user until the pairing (block 3): profiles.user_id becomes optional for
-- children. Every helper and policy finds the actor by user_id = auth.uid(), and a null user_id
-- never equals anything, so a child without a user is simply never the actor.
--
-- Not here, on purpose:
-- - Changing a child's mode: block 7 (turning into a teen, effective from the next day).
-- - Removing a child: the privacy block (deleting a minor's data).

-- Avatar palette -----------------------------------------------------------------

-- Same names and order as AVATAR_COLORS in packages/core/src/profiles/avatar-colors.ts.
-- A test compares the two.
create function public.avatar_colors()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['terracotta', 'forest', 'gold', 'dusk', 'plum', 'teal', 'rose', 'slate'];
$$;

-- Values from before the palette (accent names, hex) become the first color.
update public.profiles
set avatar_color = 'terracotta'
where not (avatar_color = any (public.avatar_colors()));

alter table public.profiles
  add constraint profiles_avatar_color_in_palette check (avatar_color = any (public.avatar_colors()));

-- A child gets a user only at the pairing --------------------------------------------

alter table public.profiles alter column user_id drop not null;

-- The unique constraint stays: many children without a user is fine (nulls are distinct).
alter table public.profiles
  add constraint profiles_guardian_has_user check (kind <> 'guardian' or user_id is not null);

comment on column public.profiles.user_id is
  'Auth user of the profile. Required for guardians; a child gets one only at the pairing.';

-- Birth month: always the first day of the month ---------------------------------------

update public.child_details
set birth_month = date_trunc('month', birth_month)::date
where extract(day from birth_month) <> 1;

alter table public.child_details
  add constraint child_details_birth_month_first_day check (extract(day from birth_month) = 1);

-- Internal helpers ---------------------------------------------------------------

-- A display name: 1 to max_length characters, no spaces at the ends. Otherwise invalid_input.
create function public.assert_valid_name(value text, max_length int)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if value is null
    or char_length(value) not between 1 and max_length
    or value ~ '^\s|\s$'
  then
    perform public.raise_rule_error('invalid_input');
  end if;
end;
$$;

create function public.assert_avatar_color(value text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if value is null or not (value = any (public.avatar_colors())) then
    perform public.raise_rule_error('invalid_input');
  end if;
end;
$$;

create function public.assert_timezone(value text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if value is null or not exists (
    select 1 from pg_catalog.pg_timezone_names as z where z.name = value
  ) then
    perform public.raise_rule_error('invalid_input');
  end if;
end;
$$;

-- The first day of the birth month, after checking it against today in the family's timezone:
-- not in the future, and an age (in whole years, by month) from 5 to 18. Otherwise invalid_input.
create function public.normalize_birth_month(birth_month date, family_id uuid)
returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  month date;
  current_month date;
  age_in_months int;
begin
  if birth_month is null then
    perform public.raise_rule_error('invalid_input');
  end if;
  month := date_trunc('month', birth_month)::date;
  current_month := date_trunc('month', now() at time zone public.family_timezone(family_id))::date;
  age_in_months := (extract(year from current_month)::int * 12 + extract(month from current_month)::int)
    - (extract(year from month)::int * 12 + extract(month from month)::int);
  if month > current_month or age_in_months / 12 not between 5 and 18 then
    perform public.raise_rule_error('invalid_input');
  end if;
  return month;
end;
$$;

-- A child's profile with its details (never the PIN hash), for the audit log.
create function public.child_snapshot(child_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select to_jsonb(p) || jsonb_build_object('details', to_jsonb(d) - 'pin_hash')
  from public.profiles as p
  left join public.child_details as d on d.profile_id = p.id
  where p.id = $1;
$$;

-- Locks a child of the actor's family, or raises not_found.
create function public.lock_child_for(target_id uuid, actor public.occurrence_actor)
returns public.profiles
language plpgsql
set search_path = ''
as $$
declare
  found_row public.profiles;
begin
  select p.* into found_row
  from public.profiles as p
  where p.id = target_id and p.family_id = actor.family_id and p.kind = 'child'
  for update;
  if found_row.id is null then
    perform public.raise_rule_error('not_found');
  end if;
  return found_row;
end;
$$;

-- Context of the signed-in user --------------------------------------------------------

-- The profile, its family and, for a child, the mode. Null when the user has no profile yet:
-- the web sends them to the first access.
create function public.get_my_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'id', p.id,
      'kind', p.kind,
      'display_name', p.display_name,
      'avatar_color', p.avatar_color
    ),
    'family', jsonb_build_object('id', f.id, 'name', f.name, 'timezone', f.timezone),
    'mode', d.mode
  )
  from public.profiles as p
  join public.families as f on f.id = p.family_id
  left join public.child_details as d on d.profile_id = p.id
  where p.user_id = auth.uid();
$$;

-- First access ---------------------------------------------------------------------

-- Creates the family and its first guardian, linked to the signed-in user. Returns the new
-- context (same shape as get_my_context). A user that already has a profile: invalid_transition.
create function public.create_family(
  family_name text,
  display_name text,
  avatar_color text,
  timezone text default 'America/Sao_Paulo'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  caller_id uuid := auth.uid();
  new_family public.families;
  new_profile public.profiles;
begin
  if caller_id is null then
    perform public.raise_rule_error('not_found');
  end if;
  if exists (select 1 from public.profiles as p where p.user_id = caller_id) then
    perform public.raise_rule_error('invalid_transition');
  end if;

  perform public.assert_valid_name(create_family.family_name, 60);
  perform public.assert_valid_name(create_family.display_name, 40);
  perform public.assert_avatar_color(create_family.avatar_color);
  perform public.assert_timezone(create_family.timezone);

  insert into public.families (name, timezone)
  values (create_family.family_name, create_family.timezone)
  returning * into new_family;

  -- Two calls at the same time: the second one hits the unique user_id.
  begin
    insert into public.profiles (family_id, kind, user_id, display_name, avatar_color)
    values (new_family.id, 'guardian', caller_id, create_family.display_name, create_family.avatar_color)
    returning * into new_profile;
  exception when unique_violation then
    perform public.raise_rule_error('invalid_transition');
  end;

  perform public.write_audit(
    new_family.id, new_profile.id, 'create_family', 'family', new_family.id, null, to_jsonb(new_family)
  );
  perform public.write_audit(
    new_family.id, new_profile.id, 'create_family', 'profile', new_profile.id, null, to_jsonb(new_profile)
  );
  return public.get_my_context();
end;
$$;

-- Family -----------------------------------------------------------------------------

-- A new timezone applies to what is computed from now on (today's date, the next day close and
-- new occurrences); occurrences already generated keep their scheduled time.
create function public.update_family(name text, timezone text)
returns public.families
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  before_row public.families;
  after_row public.families;
begin
  select f.* into before_row from public.families as f where f.id = actor.family_id for update;

  perform public.assert_valid_name(update_family.name, 60);
  perform public.assert_timezone(update_family.timezone);

  update public.families as f
  set name = update_family.name, timezone = update_family.timezone
  where f.id = actor.family_id
  returning f.* into after_row;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'update_family', 'family', actor.family_id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- Children -----------------------------------------------------------------------------

-- A child profile without a user, its details and the default skills of its mode (active, in
-- with_help). The mode is the guardians' choice; the screen suggests one from the age.
create function public.add_child(
  display_name text,
  birth_month date,
  mode public.child_mode,
  avatar_color text
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  month date;
  child public.profiles;
begin
  perform public.assert_valid_name(add_child.display_name, 40);
  perform public.assert_avatar_color(add_child.avatar_color);
  if add_child.mode is null then
    perform public.raise_rule_error('invalid_input');
  end if;
  month := public.normalize_birth_month(add_child.birth_month, actor.family_id);

  insert into public.profiles (family_id, kind, user_id, display_name, avatar_color)
  values (actor.family_id, 'child', null, add_child.display_name, add_child.avatar_color)
  returning * into child;

  insert into public.child_details (profile_id, birth_month, mode)
  values (child.id, month, add_child.mode);

  insert into public.child_skills (child_id, skill_id, active, level)
  select child.id, s.id, true, 'with_help'
  from public.skills as s
  where s.family_id is null and add_child.mode = any (s.modes);

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'add_child', 'profile', child.id, null,
    public.child_snapshot(child.id) || jsonb_build_object(
      'skills', (
        select jsonb_agg(s.key order by s.key)
        from public.child_skills as cs
        join public.skills as s on s.id = cs.skill_id
        where cs.child_id = child.id
      )
    )
  );
  return child;
end;
$$;

-- Name, birth month, color and the automatic confirmation release of a child of the family.
-- The mode does not change here: block 7 turns a child into a teen, effective from the next day.
-- The age range is checked only when the birth month changes, so editing the name of a child who
-- has turned 19 still works.
create function public.update_child(
  child_id uuid,
  display_name text,
  birth_month date,
  avatar_color text,
  auto_release_confirmation boolean
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  child public.profiles;
  before_snapshot jsonb;
  current_month date;
  month date;
begin
  child := public.lock_child_for(update_child.child_id, actor);
  perform 1 from public.child_details as d where d.profile_id = child.id for update;
  before_snapshot := public.child_snapshot(child.id);

  perform public.assert_valid_name(update_child.display_name, 40);
  perform public.assert_avatar_color(update_child.avatar_color);
  if update_child.auto_release_confirmation is null or update_child.birth_month is null then
    perform public.raise_rule_error('invalid_input');
  end if;

  select d.birth_month into current_month from public.child_details as d where d.profile_id = child.id;
  month := date_trunc('month', update_child.birth_month)::date;
  if month is distinct from current_month then
    month := public.normalize_birth_month(update_child.birth_month, actor.family_id);
  end if;

  update public.profiles as p
  set display_name = update_child.display_name, avatar_color = update_child.avatar_color
  where p.id = child.id
  returning p.* into child;

  update public.child_details as d
  set birth_month = month, auto_release_confirmation = update_child.auto_release_confirmation
  where d.profile_id = child.id;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'update_child', 'profile', child.id,
    before_snapshot, public.child_snapshot(child.id)
  );
  return child;
end;
$$;

-- Own profile -----------------------------------------------------------------------------

-- The signed-in guardian's name and color, with an audit entry. The direct update granted on
-- these two columns in families_and_profiles still works, without audit.
create function public.update_my_profile(display_name text, avatar_color text)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  actor public.occurrence_actor := public.require_guardian();
  before_row public.profiles;
  after_row public.profiles;
begin
  select p.* into before_row from public.profiles as p where p.id = actor.profile_id for update;

  perform public.assert_valid_name(update_my_profile.display_name, 40);
  perform public.assert_avatar_color(update_my_profile.avatar_color);

  update public.profiles as p
  set display_name = update_my_profile.display_name, avatar_color = update_my_profile.avatar_color
  where p.id = actor.profile_id
  returning p.* into after_row;

  perform public.write_audit(
    actor.family_id, actor.profile_id, 'update_my_profile', 'profile', actor.profile_id,
    to_jsonb(before_row), to_jsonb(after_row)
  );
  return after_row;
end;
$$;

-- Function privileges -------------------------------------------------------------------

revoke execute on function
  public.assert_valid_name(text, int),
  public.assert_avatar_color(text),
  public.assert_timezone(text),
  public.normalize_birth_month(date, uuid),
  public.child_snapshot(uuid),
  public.lock_child_for(uuid, public.occurrence_actor)
from public, anon, authenticated, service_role;

-- The palette is read by the check on profiles.avatar_color, so whoever writes profiles needs it:
-- authenticated (the direct update of the own profile) and service_role. The apps may read it too.
revoke execute on function public.avatar_colors() from public, anon;
grant execute on function public.avatar_colors() to authenticated, service_role;

revoke execute on function
  public.get_my_context(),
  public.create_family(text, text, text, text),
  public.update_family(text, text),
  public.add_child(text, date, public.child_mode, text),
  public.update_child(uuid, text, date, text, boolean),
  public.update_my_profile(text, text)
from public, anon, service_role;

grant execute on function
  public.get_my_context(),
  public.create_family(text, text, text, text),
  public.update_family(text, text),
  public.add_child(text, date, public.child_mode, text),
  public.update_child(uuid, text, date, text, boolean),
  public.update_my_profile(text, text)
to authenticated;
