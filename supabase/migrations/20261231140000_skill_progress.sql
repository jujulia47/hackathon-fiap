-- B5-2: "Meu progresso" (the child's phone) and "Habilidades" (the child's profile on the web).
--
-- 1. list_skill_progress(child): the child's active skills, each with its current level and its
--    latest active footprints (newest first, in the order next_skill_level reads them), with the
--    mark (null: not done), the weight and the task of each, and the days the skill was practiced
--    in the last 7 days of the family's calendar (the teen's weekly summary). The window and what
--    is missing to move up are the core's (skillProgress): the same rules as next_skill_level.
--    Who may read: the child their own, a guardian the family's children (the same check as the
--    crystals, B4-7); anyone else gets not_found, the same answer as a child that does not exist.
-- 2. footprints and child_skills join the Realtime publication (ADR-009). Their select policies
--    (a child their own, a guardian the family's) decide who hears what.

create function public.list_skill_progress(child_id uuid, max_footprints int default 12)
returns table (
  skill_id uuid,
  skill_key text,
  name text,
  icon text,
  level public.skill_level,
  level_changed_at timestamptz,
  days_practiced int,
  footprints jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  target public.profiles := public.assert_can_read_child_crystals(list_skill_progress.child_id);
  today date := (now() at time zone public.family_timezone(target.family_id))::date;
  footprint_count int := least(greatest(coalesce(list_skill_progress.max_footprints, 12), 1), 30);
begin
  return query
  select
    s.id,
    s.key,
    s.name,
    s.icon,
    cs.level,
    cs.level_changed_at,
    (
      select count(distinct o.day)::int
      from public.footprints as f
      join public.occurrences as o on o.id = f.occurrence_id
      where f.child_id = target.id
        and f.skill_id = s.id
        and f.removed_at is null
        and f.mark is not null
        and o.day between today - 6 and today
    ),
    coalesce(
      (
        select jsonb_agg(latest.footprint order by latest.position)
        from (
          select
            row_number() over (order by o.day desc, o.scheduled_at desc, o.id desc) as position,
            jsonb_build_object(
              'id', f.id,
              'occurrence_id', o.id,
              'mark', f.mark,
              'weight', f.weight,
              'day', o.day,
              'task_title', t.title,
              'task_icon', t.icon,
              'task_category', t.category
            ) as footprint
          from public.footprints as f
          join public.occurrences as o on o.id = f.occurrence_id
          join public.tasks as t on t.id = o.task_id
          where f.child_id = target.id
            and f.skill_id = s.id
            and f.removed_at is null
            and o.status in ('done', 'not_done')
          order by o.day desc, o.scheduled_at desc, o.id desc
          limit footprint_count
        ) as latest
      ),
      '[]'::jsonb
    )
  from public.child_skills as cs
  join public.skills as s on s.id = cs.skill_id
  where cs.child_id = target.id
    and cs.active
  -- The default skills first (in their key's order), then the family's own, by name.
  order by s.family_id is not null, s.key nulls last, s.name, s.id;
end;
$$;

revoke execute on function public.list_skill_progress(uuid, int) from public, anon, service_role;
grant execute on function public.list_skill_progress(uuid, int) to authenticated;

-- 2. Realtime: a new footprint (or one removed by a correction) and a level change tell the screens
-- to read again.
alter publication supabase_realtime add table public.footprints, public.child_skills;
