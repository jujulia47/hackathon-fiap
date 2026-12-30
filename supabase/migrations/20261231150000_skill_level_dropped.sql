-- B5-3: the map's light fog. A region whose level went down shows a very light fog (the region
-- stays visible), until the level moves up again (decisoes-de-produto: "Névoa segue o nível, com
-- volta leve").
--
-- list_skill_progress gains level_dropped: true when the skill's last level change for this child
-- was a level_down in the audit log (B5-1 writes level_up and level_down there, entity skill, with
-- the child in after). Same read check, grants and order as in B5-2; the return type changes, so
-- the function is dropped and created again.

drop function public.list_skill_progress(uuid, int);

create function public.list_skill_progress(child_id uuid, max_footprints int default 12)
returns table (
  skill_id uuid,
  skill_key text,
  name text,
  icon text,
  level public.skill_level,
  level_changed_at timestamptz,
  days_practiced int,
  footprints jsonb,
  level_dropped boolean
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
    ),
    -- The last move of the level (level_up or level_down, written by recalculate_skill_levels).
    coalesce(
      (
        select a.action = 'level_down'
        from public.audit_log as a
        where a.entity = 'skill'
          and a.entity_id = s.id
          and a.action in ('level_up', 'level_down')
          and a.after ->> 'child_id' = target.id::text
        order by a.created_at desc, a.id desc
        limit 1
      ),
      false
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
