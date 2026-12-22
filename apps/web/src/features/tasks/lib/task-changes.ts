// What differs between the version of a task the guardian opened and the current one, in lines
// such as "Horário: 20:00 → 19:30", for the version conflict of the task form.
import type { TaskDetail } from '@hackathon/core';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm.conflict;
const labels = text.labels;

const change = (label: string, from: string, to: string) => text.change(label, from, to);

const sameList = <T,>(a: readonly T[], b: readonly T[]) => JSON.stringify(a) === JSON.stringify(b);

const sortedDays = (days: readonly number[]) => [...days].sort((a, b) => a - b);
const skillSet = (task: TaskDetail) =>
  task.skills.map((skill) => `${skill.skillId}:${skill.isPrimary}`).sort();
const timer = (minutes: number | null) => (minutes === null ? text.noTimer : text.minutes(minutes));
const confirmation = (needs: boolean) => (needs ? text.withConfirmation : text.withoutConfirmation);

/** The lines of what changed, in the order of the form. Empty when only the version moved. */
export function taskChanges(opened: TaskDetail, current: TaskDetail, currentYear: number): string[] {
  const lines: string[] = [];
  if (opened.title !== current.title) lines.push(change(labels.title, opened.title, current.title));
  if (opened.icon !== current.icon) lines.push(text.iconChanged);
  if (opened.category !== current.category) {
    const names = messages.tasks.categories;
    lines.push(change(labels.category, names[opened.category], names[current.category]));
  }
  if (!sameList(opened.steps, current.steps)) lines.push(text.stepsChanged);

  // When (days or date) and time are told apart: a time change reads "Horário: 20:00 → 19:30".
  const sameDays = sameList(sortedDays(opened.daysOfWeek), sortedDays(current.daysOfWeek)) && opened.dueDate === current.dueDate;
  if (!sameDays) {
    const at = { timeOfDay: current.timeOfDay };
    lines.push(
      change(
        labels.schedule,
        describeSchedule({ ...opened, ...at }, currentYear),
        describeSchedule({ ...current, ...at }, currentYear),
      ),
    );
  }
  if (opened.timeOfDay !== current.timeOfDay) lines.push(change(labels.time, opened.timeOfDay, current.timeOfDay));

  if (opened.needsConfirmation !== current.needsConfirmation) {
    lines.push(change(labels.confirmation, confirmation(opened.needsConfirmation), confirmation(current.needsConfirmation)));
  }
  if (opened.crystals !== current.crystals) lines.push(change(labels.crystals, String(opened.crystals), String(current.crystals)));
  if (opened.timerMinutes !== current.timerMinutes) {
    lines.push(change(labels.timer, timer(opened.timerMinutes), timer(current.timerMinutes)));
  }
  if (!sameList(skillSet(opened), skillSet(current))) lines.push(text.skillsChanged);
  if (opened.status !== current.status) {
    lines.push(change(labels.status, text.statuses[opened.status], text.statuses[current.status]));
  }
  return lines;
}
