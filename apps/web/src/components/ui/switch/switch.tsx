'use client';

import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';
import { fieldIds } from '@/components/ui/field';

export interface SwitchProps
  extends Omit<ComponentProps<'button'>, 'type' | 'role' | 'value' | 'defaultValue' | 'onChange' | 'children'> {
  label: ReactNode;
  /** Extra text under the label, read as the switch description. */
  description?: ReactNode;
  /** Controlled state. Leave it out and use defaultChecked for an uncontrolled switch. */
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** With a name, a hidden input sends value in the form while the switch is on. */
  name?: string;
  value?: string;
}

/**
 * On/off switch: a button with role="switch" and aria-checked. The thumb position shows the state,
 * not only the color. The label is a <label> for the button, so clicking it also toggles.
 */
export function Switch({
  id: idProp,
  label,
  description,
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  name,
  value = 'on',
  disabled,
  className,
  onClick,
  ...rest
}: SwitchProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const labelId = `${id}-label`;
  const ids = fieldIds(id);
  const [ownChecked, setOwnChecked] = useState(defaultChecked);
  const checked = checkedProp ?? ownChecked;

  return (
    // has-disabled: also dims the row when a disabled FieldGroup (fieldset) disables the button.
    <div className={cx('flex min-h-tap-target items-start gap-3 py-3 has-disabled:opacity-60 has-disabled:**:cursor-not-allowed', className)}>
      <button
        {...rest}
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? ids.description : undefined}
        disabled={disabled}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          setOwnChecked(!checked);
          onCheckedChange?.(!checked);
        }}
        // Track: 48 × 24 (spacing-12 × icon-md), pill, inset ring in line-strong as its 3:1 edge
        // (Tailwind's 1px inset-ring, same exception as the field border). Thumb: icon-sm, moves
        // spacing-6 to the right when on.
        className={cx(
          'group inline-flex h-icon-md w-12 shrink-0 items-center rounded-pill p-1',
          'bg-surface-sunken inset-ring inset-ring-line-strong',
          'aria-checked:bg-primary aria-checked:inset-ring-primary',
          'transition duration-fast reduced-motion:transition-none',
          focusRing,
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            'size-icon-sm rounded-pill bg-ink-muted transition duration-fast reduced-motion:transition-none',
            'group-aria-checked:translate-x-6 group-aria-checked:bg-on-primary',
          )}
        />
      </button>
      {name && checked ? <input type="hidden" name={name} value={value} /> : null}
      <span className="flex flex-col gap-1">
        <label id={labelId} htmlFor={id} className="cursor-pointer text-body text-ink">
          {label}
        </label>
        {description ? (
          <span id={ids.description} className="text-caption text-ink-muted">
            {description}
          </span>
        ) : null}
      </span>
    </div>
  );
}
