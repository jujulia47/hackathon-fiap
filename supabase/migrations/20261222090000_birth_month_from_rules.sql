-- add_child and update_child check the age through normalize_birth_month. Its limits now come
-- from rules_config() (childMinAge, childMaxAge), the same numbers the screens use, instead of
-- 5 and 18 written in the function. Same signature, same grants (revoked from every role).

create or replace function public.normalize_birth_month(birth_month date, family_id uuid)
returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  month date;
  current_month date;
  age_in_years int;
  config jsonb := public.rules_config();
begin
  if birth_month is null then
    perform public.raise_rule_error('invalid_input');
  end if;
  month := date_trunc('month', birth_month)::date;
  current_month := date_trunc('month', now() at time zone public.family_timezone(family_id))::date;
  -- Whole years, counted by month (the birth day is not known).
  age_in_years := ((extract(year from current_month)::int * 12 + extract(month from current_month)::int)
    - (extract(year from month)::int * 12 + extract(month from month)::int)) / 12;
  if month > current_month
    or age_in_years not between (config ->> 'childMinAge')::int and (config ->> 'childMaxAge')::int then
    perform public.raise_rule_error('invalid_input');
  end if;
  return month;
end;
$$;
