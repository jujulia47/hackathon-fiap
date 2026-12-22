// A child's age, counted by month as the database does (normalize_birth_month): the birth day is
// not known, so a child turns a year older on the first day of the birth month.
import { DEFAULT_RULES_CONFIG, type RulesConfig } from '../rules-config';
import { isLocalDate, type LocalDate } from '../tasks/local-date';
import type { ChildMode } from '../tasks/occurrence-status';

/** Up to this age the suggested mode is child; from the next year on, teen. */
export const CHILD_MODE_MAX_AGE = 11;

const monthIndex = (date: LocalDate) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

function assertDate(value: LocalDate) {
  if (!isLocalDate(value)) throw new RangeError(`Invalid local date: ${value}`);
}

/** Whole years from the birth month to today's month. */
export function ageInYears(birthMonth: LocalDate, today: LocalDate): number {
  assertDate(birthMonth);
  assertDate(today);
  return Math.floor((monthIndex(today) - monthIndex(birthMonth)) / 12);
}

/** The mode the screen suggests from the age. The guardians may pick the other one. */
export function suggestModeForAge(birthMonth: LocalDate, today: LocalDate): ChildMode {
  return ageInYears(birthMonth, today) <= CHILD_MODE_MAX_AGE ? 'child' : 'teen';
}

export type BirthMonthProblem = 'future' | 'too_young' | 'too_old';

/** The same checks as the database: not a future month, and an age within the rules. */
export function checkBirthMonth(
  birthMonth: LocalDate,
  today: LocalDate,
  config: RulesConfig = DEFAULT_RULES_CONFIG,
): BirthMonthProblem | null {
  if (monthIndex(birthMonth) > monthIndex(today)) return 'future';
  const age = ageInYears(birthMonth, today);
  if (age < config.childMinAge) return 'too_young';
  return age > config.childMaxAge ? 'too_old' : null;
}
