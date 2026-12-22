'use client';

import { useGetMyContextQuery } from '@/lib/store';

/**
 * The signed-in user's profile, family and mode, from RTK Query. data is null while the user has
 * no profile (first access). Server Components read it through createServerRepositories instead.
 */
export function useMyContext() {
  return useGetMyContextQuery();
}
