import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldGroup } from '@/components/ui/field-group';
import { activeShortcut, DAY_SHORTCUT_NAMES, shortcutDays, toggleDay, WEEK_ORDER } from '@/features/tasks/lib/day-shortcuts';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm;

export interface DaysFieldProps {
  id: string;
  value: number[];
  onChange: (days: number[]) => void;
  error?: string;
}

/** Days of a recurring task: shortcuts that set several days, then a checkbox per day, Monday first. */
export function DaysField({ id, value, onChange, error }: DaysFieldProps) {
  const active = activeShortcut(value);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={text.shortcuts} className="flex flex-wrap gap-2">
        {DAY_SHORTCUT_NAMES.map((name) => (
          <Button
            key={name}
            type="button"
            variant="secondary"
            size="sm"
            // Pressed while the days are exactly this shortcut's.
            aria-pressed={active === name}
            className="aria-pressed:border-primary aria-pressed:bg-surface-sunken"
            onClick={() => onChange(shortcutDays(name))}
          >
            {text.shortcutNames[name]}
          </Button>
        ))}
      </div>
      <FieldGroup id={id} legend={text.days} orientation="horizontal" error={error}>
        {WEEK_ORDER.map((day) => (
          <Checkbox
            key={day}
            label={text.dayNames[day]}
            checked={value.includes(day)}
            aria-invalid={error ? true : undefined}
            onChange={(event) => onChange(toggleDay(value, day, event.target.checked))}
          />
        ))}
      </FieldGroup>
    </div>
  );
}
