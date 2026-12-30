// Fixtures for the tests of the occurrence functions: a family timezone where "later today"
// always exists, builders for skills, tasks and occurrences, and RPC helpers.
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { expect } from 'vitest';
import { admin, createFamilyRow, insertRow, runId } from './support';

/** SQLSTATE of every rule error; the message is the core error code. */
export const RULE_ERROR = 'RL001';

// "Today" and "later today" must exist in the family's timezone while the tests run, so the
// family uses a timezone where it is between 01:00 and 18:59.
const CANDIDATE_TIMEZONES = [
  'America/Sao_Paulo',
  'Europe/Lisbon',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Pacific/Auckland',
  'America/Los_Angeles',
];

function localHour(timezone: string): number {
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', hourCycle: 'h23' });
  return Number(hour.format(new Date()));
}

export const timezone = CANDIDATE_TIMEZONES.find((candidate) => {
  const hour = localHour(candidate);
  return hour >= 1 && hour <= 18;
}) as string;

/** Local date "YYYY-MM-DD" in the family's timezone. */
export const localDate = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(date);
export const today = localDate(new Date());
export const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

/** A family row in the test timezone. */
export async function createTimezoneFamily(name: string): Promise<string> {
  const familyId = await createFamilyRow(name);
  const { error } = await admin.from('families').update({ timezone }).eq('id', familyId);
  if (error) throw error;
  return familyId;
}

export interface Occurrence {
  id: string;
  day: string;
  status: string;
  crystals: number;
  needs_confirmation: boolean;
  mark: string | null;
  postpone_count: number;
  child_postpone_count: number;
  revision_count: number;
  correction_count: number;
  revision_note: string | null;
  review_started_on: string | null;
  completed_step_positions: number[];
  awaiting_confirmation_since: string | null;
  done_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  scheduled_at: string;
}

export function expectRuleError(error: PostgrestError | null, code: string) {
  expect(error?.code).toBe(RULE_ERROR);
  expect(error?.message).toBe(code);
}

export async function call<T = Occurrence>(client: SupabaseClient, fn: string, args: Record<string, unknown> = {}) {
  const { data, error } = await client.rpc(fn, args);
  return { data: data as T, error };
}

export async function act<T = Occurrence>(
  client: SupabaseClient,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await call<T>(client, fn, args);
  expect(error).toBeNull();
  return data;
}

export async function ledgerOf(occurrenceId: string) {
  const { data, error } = await admin
    .from('ledger_entries')
    .select('amount, kind, occurrence_cycle')
    .eq('occurrence_id', occurrenceId)
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function balanceOf(childId: string): Promise<number> {
  const { data, error } = await admin.from('child_balances').select('balance').eq('child_id', childId);
  if (error) throw error;
  return data[0]?.balance ?? 0;
}

export async function levelOf(childId: string, skillId: string) {
  const { data, error } = await admin
    .from('child_skills')
    .select('level, level_changed_at')
    .eq('child_id', childId)
    .eq('skill_id', skillId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export interface FixtureFamily {
  familyId: string;
  /** Profile written as tasks.created_by. */
  guardianProfileId: string;
  /** Child used when a builder gets no childId. */
  defaultChildId: string;
}

export interface TaskOptions {
  childId?: string;
  needsConfirmation?: boolean;
  crystals?: number;
  dueDate?: string;
  skills?: { skillId: string; primary: boolean }[];
  steps?: number;
}

export interface OccurrenceOptions {
  childId?: string;
  day?: string;
  needsConfirmation?: boolean;
  crystals?: number;
  /**
   * Inserts a finished occurrence of the history, with its footprints: a done one's for the given
   * skills; a not_done one's for every skill of its task, without a mark (only the primary one for a
   * missed choice), as record_footprints leaves them.
   */
  finished?:
    | { status: 'done'; mark: string; footprints: { skillId: string; weight: number }[] }
    | { status: 'not_done' };
  /** Other columns, written as they are (awaiting_confirmation_since, reminders_sent...). */
  extra?: Record<string, unknown>;
}

/** Builders bound to a family. The family is read lazily, after beforeAll creates it. */
export function occurrenceFixtures(getFamily: () => FixtureFamily) {
  async function createSkill(label: string): Promise<string> {
    const skill = await insertRow('skills', {
      family_id: getFamily().familyId,
      name: `${label} ${runId}`,
      icon: 'star',
      description: 'Test skill',
      modes: ['child', 'teen'],
    });
    return skill.id;
  }

  async function createTask(options: TaskOptions = {}): Promise<string> {
    const family = getFamily();
    const task = await insertRow('tasks', {
      family_id: family.familyId,
      child_id: options.childId ?? family.defaultChildId,
      title: 'Test task',
      icon: 'star',
      category: 'home',
      needs_confirmation: options.needsConfirmation ?? false,
      crystals: options.crystals ?? 0,
      days_of_week: options.dueDate ? [] : [0, 1, 2, 3, 4, 5, 6],
      due_date: options.dueDate ?? null,
      time_of_day: '20:00',
      created_by: family.guardianProfileId,
    });
    for (const { skillId, primary } of options.skills ?? []) {
      await insertRow('task_skills', { task_id: task.id, skill_id: skillId, is_primary: primary });
    }
    for (let position = 0; position < (options.steps ?? 0); position++) {
      await insertRow('task_steps', { task_id: task.id, position, text: `Step ${position}` });
    }
    return task.id;
  }

  async function createOccurrence(taskId: string, options: OccurrenceOptions = {}): Promise<string> {
    const family = getFamily();
    const childId = options.childId ?? family.defaultChildId;
    const finished = options.finished;
    const occurrence = await insertRow('occurrences', {
      family_id: family.familyId,
      task_id: taskId,
      child_id: childId,
      day: options.day ?? today,
      scheduled_at: minutesFromNow(30),
      crystals: options.crystals ?? 0,
      needs_confirmation: options.needsConfirmation ?? false,
      status: finished?.status ?? 'todo',
      ...(finished?.status === 'done' ? { mark: finished.mark, done_at: new Date().toISOString() } : {}),
      ...options.extra,
    });
    if (finished?.status === 'done') {
      for (const { skillId, weight } of finished.footprints) {
        await insertRow('footprints', {
          family_id: family.familyId,
          occurrence_id: occurrence.id,
          child_id: childId,
          skill_id: skillId,
          mark: finished.mark,
          weight,
        });
      }
    }
    if (finished?.status === 'not_done') {
      const skills = await admin.from('task_skills').select('skill_id, is_primary').eq('task_id', taskId);
      if (skills.error) throw skills.error;
      const missedChoice = options.extra?.missed_choice === true;
      for (const { skill_id: skillId, is_primary: primary } of skills.data) {
        if (missedChoice && !primary) continue;
        await insertRow('footprints', {
          family_id: family.familyId,
          occurrence_id: occurrence.id,
          child_id: childId,
          skill_id: skillId,
          mark: null,
          weight: primary ? 1 : 0.5,
        });
      }
    }
    return occurrence.id;
  }

  return { createSkill, createTask, createOccurrence };
}
