-- Only guardians edit their own profile. Children do not change their profile directly:
-- guardians will do it through security definer functions.

drop policy "profiles: users update their own profile" on public.profiles;

create policy "profiles: guardians update their own profile"
on public.profiles
for update
to authenticated
using (
  user_id = (select auth.uid())
  and kind = 'guardian'
)
with check (
  user_id = (select auth.uid())
  and kind = 'guardian'
);
