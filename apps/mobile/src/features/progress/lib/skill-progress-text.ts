import {
  addDays,
  SKILL_LEVELS,
  skillProgress,
  trailCount,
  windowOf,
  type ChildMode,
  type LocalDate,
  type SkillLevel,
  type SkillProgressEntry,
  type SkillResult,
  type TrailFootprint,
} from '@hackathon/core';

import { messages } from '@/messages/pt-BR';

const text = messages.progress;

/** The order the trail counts its parts in: alone first, not done last. */
const RESULT_ORDER: readonly SkillResult[] = ['independent', 'reminded', 'helped', 'not_done'];

/** A weight as the child reads it: 3, or 3,5 when there are half footprints. */
export function formatWeight(weight: number): string {
  return Number.isInteger(weight) ? String(weight) : weight.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

/** "hoje", "ontem" or "20/12", in the family's calendar. */
export function dayWord(day: LocalDate, today: LocalDate): string {
  if (day === today) return text.day.today;
  if (day === addDays(today, -1)) return text.day.yesterday;
  const [, month, dayOfMonth] = day.split('-');
  return text.day.other(`${dayOfMonth}/${month}`);
}

/** One footprint for TalkBack: the mark, the task and the day ("Sozinho, Preparar a mochila, ontem"). */
export function footprintLabel(footprint: TrailFootprint, today: LocalDate): string {
  return text.footprintLabel(text.results[footprint.result], footprint.task.title, dayWord(footprint.day, today), footprint.weight < 1);
}

/** A footprint in the detail: "Preparar a mochila · ontem · sozinho". */
export function footprintLine(footprint: TrailFootprint, today: LocalDate): string {
  return text.footprintLine(footprint.task.title, dayWord(footprint.day, today), text.results[footprint.result]);
}

/** The trail read as one: "Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita" (the kinds with none left out). */
export function trailLabel(trail: readonly TrailFootprint[]): string {
  if (trail.length === 0) return text.noFootprintsLabel;
  const count = trailCount(trail);
  const parts = RESULT_ORDER.filter((result) => count[result] > 0).map((result) => text.trailPart(count[result], text.results[result]));
  return text.trail(count.total, parts);
}

export interface SkillProgressText {
  /** "Com lembrete". */
  level: string;
  /** 1 to 3: the steps lit. */
  step: number;
  /** "Nível 2 de 3: com lembrete". */
  stepsLabel: string;
  /** The footprints that count now, oldest first (as the trail is drawn, left to right). */
  trail: TrailFootprint[];
  trailLabel: string;
  /** "4 de 5 sozinho para revelar a próxima parte do mapa"; null at the top. */
  goal: string | null;
  /** "Faltam 2 pegadas sozinho para subir", or, at the top, "Você já faz sozinho. Continue praticando!". */
  next: string;
  /** The teen's week ("Praticou Organização em 5 dos 7 dias"); null in the child's mode. */
  week: string | null;
}

/** What a skill's card says, in the words of the mode. */
export function skillProgressText(entry: SkillProgressEntry, mode: ChildMode): SkillProgressText {
  const summary = skillProgress(entry.level, entry.footprints);
  const trail = windowOf(entry.footprints).reverse();
  const level = text.levels[entry.level];
  const step = SKILL_LEVELS.indexOf(entry.level) + 1;
  const base = {
    level,
    step,
    stepsLabel: text.steps(step, level),
    trail,
    trailLabel: trailLabel(trail),
    week: mode === 'teen' ? text.week(entry.name, entry.daysPracticed) : null,
  };
  if (summary.kind === 'top') return { ...base, goal: null, next: text.top[mode] };
  const towards = text.towards[summary.next as Exclude<SkillLevel, 'with_help'>];
  return {
    ...base,
    goal: text.goal[mode](formatWeight(summary.have), summary.of, towards),
    next: text.missing[mode](summary.missing, towards),
  };
}
