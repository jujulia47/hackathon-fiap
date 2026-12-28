// Test-only fixture: puts occurrences of today and of past days in the states a guardian would see
// after a few days of routine (done, awaiting_confirmation, not_done).
//
// Why the service key: in the app, those states only come from the child's actions and the
// scheduled jobs (ADR-004, ADR-005), and past days only exist after the nightly job ran. An E2E
// test cannot wait for days, so this helper writes the rows straight to the local database with the
// service key, which bypasses RLS.
//
// The rules of this file:
// - Only the local Supabase. The key is the secret key of the local stack (npx supabase start), read
//   from SUPABASE_SECRET_KEY or from supabase/.env.local; it is never in apps/web/.env.local, never
//   in the app's code and never printed.
// - Only to prepare data. What the test checks is always read as the guardian, through the app.
// - It talks to the database's REST API with fetch, so the app still never imports @supabase/*.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { LocalDate } from '@hackathon/core';

export type FixtureStatus = 'todo' | 'done' | 'awaiting_confirmation' | 'not_done';

export interface OccurrenceState {
  day: LocalDate;
  status: FixtureStatus;
  /**
   * When a done one was done (ISO; default now): the "as of" of the correction window, which
   * counts from it for a task without confirmation (B4-3).
   */
  doneAt?: string;
}

// Playwright runs from apps/web.
const supabaseEnvFile = resolve(process.cwd(), '../../supabase/.env.local');

function serviceSettings() {
  if (!process.env.SUPABASE_SECRET_KEY && existsSync(supabaseEnvFile)) process.loadEnvFile(supabaseEnvFile);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY: run npx supabase start and fill supabase/.env.local.');
  const host = new URL(url).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') throw new Error('occurrence-states only writes to the local Supabase.');
  return { url, key };
}

async function rest(path: string, init: RequestInit = {}) {
  const { url, key } = serviceSettings();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  });
  // The status and the database's message only: never the request, which carries the key.
  if (!response.ok) throw new Error(`occurrence-states: ${response.status} ${await response.text()}`);
  return response;
}

/** "GMT-03:00" -> "-03:00": the offset of the timezone on that day, at noon. */
function offsetOn(day: LocalDate, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).formatToParts(new Date(`${day}T12:00:00Z`));
  const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  return name === 'GMT' ? 'Z' : name.slice(3);
}

/**
 * Writes the occurrences of a task on the given days with the given statuses, creating them when the
 * routine did not (past days) and replacing the status when it did (today). Each status gets the
 * fields the table's checks ask for.
 */
export async function setOccurrenceStates(taskId: string, states: readonly OccurrenceState[]): Promise<void> {
  if (states.length === 0) return;
  const task = (await (
    await rest(`tasks?id=eq.${taskId}&select=family_id,child_id,crystals,time_of_day,family:families(timezone)`)
  ).json()) as { family_id: string; child_id: string; crystals: number; time_of_day: string; family: { timezone: string } }[];
  const found = task[0];
  if (!found) throw new Error(`occurrence-states: task ${taskId} not found`);
  const now = new Date().toISOString();

  const rows = states.map(({ day, status, doneAt }) => ({
    family_id: found.family_id,
    task_id: taskId,
    child_id: found.child_id,
    day,
    scheduled_at: `${day}T${found.time_of_day.slice(0, 5)}:00${offsetOn(day, found.family.timezone)}`,
    crystals: found.crystals,
    needs_confirmation: status === 'awaiting_confirmation',
    status,
    done_at: status === 'done' ? (doneAt ?? now) : null,
    awaiting_confirmation_since: status === 'awaiting_confirmation' ? now : null,
  }));
  await rest('occurrences?on_conflict=task_id,day', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
}

/**
 * A redemption of the store (block 5, not built yet): the child spent crystals. Only the ledger row,
 * as the store's function will write it, so a correction can find a balance that does not cover it.
 */
export async function addRedemption(childId: string, amount: number, reason: string): Promise<void> {
  const child = (await (await rest(`profiles?id=eq.${childId}&select=family_id`)).json()) as { family_id: string }[];
  const found = child[0];
  if (!found) throw new Error(`occurrence-states: child ${childId} not found`);
  await rest('ledger_entries', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      family_id: found.family_id,
      child_id: childId,
      amount: -Math.abs(amount),
      kind: 'redemption',
      author_id: childId,
      reason,
      idempotency_key: `e2e-redemption-${childId}-${Date.now()}`,
    }),
  });
}
