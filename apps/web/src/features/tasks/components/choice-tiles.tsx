import { createElement, useId, type ComponentType, type ReactNode } from 'react';
import { CheckIcon, type IconProps } from '@/components/icons';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, type FieldErrorValue } from '@/components/ui/field';

export interface ChoiceTile<Value extends string> {
  value: Value;
  /** Visible name of the option, which is also its accessible name. */
  label: string;
  icon: ComponentType<IconProps>;
}

export interface ChoiceTilesProps<Value extends string> {
  id: string;
  legend: string;
  name: string;
  options: readonly ChoiceTile<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  hint?: ReactNode;
  error?: FieldErrorValue;
}

/**
 * One choice shown as tiles with an icon and a name (the task's icon, the category): native radios
 * in a fieldset, so Tab enters on the chosen tile and the arrow keys move and choose. The chosen
 * tile has a thick border and a check mark, not color alone.
 */
export function ChoiceTiles<Value extends string>({ id, legend, name, options, value, onChange, hint, error }: ChoiceTilesProps<Value>) {
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const labelPrefix = useId();

  return (
    <fieldset
      id={id}
      role="radiogroup"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error)}
      className="flex min-w-0 flex-col gap-2"
    >
      <legend className="mb-2 text-label text-ink">{legend}</legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <FieldError id={ids.error} messages={errors} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {options.map((option) => {
          const labelId = `${labelPrefix}-${option.value}`;
          return (
            <label
              key={option.value}
              className={cx(
                'flex min-h-tap-target cursor-pointer items-center gap-2 rounded-md border-thin bg-surface-card p-2',
                'transition duration-fast reduced-motion:transition-none hover:bg-surface-sunken',
                'has-checked:border-thick has-checked:border-primary',
                'has-focus-visible:outline-thick has-focus-visible:outline-offset-thick has-focus-visible:outline-focus',
                invalid ? 'border-error' : 'border-line-strong',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                aria-labelledby={labelId}
                className="peer sr-only"
              />
              {createElement(option.icon, { className: 'size-icon-md shrink-0 text-primary-ink' })}
              <span id={labelId} className="flex-1 text-body text-ink">
                {option.label}
              </span>
              <CheckIcon className="invisible size-icon-sm shrink-0 text-primary-ink peer-checked:visible" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
