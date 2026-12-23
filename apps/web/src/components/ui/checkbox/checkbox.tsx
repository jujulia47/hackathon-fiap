'use client';

import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';
import { fieldIds } from '@/components/ui/field';

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type' | 'size' | 'children'> {
  label: ReactNode;
  /** Extra text under the label, read as the checkbox description. */
  description?: ReactNode;
  /** "Some selected" (as in "Selecionar todas"): a dash in place of the check; read as mixed. */
  indeterminate?: boolean;
}

/**
 * Native checkbox drawn with tokens (docs/design-system/components/Checkbox): a 24px box with a 2px
 * line-strong border on surface-card; checked or indeterminate, forest with a check or a dash in
 * on-forest, so the state never depends on color alone. Disabled: surface-sunken box, line border
 * and ink-muted text, never opacity. The whole row (label and description) is clickable and
 * tap-target tall.
 */
export function Checkbox({ id: idProp, label, description, indeterminate = false, className, ...rest }: CheckboxProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const labelId = `${id}-label`;
  const ids = fieldIds(id);
  const ref = useRef<HTMLInputElement>(null);

  // indeterminate exists only as a DOM property, not as an attribute.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      htmlFor={id}
      // has-disabled: also applies when a disabled FieldGroup (fieldset) disables the input.
      className={cx('group flex min-h-tap-target cursor-pointer items-start gap-3 py-3 has-disabled:cursor-not-allowed', className)}
    >
      <span className="relative flex shrink-0">
        <input
          {...rest}
          ref={ref}
          id={id}
          type="checkbox"
          // The label holds the description too: name from the label text only, description apart.
          aria-labelledby={labelId}
          aria-describedby={description ? ids.description : undefined}
          className={cx(
            'peer size-icon-md appearance-none rounded-sm border-thick border-line-strong bg-surface-card',
            'checked:border-forest checked:bg-forest indeterminate:border-forest indeterminate:bg-forest',
            'aria-invalid:border-error',
            'disabled:border-line disabled:bg-surface-sunken',
            focusRing,
          )}
        />
        <Icon
          name="check"
          className="pointer-events-none invisible absolute inset-0 size-icon-md text-on-forest peer-checked:visible peer-indeterminate:invisible"
        />
        <Icon
          name="minus"
          className="pointer-events-none invisible absolute inset-0 size-icon-md text-on-forest peer-indeterminate:visible"
        />
      </span>
      <span className="flex flex-col gap-1">
        <span id={labelId} className="text-body text-ink group-has-disabled:text-ink-muted">
          {label}
        </span>
        {description ? (
          <span id={ids.description} className="text-caption text-ink-muted">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}
