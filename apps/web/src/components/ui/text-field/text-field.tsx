'use client';

import { useId, useState, type ChangeEvent, type ComponentProps, type ReactNode } from 'react';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import {
  FieldError,
  FieldHint,
  FieldSuccess,
  LabelText,
  controlClass,
  describedBy,
  errorList,
  fieldIds,
  labelClass,
  type FieldErrorValue,
} from '@/components/ui/field';

export interface TextFieldProps extends Omit<ComponentProps<'input'>, 'size' | 'children'> {
  label: string;
  hint?: ReactNode;
  /** Error text: one message or several. Sets aria-invalid and the 2px error border, with an icon. */
  error?: FieldErrorValue;
  /** Success text, only where it helps (a valid code): check icon and forest text. Ignored with an error. */
  success?: ReactNode;
  /** Adds "(opcional)" to the label. A required field has no mark. */
  optional?: boolean;
  /** Shows "n de max caracteres" under the field. Needs maxLength. */
  showCount?: boolean;
  /** Control at the end of the box, such as PasswordField's toggle. The text never runs under it. */
  trailing?: ReactNode;
}

/** Labeled text input with hint, error and an optional character count. */
export function TextField({
  id: idProp,
  label,
  hint,
  error,
  success,
  optional = false,
  showCount = false,
  trailing,
  maxLength,
  value,
  defaultValue,
  onChange,
  className,
  ...rest
}: TextFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const succeeded = !invalid && Boolean(success);
  const counted = showCount && maxLength !== undefined;

  // Uncontrolled inputs keep their own length; controlled ones are read from value.
  const [typedLength, setTypedLength] = useState(String(defaultValue ?? '').length);
  const length = value !== undefined ? String(value).length : typedLength;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setTypedLength(event.target.value.length);
    onChange?.(event);
  };

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className={labelClass}>
        <LabelText optional={optional}>{label}</LabelText>
      </label>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <div className="relative">
        <input
          {...rest}
          id={id}
          maxLength={maxLength}
          value={value}
          defaultValue={defaultValue}
          onChange={handleChange}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy(
            hint ? ids.hint : undefined,
            invalid && ids.error,
            succeeded && ids.success,
            counted && ids.count,
            rest['aria-describedby'],
          )}
          className={controlClass({
            invalid,
            className: cx('read-only:bg-surface-sunken', trailing ? 'pr-tap-target' : undefined),
          })}
        />
        {trailing}
      </div>
      <FieldError id={ids.error} messages={errors} />
      {succeeded ? <FieldSuccess id={ids.success}>{success}</FieldSuccess> : null}
      {counted ? (
        <p id={ids.count} className="self-end text-caption text-ink-muted">
          {messages.ui.characterCount(length, maxLength)}
        </p>
      ) : null}
    </div>
  );
}
