// Checks the forms run before sending, with the same rules as the database (core), so most
// mistakes show next to the field without a round trip. The database checks again.
import {
  checkBirthMonth,
  checkDisplayName,
  checkFamilyName,
  DEFAULT_RULES_CONFIG,
  type AvatarColor,
  type LocalDate,
  type NameProblem,
} from '@hackathon/core';
import type { MonthYear } from '@/components/ui/month-year-field';
import { monthStart } from '@/lib/dates/today-in';
import { messages } from '@/messages/pt-BR';

const text = messages.formErrors;

/** One message per field with a problem; fields without one are left out. */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

function nameMessage(problem: NameProblem | null, required: string, max: number): string | undefined {
  if (problem === 'required') return required;
  if (problem === 'too_long') return text.tooLong(max);
  return undefined;
}

export const displayNameError = (value: string) =>
  nameMessage(checkDisplayName(value), text.nameRequired, DEFAULT_RULES_CONFIG.displayNameMaxLength);

export const familyNameError = (value: string) =>
  nameMessage(checkFamilyName(value), text.familyNameRequired, DEFAULT_RULES_CONFIG.familyNameMaxLength);

export const colorError = (value: AvatarColor | null) => (value ? undefined : text.colorRequired);

/** The birth month as a date (first day of the month), or null while incomplete. */
export const birthMonthOf = ({ month, year }: MonthYear): LocalDate | null =>
  month && year ? monthStart(year, month) : null;

export function birthMonthError(value: MonthYear, today: LocalDate): string | undefined {
  const birthMonth = birthMonthOf(value);
  if (!birthMonth) return text.birthMonthRequired;
  switch (checkBirthMonth(birthMonth, today)) {
    case 'future':
      return text.birthMonthFuture;
    case 'too_young':
      return text.tooYoung(DEFAULT_RULES_CONFIG.childMinAge);
    case 'too_old':
      return text.tooOld(DEFAULT_RULES_CONFIG.childMaxAge);
    default:
      return undefined;
  }
}

/** Removes the fields without an error, so FieldErrors only lists real problems. */
export function compactErrors<Field extends string>(errors: Record<Field, string | undefined>): FieldErrors<Field> {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors<Field>;
}
