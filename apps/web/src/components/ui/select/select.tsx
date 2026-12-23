import { useId, type ComponentProps, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { cx } from '@/components/ui/class-names';
import {
  FieldError,
  FieldHint,
  controlClass,
  describedBy,
  errorList,
  fieldIds,
  labelClass,
  LabelText,
  type FieldErrorValue,
} from '@/components/ui/field';

export interface SelectProps extends Omit<ComponentProps<'select'>, 'size' | 'multiple'> {
  label: string;
  /** Adds "(opcional)" to the label. A required field has no mark. */
  optional?: boolean;
  hint?: ReactNode;
  error?: FieldErrorValue;
  /** First option, with an empty value, shown until the user picks one. It cannot be picked back. */
  placeholder?: string;
  /** Marks the control invalid without a message of its own (the error belongs to its group). */
  invalid?: boolean;
  /** The <option> elements. */
  children: ReactNode;
}

/** Native <select> styled with the Design System, with label, hint, error and placeholder. */
export function Select({
  id: idProp,
  label,
  optional = false,
  hint,
  error,
  placeholder,
  invalid: invalidProp = false,
  value,
  defaultValue,
  className,
  children,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0 || invalidProp;
  // Uncontrolled with a placeholder: start on the empty option.
  const initial = value === undefined && defaultValue === undefined && placeholder ? '' : defaultValue;

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className={labelClass}>
        <LabelText optional={optional}>{label}</LabelText>
      </label>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <div className="relative">
        <select
          {...rest}
          id={id}
          value={value}
          defaultValue={initial}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error, rest['aria-describedby'])}
          // pr-12 (space-12) leaves room for the arrow, which sits at right-3 and is icon-md wide.
          className={controlClass({ invalid, className: 'appearance-none pr-12' })}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {children}
        </select>
        <Icon name="chevron-down" className="pointer-events-none absolute top-1/2 right-3 size-icon-md -translate-y-1/2 text-ink-muted" />
      </div>
      <FieldError id={ids.error} messages={errors} />
    </div>
  );
}
