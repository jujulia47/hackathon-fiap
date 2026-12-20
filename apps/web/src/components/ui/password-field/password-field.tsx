'use client';

import { useId, useState } from 'react';
import { EyeIcon, EyeOffIcon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { TextField, type TextFieldProps } from '@/components/ui/text-field';

export interface PasswordFieldProps extends Omit<TextFieldProps, 'type' | 'trailing' | 'showCount'> {
  autoComplete: 'current-password' | 'new-password';
}

// Icon-only toggle inside the field box, 1px in from the border on each side, tap-target wide:
// ink-muted icon on a surface-sunken background on hover. inset-y-px and right-px are the same 1px
// exception as the field border.
const toggleClass =
  'absolute inset-y-px right-px flex w-tap-target items-center justify-center rounded-sm ' +
  'text-ink-muted transition duration-fast enabled:hover:bg-surface-sunken enabled:hover:text-ink ' +
  `disabled:opacity-60 reduced-motion:transition-none ${focusRing}`;

/**
 * Password input with an icon-only show/hide toggle. The accessible name stays "Mostrar senha" and the
 * state goes in aria-pressed; changing both would make screen readers announce the state twice.
 */
export function PasswordField({ id: idProp, disabled, ...rest }: PasswordFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const [visible, setVisible] = useState(false);
  const toggleLabel = messages.ui.showPassword;

  return (
    <TextField
      {...rest}
      id={id}
      type={visible ? 'text' : 'password'}
      disabled={disabled}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-pressed={visible}
          aria-controls={id}
          disabled={disabled}
          onClick={() => setVisible((current) => !current)}
          className={toggleClass}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      }
    />
  );
}
