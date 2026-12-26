'use client';

import { useId, useState, type ChangeEvent, type ComponentProps, type ReactNode } from 'react';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import {
  FieldError,
  FieldHint,
  LabelText,
  controlClass,
  describedBy,
  errorList,
  fieldIds,
  labelClass,
  type FieldErrorValue,
} from '@/components/ui/field';

export interface TextAreaProps extends Omit<ComponentProps<'textarea'>, 'children'> {
  label: string;
  hint?: ReactNode;
  /** Error text: one message or several. Sets aria-invalid and the 2px error border, with an icon. */
  error?: FieldErrorValue;
  /** Adds "(opcional)" to the label. A required field has no mark. */
  optional?: boolean;
  /** Shows "n de max caracteres" under the field. Needs maxLength. */
  showCount?: boolean;
}

/**
 * Labeled multi-line text, with hint, error and an optional character count: the same box as the
 * TextField (docs/design-system/components/TextField), rows tall (4 by default), resizable in height.
 */
export function TextArea({
  id: idProp,
  label,
  hint,
  error,
  optional = false,
  showCount = false,
  maxLength,
  value,
  defaultValue,
  onChange,
  rows = 4,
  className,
  ...rest
}: TextAreaProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const counted = showCount && maxLength !== undefined;

  // Uncontrolled fields keep their own length; controlled ones are read from value.
  const [typedLength, setTypedLength] = useState(String(defaultValue ?? '').length);
  const length = value !== undefined ? String(value).length : typedLength;

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setTypedLength(event.target.value.length);
    onChange?.(event);
  };

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className={labelClass}>
        <LabelText optional={optional}>{label}</LabelText>
      </label>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <textarea
        {...rest}
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChange={handleChange}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error, counted && ids.count, rest['aria-describedby'])}
        className={controlClass({ invalid, className: 'resize-y py-2 read-only:bg-surface-sunken' })}
      />
      <FieldError id={ids.error} messages={errors} />
      {counted ? (
        <p id={ids.count} className="self-end text-caption text-ink-muted">
          {messages.ui.characterCount(length, maxLength)}
        </p>
      ) : null}
    </div>
  );
}
