import { describe, expect, it } from 'vitest';
import { addStep, moveStep, removeStep, toStepItems } from '@/features/tasks/lib/step-list';

const texts = (steps: { text: string }[]) => steps.map((step) => step.text);

describe('step list', () => {
  it('adding puts an empty step at the end and focuses its input', () => {
    const steps = toStepItems(['A']);
    const result = addStep(steps);
    expect(texts(result.steps)).toEqual(['A', '']);
    expect(result.focus).toEqual({ kind: 'input', key: result.steps[1]!.key });
  });

  it('keys are unique', () => {
    const steps = toStepItems(['A', 'B', 'C']);
    expect(new Set(steps.map((step) => step.key)).size).toBe(3);
  });

  it('removing focuses the step now in its place, else the one before, else "Adicionar etapa"', () => {
    const steps = toStepItems(['A', 'B', 'C']);
    const middle = removeStep(steps, steps[1]!.key);
    expect(texts(middle.steps)).toEqual(['A', 'C']);
    expect(middle.focus).toEqual({ kind: 'input', key: steps[2]!.key });

    const last = removeStep(steps, steps[2]!.key);
    expect(last.focus).toEqual({ kind: 'input', key: steps[1]!.key });

    const only = toStepItems(['A']);
    expect(removeStep(only, only[0]!.key)).toEqual({ steps: [], focus: { kind: 'add' } });
  });

  it('moving up and down swaps with the neighbor and keeps the focus on the pressed button', () => {
    const steps = toStepItems(['A', 'B', 'C']);
    const down = moveStep(steps, steps[0]!.key, 1);
    expect(texts(down.steps)).toEqual(['B', 'A', 'C']);
    expect(down.focus).toEqual({ kind: 'down', key: steps[0]!.key });
    expect(down.position).toBe(2);

    const up = moveStep(steps, steps[1]!.key, -1);
    expect(texts(up.steps)).toEqual(['B', 'A', 'C']);
    expect(up.focus).toEqual({ kind: 'down', key: steps[1]!.key });
    expect(up.position).toBe(1);
  });

  it('reaching an end moves the focus to the other button, which still works', () => {
    const steps = toStepItems(['A', 'B', 'C']);
    expect(moveStep(steps, steps[1]!.key, 1).focus).toEqual({ kind: 'up', key: steps[1]!.key });
    expect(moveStep(steps, steps[1]!.key, -1).focus).toEqual({ kind: 'down', key: steps[1]!.key });
  });

  it('moving past an end changes nothing', () => {
    const steps = toStepItems(['A', 'B']);
    expect(texts(moveStep(steps, steps[0]!.key, -1).steps)).toEqual(['A', 'B']);
    expect(texts(moveStep(steps, steps[1]!.key, 1).steps)).toEqual(['A', 'B']);
  });
});
