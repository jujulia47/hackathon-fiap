// Rules of the guided task on the child's phone: which step comes next, how much of the suggested
// time is left, and what the screen says when the task is completed. Pure: time comes in as numbers.

/**
 * The index of the step to do now: the first one not done, in order. Null when every step is done
 * (or the task has none). done holds the positions of the steps already marked.
 */
export function nextStepIndex(steps: readonly { position: number }[], done: readonly number[]): number | null {
  const marked = new Set(done);
  const index = steps.findIndex((step) => !marked.has(step.position));
  return index === -1 ? null : index;
}

/** How many steps are still unmarked. */
export function pendingStepCount(steps: readonly { position: number }[], done: readonly number[]): number {
  const marked = new Set(done);
  return steps.filter((step) => !marked.has(step.position)).length;
}

/**
 * Seconds left of the suggested time, never below zero: at zero the screen says "Continue no seu
 * ritmo." and nothing changes state (decisoes-de-produto: Regras de execução).
 */
export function remainingSeconds(timerMinutes: number, elapsedSeconds: number): number {
  return Math.max(0, Math.ceil(timerMinutes * 60 - Math.max(0, elapsedSeconds)));
}

/**
 * Whole minutes to announce to a screen reader: "Faltam 5 minutos". Rounded up, so it says 1 until
 * the very end, and it changes once a minute, never every second.
 */
export function remainingMinutesToAnnounce(seconds: number): number {
  return Math.ceil(Math.max(0, seconds) / 60);
}

export const COMPLETION_MESSAGES = ['crystals_earned', 'crystals_on_the_way'] as const;
export type CompletionMessageKey = (typeof COMPLETION_MESSAGES)[number];

export interface CompletionMessage {
  key: CompletionMessageKey;
  crystals: number;
}

/**
 * What completing says: "+15 cristais!" when the crystals go straight to the balance, or "+15
 * cristais a caminho" while a guardian checks it. The key; the text lives in the app.
 */
export function completionMessage(occurrence: { needsConfirmation: boolean; crystals: number }): CompletionMessage {
  return {
    key: occurrence.needsConfirmation ? 'crystals_on_the_way' : 'crystals_earned',
    crystals: occurrence.crystals,
  };
}
