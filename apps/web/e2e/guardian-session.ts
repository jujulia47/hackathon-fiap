// Test data written as the signed-in guardian: the repositories of @hackathon/infrastructure on a
// Supabase client that reads the session cookies of the test's browser. Same publishable key and
// same RLS as the app; never the secret key.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import type { LocalDate, Occurrence, RepositoryError, Result, SaveTaskInput, Task } from '@hackathon/core';
import {
  createSupabaseServerClient,
  SupabaseFamilyRepository,
  SupabaseOccurrenceRepository,
  SupabaseTaskRepository,
} from '@hackathon/infrastructure';
import { supabaseSettings } from '@/lib/auth/env';

// next start reads .env.local; the test process loads it too, unless the environment already has the values (CI).
const envFile = resolve(process.cwd(), '.env.local');
if (!process.env.NEXT_PUBLIC_SUPABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);

export function value<T>(result: Result<T, RepositoryError>): T {
  if (!result.ok) throw new Error(`Repository call failed: ${JSON.stringify(result.error)}`);
  return result.value;
}

/** The family and task repositories, signed in as the guardian of this page's browser. */
export async function guardianSession(page: Page) {
  const cookies = await page.context().cookies();
  expect(cookies.some((cookie) => cookie.name.startsWith('sb-')), 'the guardian is signed in').toBe(true);
  const client = createSupabaseServerClient({
    ...supabaseSettings(),
    cookies: {
      getAll: () => cookies.map(({ name, value: cookieValue }) => ({ name, value: cookieValue })),
      // A refreshed token stays in this client; the browser keeps its own session.
      setAll: () => {},
    },
  });
  const family = new SupabaseFamilyRepository(client);
  const tasks = new SupabaseTaskRepository(client);
  const occurrences = new SupabaseOccurrenceRepository(client);

  return {
    createFamily: async (familyName: string, displayName: string) =>
      value(await family.createFamily({ familyName, displayName, avatarColor: 'teal', timezone: 'America/Sao_Paulo' })),
    /** A child born this month, `age` years ago. */
    addChild: async (displayName: string, age: number, avatarColor: 'gold' | 'dusk') => {
      const year = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date()));
      const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', month: '2-digit' }).format(new Date());
      return value(await family.addChild({ displayName, birthMonth: `${year - age}-${month}-01`, mode: age >= 13 ? 'teen' : 'child', avatarColor }));
    },
    /** Through save_task, as the task form will. */
    saveTask: async (task: SaveTaskInput): Promise<Task> => value(await tasks.saveTask(task)),
    /** The occurrence of the task on the day, as the guardian reads it. */
    occurrenceOf: async (task: Task, day: LocalDate): Promise<Occurrence> => {
      const list = value(await occurrences.listOccurrences({ childIds: [task.childId], from: day, to: day }));
      const found = list.find((item) => item.taskId === task.id);
      if (!found) throw new Error(`no occurrence of ${task.title} on ${day}`);
      return found;
    },
    /** Through approve_occurrence, as another tab of the guardians would. */
    approveOccurrence: async (occurrenceId: string): Promise<Occurrence> => value(await occurrences.approveOccurrence(occurrenceId)),
  };
}
