import { DEFAULT_RULES_CONFIG } from '@hackathon/core';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MinusIcon, PlusIcon } from '@/features/tasks/components/task-icons';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm;
const MAX = DEFAULT_RULES_CONFIG.crystalsMax;

export interface CrystalsFieldProps {
  id: string;
  /** As typed. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

const clamp = (value: number) => Math.min(MAX, Math.max(0, value));

/** Crystals from 0 to the maximum: a number field with − and + beside it. */
export function CrystalsField({ id, value, onChange, error }: CrystalsFieldProps) {
  const current = Number.parseInt(value, 10);
  const base = Number.isNaN(current) ? 0 : current;
  return (
    <div className="flex items-start gap-2">
      <TextField
        id={id}
        label={text.crystals}
        hint={text.crystalsHint(MAX)}
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX}
        step={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={error}
        className="min-w-0 flex-1"
      />
      {/* Aligned with the input: below the label and the hint. */}
      <div className="flex gap-1 self-end">
        <Button type="button" variant="secondary" aria-label={text.fewerCrystals} disabled={base <= 0} onClick={() => onChange(String(clamp(base - 1)))}>
          <MinusIcon />
        </Button>
        <Button type="button" variant="secondary" aria-label={text.moreCrystals} disabled={base >= MAX} onClick={() => onChange(String(clamp(base + 1)))}>
          <PlusIcon />
        </Button>
      </div>
    </div>
  );
}
