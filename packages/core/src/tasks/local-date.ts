// Calendar dates ("YYYY-MM-DD") as the family sees them. The timezone stays in the database:
// these helpers only do calendar math, in UTC, so no offset or daylight saving shifts a day.

/** A date in the family's timezone, written "YYYY-MM-DD". */
export type LocalDate = string;

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parse(value: string): Date | null {
  const match = LOCAL_DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(0);
  // setUTCFullYear instead of Date.UTC, which reads years 0 to 99 as 1900 to 1999.
  date.setUTCFullYear(year, month, day);
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month && date.getUTCDate() === day;
  return valid ? date : null;
}

function toUtcDate(value: LocalDate): Date {
  const date = parse(value);
  if (!date) throw new RangeError(`Invalid local date: ${value}`);
  return date;
}

function format(date: Date): LocalDate {
  return date.toISOString().slice(0, 10);
}

/** True for a real calendar date written "YYYY-MM-DD" ("2026-02-30" is false). */
export function isLocalDate(value: string): boolean {
  return parse(value) !== null;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return format(new Date(toUtcDate(date).getTime() + days * DAY_MS));
}

/** 0 = Sunday ... 6 = Saturday. */
export function dayOfWeek(date: LocalDate): number {
  return toUtcDate(date).getUTCDay();
}

/** Negative when a is before b, 0 when equal, positive when after. Throws on invalid dates. */
export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return toUtcDate(a).getTime() - toUtcDate(b).getTime();
}
