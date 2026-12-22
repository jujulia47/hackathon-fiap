-- Daily cleanup of invite_attempts. The attempt limit only looks at the last 15 minutes, so older
-- rows serve only to investigate abuse for a while: a week is kept.

-- Deletes the attempts older than 7 days (counted back from as_of) and returns how many.
create function public.clean_invite_attempts(as_of timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted int;
begin
  delete from public.invite_attempts as a
  where a.attempted_at < clean_invite_attempts.as_of - interval '7 days';
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

-- System job: callable only with the secret key (and by pg_cron, as the owner).
revoke execute on function public.clean_invite_attempts(timestamptz) from public, anon, authenticated;
grant execute on function public.clean_invite_attempts(timestamptz) to service_role;

-- Once a day, at 03:00 UTC (00:00 in Brasília), away from the family jobs' busy hours.
select cron.schedule('clean-invite-attempts', '0 3 * * *', 'select public.clean_invite_attempts()');
