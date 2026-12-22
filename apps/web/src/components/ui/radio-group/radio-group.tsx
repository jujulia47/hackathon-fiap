'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, type FieldErrorValue } from '@/components/ui/field';

export interface RadioOption<Value extends string> {
  value: Value;
  label: ReactNode;
  /** Extra text under the label, read as the option's description. */
  description?: ReactNode;
}

export interface RadioGroupProps<Value extends string>
  extends Omit<ComponentProps<'fieldset'>, 'children' | 'onChange' | 'defaultValue'> {
  legend: string;
  name: string;
  options: readonly RadioOption<Value>[];
  /** The chosen option; null while none is chosen. */
  value: Value | null;
  onChange: (value: Value) => void;
  hint?: ReactNode;
  error?: FieldErrorValue;
}

/**
 * One choice among a few options, each with an optional description: native radios in a fieldset,
 * so the arrow keys move between options. The whole row is clickable and tap-target tall.
 */
export function RadioGroup<Value extends string>({
  id: idProp,
  legend,
  name,
  options,
  value,
  onChange,
  hint,
  error,
  className,
  ...rest
}: RadioGroupProps<Value>) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;

  return (
    <fieldset
      {...rest}
      id={id}
      role="radiogroup"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error, rest['aria-describedby'])}
      className={cx('flex min-w-0 flex-col gap-2', className)}
    >
      <legend className="mb-2 text-label text-ink">{legend}</legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <FieldError id={ids.error} messages={errors} />
      <div className="flex flex-col">
        {options.map((option) => {
          const optionId = `${id}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className="flex min-h-tap-target cursor-pointer items-start gap-3 py-3 has-disabled:cursor-not-allowed has-disabled:opacity-disabled"
            >
              <span className="relative flex shrink-0">
                <input
                  id={optionId}
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={value === option.value}
                  onChange={() => onChange(option.value)}
                  aria-labelledby={`${optionId}-label`}
                  aria-describedby={option.description ? `${optionId}-description` : undefined}
                  className={cx(
                    'peer size-icon-md appearance-none rounded-pill border-thin bg-surface-card',
                    'checked:border-primary checked:bg-primary',
                    invalid ? 'border-error' : 'border-line-strong',
                    focusRing,
                  )}
                />
                {/* The dot: the state is shown by shape too, not only by the fill color. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none invisible absolute inset-0 m-auto size-2 rounded-pill bg-on-primary peer-checked:visible"
                />
              </span>
              <span className="flex flex-col gap-1">
                <span id={`${optionId}-label`} className="text-body text-ink">
                  {option.label}
                </span>
                {option.description ? (
                  <span id={`${optionId}-description`} className="text-caption text-ink-muted">
                    {option.description}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
