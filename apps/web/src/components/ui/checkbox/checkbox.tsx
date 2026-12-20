import { useId, type ComponentProps, type ReactNode } from 'react';
import { CheckIcon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';
import { fieldIds } from '@/components/ui/field';

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type' | 'size' | 'children'> {
  label: ReactNode;
  /** Extra text under the label, read as the checkbox description. */
  description?: ReactNode;
}

/**
 * Native checkbox drawn with tokens: line-strong box on surface-card, primary when checked, with a
 * check mark in on-primary. The whole row (label and description) is clickable and tap-target tall.
 */
export function Checkbox({ id: idProp, label, description, disabled, className, ...rest }: CheckboxProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const labelId = `${id}-label`;
  const ids = fieldIds(id);

  return (
    <label
      htmlFor={id}
      // has-disabled: also dims the row when a disabled FieldGroup (fieldset) disables the input.
      className={cx(
        'flex min-h-tap-target cursor-pointer items-start gap-3 py-3',
        'has-disabled:cursor-not-allowed has-disabled:opacity-disabled',
        className,
      )}
    >
      <span className="relative flex shrink-0">
        <input
          {...rest}
          id={id}
          type="checkbox"
          disabled={disabled}
          // The label holds the description too: name from the label text only, description apart.
          aria-labelledby={labelId}
          aria-describedby={description ? ids.description : undefined}
          className={cx(
            'peer size-icon-md appearance-none rounded-sm border-thin border-line-strong bg-surface-card',
            'checked:border-primary checked:bg-primary',
            'aria-invalid:border-error',
            focusRing,
          )}
        />
        <CheckIcon className="pointer-events-none invisible absolute inset-0 size-icon-md text-on-primary peer-checked:visible" />
      </span>
      <span className="flex flex-col gap-1">
        <span id={labelId} className="text-body text-ink">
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
