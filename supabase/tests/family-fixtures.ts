// Shared setup for the tests that start from the first access: users with no profile yet, and
// families created through create_family, as the app does.
import type { SupabaseClient } from '@supabase/supabase-js';
import { act } from './occurrence-fixtures';
import { createUser, runId, signIn, trackFamily } from './support';

export const FAMILY_TIMEZONE = 'America/Sao_Paulo';

/** What get_my_context, create_family and accept_invite return. */
export interface Context {
  profile: { id: string; kind: string; display_name: string; avatar_color: string };
  family: { id: string; name: string; timezone: string };
  mode: string | null;
}

export interface Profile {
  id: string;
  family_id: string;
  kind: string;
  user_id: string | null;
  display_name: string;
  avatar_color: string;
}

/** A user with no profile yet, signed in. */
export async function newUser(label: string): Promise<SupabaseClient> {
  const email = `first-access-${label}-${runId}@example.test`;
  await createUser(email);
  return signIn(email);
}

/** create_family for a user with no profile; cleanup removes the family. */
export async function createFamily(client: SupabaseClient, args: Record<string, unknown> = {}): Promise<Context> {
  const context = await act<Context>(client, 'create_family', {
    family_name: 'Família Souza',
    display_name: 'Marina',
    avatar_color: 'teal',
    ...args,
  });
  trackFamily(context.family.id);
  return context;
}

/** First day of the month n months before the current month, in the families' timezone. */
export function monthsAgo(months: number): string {
  const [year, month] = new Intl.DateTimeFormat('en-CA', { timeZone: FAMILY_TIMEZONE, year: 'numeric', month: '2-digit' })
    .format(new Date())
    .split('-')
    .map(Number) as [number, number];
  const total = year * 12 + (month - 1) - months;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`;
}

export const yearsAgo = (years: number) => monthsAgo(years * 12);
