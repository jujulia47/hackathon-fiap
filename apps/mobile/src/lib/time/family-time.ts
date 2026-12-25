// Dates and times in the family's time zone (never the phone's): the day of "Meu dia" and the hours
// the screen writes. The texts around them live in messages/pt-BR.ts.

/** The local date (YYYY-MM-DD) of the instant in the time zone. */
export function localDateIn(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Hour (0-23) and minutes of the instant in the time zone. */
export function hourAndMinute(date: Date, timeZone: string): { hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(date);
  const value = (type: 'hour' | 'minute') => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: value('hour'), minute: value('minute') };
}

/** The Brazilian way of writing an hour: "19h" on the hour, "7h40" otherwise. */
export function formatHour(date: Date, timeZone: string): string {
  const { hour, minute } = hourAndMinute(date, timeZone);
  return minute === 0 ? `${hour}h` : `${hour}h${String(minute).padStart(2, '0')}`;
}

/** How long until the next minute starts, so a clock changes right when the minute does. */
export function msUntilNextMinute(now: Date): number {
  return 60_000 - (now.getTime() % 60_000);
}
