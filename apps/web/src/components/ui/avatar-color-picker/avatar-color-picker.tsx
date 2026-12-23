'use client';

import { AVATAR_COLORS, type AvatarColor } from '@hackathon/core';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { choiceChip, choiceChipBorder, choiceTick } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { Avatar } from '@/components/ui/avatar';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, type FieldErrorValue } from '@/components/ui/field';

export interface AvatarColorPickerProps
  extends Omit<ComponentProps<'fieldset'>, 'children' | 'onChange' | 'defaultValue'> {
  legend: string;
  /** Name of the radios in the form. */
  name: string;
  /** The chosen color; null while none is chosen. */
  value: AvatarColor | null;
  onChange: (color: AvatarColor) => void;
  /** Name shown in each avatar, so the person sees their initials in every color. */
  previewName: string;
  hint?: ReactNode;
  error?: FieldErrorValue;
}

/**
 * The 8 colors of the avatar palette as a radio group: each option shows the avatar in that color
 * and the color's name, so the choice never depends on color alone. Native radios: Tab enters the
 * group on the chosen option and the arrow keys move between options (and choose).
 */
export function AvatarColorPicker({
  id: idProp,
  legend,
  name,
  value,
  onChange,
  previewName,
  hint,
  error,
  disabled,
  className,
  ...rest
}: AvatarColorPickerProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const colorNames = messages.ui.avatarColors;

  return (
    <fieldset
      {...rest}
      id={id}
      role="radiogroup"
      disabled={disabled}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error, rest['aria-describedby'])}
      className={cx('flex min-w-0 flex-col gap-2', className)}
    >
      <legend className="mb-2 text-label text-ink">{legend}</legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <FieldError id={ids.error} messages={errors} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {AVATAR_COLORS.map((color) => (
          <label
            key={color}
            className={cx(choiceChip, choiceChipBorder(invalid), 'rounded-md px-2')}
          >
            <input
              type="radio"
              name={name}
              value={color}
              checked={value === color}
              onChange={() => onChange(color)}
              className="sr-only"
            />
            <Avatar name={previewName || colorNames[color]} color={color} size="sm" decorative />
            <span className="flex-1">{colorNames[color]}</span>
            <Icon name="check" className={choiceTick} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
