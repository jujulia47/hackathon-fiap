-- The daily cleanup job now also trims pg_cron's own run history (cron.job_run_details), which
-- grows with every run of every job (run-family-jobs alone runs 96 times a day). A week is kept,
-- like invite_attempts.

-- Deletes the job runs that ended (or started, when they never ended) more than 7 days before
-- as_of, and returns how many.
create function public.clean_cron_history(as_of timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted int;
begin
  delete from cron.job_run_details as d
  where coalesce(d.end_time, d.start_time) < clean_cron_history.as_of - interval '7 days';
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

-- Everything the daily job cleans, with how many rows each part removed.
create function public.daily_cleanup(as_of timestamptz default now())
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'invite_attempts', public.clean_invite_attempts(as_of),
    'cron_runs', public.clean_cron_history(as_of)
  );
$$;

-- System jobs: callable only with the secret key (and by pg_cron, as the owner).
revoke execute on function
  public.clean_cron_history(timestamptz),
  public.daily_cleanup(timestamptz)
from public, anon, authenticated;
grant execute on function
  public.clean_cron_history(timestamptz),
  public.daily_cleanup(timestamptz)
to service_role;

-- One job for the whole cleanup, same time as before (03:00 UTC, 00:00 in Brasília).
select cron.unschedule('clean-invite-attempts');
select cron.schedule('daily-cleanup', '0 3 * * *', 'select public.daily_cleanup()');
