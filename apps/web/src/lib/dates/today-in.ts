import type { LocalDate } from '@hackathon/core';

/** Today's date (YYYY-MM-DD) in the timezone, such as the family's. */
export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The first day of the month, as the database stores birth months. */
export function monthStart(year: number, month: number): LocalDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
}

/** Year and month (1 to 12) of a date. */
export function yearMonthOf(date: LocalDate): { year: number; month: number } {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}

/** The time ("HH:mm", 24 h) of an instant in the timezone, such as the family's. */
export function timeIn(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(instant));
}

/** The date ("DD/MM/YYYY") of an instant in the timezone, such as the family's. */
export function dateIn(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(instant));
}
