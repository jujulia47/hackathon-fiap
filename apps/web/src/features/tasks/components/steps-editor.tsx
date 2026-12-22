'use client';

import { DEFAULT_RULES_CONFIG } from '@hackathon/core';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { TextField } from '@/components/ui/text-field';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '@/features/tasks/components/task-icons';
import { addStep, moveStep, removeStep, type StepFocus, type StepItem } from '@/features/tasks/lib/step-list';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm;
const MAX = DEFAULT_RULES_CONFIG.taskStepsMax;

export const STEP_ADD_ID = 'task-step-add';
export const stepInputId = (key: string) => `task-step-${key}`;
const stepButtonId = (key: string, kind: 'up' | 'down') => `task-step-${key}-${kind}`;

const focusTargetId = (focus: StepFocus) =>
  focus.kind === 'add' ? STEP_ADD_ID : focus.kind === 'input' ? stepInputId(focus.key) : stepButtonId(focus.key, focus.kind);

export interface StepsEditorProps {
  steps: StepItem[];
  onChange: (steps: StepItem[]) => void;
  /** Message of each step with a problem, by the step's key. */
  stepErrors: Partial<Record<string, string>>;
  /** Problem of the list as a whole (too many steps). */
  listError?: string;
}

/**
 * The task's steps: a list of fields with buttons to move up, move down and remove, and "Adicionar
 * etapa" at the end. Buttons, not dragging, so the keyboard and screen readers do it all. After each
 * change the focus goes where the change happened, and a live region says what moved.
 */
export function StepsEditor({ steps, onChange, stepErrors, listError }: StepsEditorProps) {
  const [focus, setFocus] = useState<StepFocus | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (focus) document.getElementById(focusTargetId(focus))?.focus();
  }, [focus]);

  const apply = (result: { steps: StepItem[]; focus: StepFocus }, said: string) => {
    onChange(result.steps);
    // A new object each time, so the same target is focused again.
    setFocus({ ...result.focus });
    setAnnouncement(said);
  };

  const full = steps.length >= MAX;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-caption text-ink-muted">{text.stepsHint}</p>
      <p className="text-label text-ink" aria-live="polite">
        {text.stepsCount(steps.length, MAX)}
      </p>
      <FieldError id="task-steps-error" messages={listError ? [listError] : []} />
      {steps.length > 0 ? (
        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => {
            const position = index + 1;
            return (
              <li key={step.key} className="flex flex-wrap items-end gap-2">
                <TextField
                  id={stepInputId(step.key)}
                  label={text.step(position)}
                  value={step.text}
                  onChange={(event) =>
                    onChange(steps.map((item) => (item.key === step.key ? { ...item, text: event.target.value } : item)))
                  }
                  maxLength={DEFAULT_RULES_CONFIG.taskStepMaxLength}
                  autoComplete="off"
                  error={stepErrors[step.key]}
                  className="min-w-0 flex-1 basis-full sm:basis-auto"
                />
                <div className="flex gap-1">
                  <Button
                    id={stepButtonId(step.key, 'up')}
                    type="button"
                    variant="secondary"
                    aria-label={text.moveUp(position)}
                    disabled={index === 0}
                    onClick={() => {
                      const result = moveStep(steps, step.key, -1);
                      apply(result, text.stepMoved(result.position));
                    }}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    id={stepButtonId(step.key, 'down')}
                    type="button"
                    variant="secondary"
                    aria-label={text.moveDown(position)}
                    disabled={index === steps.length - 1}
                    onClick={() => {
                      const result = moveStep(steps, step.key, 1);
                      apply(result, text.stepMoved(result.position));
                    }}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={text.removeStep(position)}
                    onClick={() => apply(removeStep(steps, step.key), text.stepRemoved)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button
          id={STEP_ADD_ID}
          type="button"
          variant="secondary"
          icon={<PlusIcon className="size-icon-md" />}
          disabled={full}
          onClick={() => apply(addStep(steps), '')}
        >
          {text.addStep}
        </Button>
        {full ? <p className="text-caption text-ink-muted">{text.stepsFull(MAX)}</p> : null}
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
