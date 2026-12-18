'use client';

import { useState } from 'react';
import { EyeIcon, EyeOffIcon } from '@/components/icons';
import { messages } from '@/messages/pt-BR';
import type { AuthMessageCode } from '../form-state';
import { describedBy, FieldErrors } from './field-errors';
import {
  fieldClass,
  hintClass,
  labelClass,
  passwordBoxClass,
  passwordInputClass,
  passwordToggleClass,
} from './form-styles';

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  autoComplete: 'current-password' | 'new-password';
  hint?: string;
  errors?: readonly AuthMessageCode[];
}

/**
 * Password input with an icon-only show/hide toggle. The accessible name stays "Mostrar senha" and the
 * state goes in aria-pressed; changing both would make screen readers announce the state twice.
 */
export function PasswordField({ id, name, label, autoComplete, hint, errors }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = messages.auth.showPassword;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = `${id}-errors`;
  const hasErrors = Boolean(errors?.length);

  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {hint ? (
        <p id={hintId} className={hintClass}>
          {hint}
        </p>
      ) : null}
      <div className={passwordBoxClass(hasErrors)}>
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={hasErrors || undefined}
          aria-describedby={describedBy(hintId, hasErrors && errorId)}
          className={passwordInputClass}
        />
        <button
          type="button"
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
          className={passwordToggleClass}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      <FieldErrors id={errorId} codes={errors} />
    </div>
  );
}
