// The steps of the task form as a list of items with a stable key, so React keeps each input (and
// its focus) while steps are added, removed and moved. Each change says which element takes the
// focus after it.

export interface StepItem {
  key: string;
  text: string;
}

/** What takes the focus after a change: a step's input, a step's button, or "Adicionar etapa". */
export type StepFocus = { kind: 'input' | 'up' | 'down'; key: string } | { kind: 'add' };

let nextKey = 0;
export const newStepKey = () => `step-${++nextKey}`;

export const toStepItems = (texts: readonly string[]): StepItem[] => texts.map((text) => ({ key: newStepKey(), text }));

/** Adds an empty step at the end; its input takes the focus. */
export function addStep(steps: readonly StepItem[]): { steps: StepItem[]; focus: StepFocus } {
  const step = { key: newStepKey(), text: '' };
  return { steps: [...steps, step], focus: { kind: 'input', key: step.key } };
}

/** Removes a step; the focus goes to the step now in its place, else the one before, else "Adicionar etapa". */
export function removeStep(steps: readonly StepItem[], key: string): { steps: StepItem[]; focus: StepFocus } {
  const index = steps.findIndex((step) => step.key === key);
  if (index < 0) return { steps: [...steps], focus: { kind: 'add' } };
  const next = steps.filter((step) => step.key !== key);
  const neighbor = next[index] ?? next[index - 1];
  return { steps: next, focus: neighbor ? { kind: 'input', key: neighbor.key } : { kind: 'add' } };
}

/**
 * Moves a step one place up (-1) or down (+1). The focus stays on the button pressed, or on the
 * other one when the step reached the end where that button no longer works.
 */
export function moveStep(
  steps: readonly StepItem[],
  key: string,
  direction: -1 | 1,
): { steps: StepItem[]; focus: StepFocus; position: number } {
  const index = steps.findIndex((step) => step.key === key);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= steps.length) {
    return { steps: [...steps], focus: { kind: direction < 0 ? 'up' : 'down', key }, position: index + 1 };
  }
  const next = [...steps];
  [next[index], next[target]] = [next[target]!, next[index]!];
  const atEnd = direction < 0 ? target === 0 : target === next.length - 1;
  const pressed = direction < 0 ? 'up' : 'down';
  const other = direction < 0 ? 'down' : 'up';
  return { steps: next, focus: { kind: atEnd ? other : pressed, key }, position: target + 1 };
}
