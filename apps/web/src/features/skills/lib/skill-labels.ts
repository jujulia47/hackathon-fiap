import {
  SKILL_LEVELS,
  skillProgress,
  trailCount,
  windowOf,
  type SkillLevel,
  type SkillProgressEntry,
  type SkillResult,
  type TrailFootprint,
} from '@hackathon/core';
import { messages } from '@/messages/pt-BR';

const text = messages.children.skills;

const RESULT_ORDER: readonly SkillResult[] = ['independent', 'reminded', 'helped', 'not_done'];

/** A weight as people read it: 3, or 3,5 with half footprints. */
export function formatWeight(weight: number): string {
  return Number.isInteger(weight) ? String(weight) : weight.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

/** "22/12" from a local date. */
function shortDate(day: string): string {
  const [, month, dayOfMonth] = day.split('-');
  return `${dayOfMonth}/${month}`;
}

/** "Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita" (the kinds with none left out). */
export function trailSummary(trail: readonly { result: SkillResult }[]): string {
  if (trail.length === 0) return text.noFootprints;
  const count = trailCount(trail);
  const parts = RESULT_ORDER.filter((result) => count[result] > 0).map((result) => text.trailPart(count[result], text.results[result]));
  return text.trail(count.total, parts);
}

export interface SkillRowView {
  id: string;
  name: string;
  icon: string;
  level: string;
  step: number;
  stepsLabel: string;
  /** The footprints that count now, oldest first (drawn left to right), each with its words. */
  trail: (TrailFootprint & { label: string })[];
  trailSummary: string;
  goal: string | null;
  next: string;
  week: string;
}

/** What a skill's row says to the guardians: the same as the child's "Meu progresso". */
export function skillRow(entry: SkillProgressEntry): SkillRowView {
  const summary = skillProgress(entry.level, entry.footprints);
  const trail = windowOf(entry.footprints)
    .reverse()
    .map((footprint) => ({
      ...footprint,
      label: text.footprint(text.results[footprint.result], footprint.task.title, shortDate(footprint.day), footprint.weight < 1),
    }));
  const level = text.levels[entry.level];
  const step = SKILL_LEVELS.indexOf(entry.level) + 1;
  const base = {
    id: entry.skillId,
    name: entry.name,
    icon: entry.icon,
    level,
    step,
    stepsLabel: text.steps(step, level),
    trail,
    trailSummary: trailSummary(trail),
    week: text.week(entry.daysPracticed),
  };
  if (summary.kind === 'top') return { ...base, goal: null, next: text.top };
  const towards = text.towards[summary.next as Exclude<SkillLevel, 'with_help'>];
  return { ...base, goal: text.goal(formatWeight(summary.have), summary.of, towards), next: text.missing(summary.missing, towards) };
}
