-- B4-7: the crystal statement, on the phone ("Meus cristais") and on the web (the child's profile).
--
-- Block 1 already had the ledger: ledger_entries (append only, credit, redemption, reversal and
-- family_adjustment), its select policies (a guardian reads the family's, a child their own) and
-- the child_balances view. What this adds:
-- 1. crystal_summary(child): the balance (the sum of the entries, never negative: a correction the
--    balance does not cover is absorbed by the family) and the crystals on the way, apart: the ones
--    of tasks done and waiting for a guardian's confirmation, visible but not spendable.
-- 2. list_crystal_statement(child, before...): the entries newest first, a page at a time (keyset on
--    created_at and id), each with its task, its author and, for a correction the balance did not
--    cover, the other entry of the pair (the reversal and the family's adjustment are written in
--    the same transaction and point to each other through linked_id).
--    The author: the entry's author_id; a credit has none (block 1), so it is the person whose
--    action gave it, read from the audit log entry of the same transaction (the child who completed
--    without confirmation, the guardian who approved). None there either: the system (automatic
--    approval).
-- 3. ledger_entries joins the Realtime publication (ADR-009). Inserts only: the table takes no
--    update or delete. Its select policies decide who hears what.
-- Both functions answer not_found for a child the reader may not see (another family's, or another
-- child of the same family when the reader is a child), the same answer as a child that does not exist.

-- 1 and 2: who may read a child's crystals.
create function public.assert_can_read_child_crystals(child_id uuid)
returns public.profiles
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  reader public.profiles := public.current_profile();
  target public.profiles;
begin
  select p.* into target
  from public.profiles as p
  where p.id = assert_can_read_child_crystals.child_id and p.kind = 'child';
  if target.id is null or reader.id is null
    or not (reader.id = target.id or (reader.kind = 'guardian' and reader.family_id = target.family_id)) then
    perform public.raise_rule_error('not_found');
  end if;
  return target;
end;
$$;

create function public.crystal_summary(child_id uuid)
returns table (balance int, on_the_way int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target public.profiles := public.assert_can_read_child_crystals(crystal_summary.child_id);
begin
  return query
  select
    coalesce((select sum(l.amount) from public.ledger_entries as l where l.child_id = target.id), 0)::int,
    coalesce((
      select sum(o.crystals)
      from public.occurrences as o
      where o.child_id = target.id and o.status = 'awaiting_confirmation'
    ), 0)::int;
end;
$$;

create function public.list_crystal_statement(
  child_id uuid,
  before_created_at timestamptz default null,
  before_id uuid default null,
  max_count int default 20
)
returns table (
  id uuid,
  kind public.ledger_kind,
  amount int,
  created_at timestamptz,
  occurrence_id uuid,
  task_title text,
  reason text,
  reverses_id uuid,
  linked_id uuid,
  author_kind text,
  author_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target public.profiles := public.assert_can_read_child_crystals(list_crystal_statement.child_id);
begin
  if list_crystal_statement.max_count is null or list_crystal_statement.max_count not between 1 and 100 then
    perform public.raise_rule_error('invalid_input');
  end if;
  if (list_crystal_statement.before_created_at is null) <> (list_crystal_statement.before_id is null) then
    perform public.raise_rule_error('invalid_input');
  end if;

  return query
  with page as (
    select l.*
    from public.ledger_entries as l
    where l.child_id = target.id
      and (
        list_crystal_statement.before_created_at is null
        or (l.created_at, l.id) < (list_crystal_statement.before_created_at, list_crystal_statement.before_id)
      )
    order by l.created_at desc, l.id desc
    limit list_crystal_statement.max_count
  ),
  authored as (
    select
      page.*,
      coalesce(
        page.author_id,
        (
          select a.actor_id
          from public.audit_log as a
          where a.entity = 'occurrence'
            and a.entity_id = page.occurrence_id
            and a.created_at = page.created_at
          order by a.seq desc
          limit 1
        )
      ) as resolved_author
    from page
  )
  select
    e.id,
    e.kind,
    e.amount,
    e.created_at,
    e.occurrence_id,
    t.title,
    e.reason,
    e.reverses_id,
    (
      select pair.id
      from public.ledger_entries as pair
      where e.kind in ('reversal', 'family_adjustment')
        and pair.child_id = e.child_id
        and pair.occurrence_id = e.occurrence_id
        and pair.created_at = e.created_at
        and pair.kind = case e.kind when 'reversal' then 'family_adjustment'::public.ledger_kind else 'reversal'::public.ledger_kind end
      limit 1
    ),
    case
      when e.resolved_author is null then 'system'
      when e.resolved_author = e.child_id then 'child'
      else 'guardian'
    end,
    author.display_name
  from authored as e
  left join public.occurrences as o on o.id = e.occurrence_id
  left join public.tasks as t on t.id = o.task_id
  left join public.profiles as author on author.id = e.resolved_author
  order by e.created_at desc, e.id desc;
end;
$$;

revoke execute on function public.assert_can_read_child_crystals(uuid) from public, anon, authenticated;
revoke execute on function public.crystal_summary(uuid) from public, anon;
revoke execute on function public.list_crystal_statement(uuid, timestamptz, uuid, int) from public, anon;
grant execute on function public.crystal_summary(uuid) to authenticated;
grant execute on function public.list_crystal_statement(uuid, timestamptz, uuid, int) to authenticated;

-- 3. Realtime: a new entry tells the statement and the balance to read again.
alter publication supabase_realtime add table public.ledger_entries;
