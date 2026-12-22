import { addDays, dayOfWeek, type LocalDate } from '@hackathon/core';
import { messages } from '@/messages/pt-BR';

const text = messages.dashboard;
const { monthNames, shortDayNames } = messages.dates;

const partsOf = (date: LocalDate) => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
  day: Number(date.slice(8, 10)),
});

/**
 * The week written out: "21 a 27 de dezembro"; "30 de novembro a 6 de dezembro" across months; with
 * the years when the week crosses one, or is not in the current year ("15 a 21 de dezembro de 2025").
 */
export function weekRangeLabel(start: LocalDate, currentYear: number): string {
  const first = partsOf(start);
  const last = partsOf(addDays(start, 6));
  const monthOf = (parts: { month: number }) => monthNames[parts.month - 1] as string;

  if (first.year !== last.year) {
    return text.weekRange(
      text.withYear(text.dayOfMonth(first.day, monthOf(first)), first.year),
      text.withYear(text.dayOfMonth(last.day, monthOf(last)), last.year),
    );
  }
  const firstLabel = first.month === last.month ? String(first.day) : text.dayOfMonth(first.day, monthOf(first));
  const lastLabel = text.dayOfMonth(last.day, monthOf(last));
  const range = text.weekRange(firstLabel, lastLabel);
  return first.year === currentYear ? range : text.withYear(range, first.year);
}

/** "Seg, 21/12". */
export function dayTitle(date: LocalDate): string {
  const { day, month } = partsOf(date);
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return text.dayTitle(shortDayNames[dayOfWeek(date)] as string, `${twoDigits(day)}/${twoDigits(month)}`);
}
