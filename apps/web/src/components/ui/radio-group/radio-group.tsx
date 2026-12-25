'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { choiceChip, choiceGroupFrame, choiceTick } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, LabelText, type FieldErrorValue } from '@/components/ui/field';

export interface RadioOption<Value extends string> {
  value: Value;
  label: ReactNode;
  /** Extra text under the label, read as the option's description. */
  description?: ReactNode;
}

export interface RadioGroupProps<Value extends string>
  extends Omit<ComponentProps<'fieldset'>, 'children' | 'onChange' | 'defaultValue'> {
  legend: string;
  /** Adds "(opcional)" to the label. A required field has no mark. */
  optional?: boolean;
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
 * so the arrow keys move between options, drawn as the Design System ChoiceChips (approved: the web
 * keeps native radios with the chips' look). Each option is tap-target tall and clickable whole.
 */
export function RadioGroup<Value extends string>({
  id: idProp,
  legend,
  optional = false,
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
  const hasDescriptions = options.some((option) => option.description !== undefined);

  return (
    <fieldset
      {...rest}
      id={id}
      role="radiogroup"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error, rest['aria-describedby'])}
      className={cx('flex min-w-0 flex-col gap-2', className)}
    >
      <legend className="mb-2 text-label text-ink">
        <LabelText optional={optional}>{legend}</LabelText>
      </legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      {/* Short options wrap as pills; options with a description stack as rounded tiles. With an error,
          they stay on screen inside the 2px error border of the group, with the message right below. */}
      <div className={choiceGroupFrame(invalid)}>
        <div className={hasDescriptions ? 'flex flex-col gap-2' : 'flex flex-wrap gap-2'}>
          {options.map((option) => {
            const optionId = `${id}-${option.value}`;
            return (
              <label
                key={option.value}
                htmlFor={optionId}
                className={cx(
                  choiceChip,
                  'px-4',
                  hasDescriptions ? 'rounded-md py-3' : 'rounded-pill',
                )}
              >
                <input
                  id={optionId}
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={value === option.value}
                  onChange={() => onChange(option.value)}
                  aria-labelledby={`${optionId}-label`}
                  aria-describedby={option.description ? `${optionId}-description` : undefined}
                  className="sr-only"
                />
                <Icon name="check" className={choiceTick} />
                <span className="flex flex-col gap-1">
                  <span id={`${optionId}-label`}>{option.label}</span>
                  {option.description ? (
                    <span id={`${optionId}-description`} className="text-caption font-normal text-ink-muted">
                      {option.description}
                    </span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <FieldError id={ids.error} messages={errors} />
    </fieldset>
  );
}
