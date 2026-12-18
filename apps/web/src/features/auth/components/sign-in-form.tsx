'use client';

import { useActionState } from 'react';
import { primaryButtonClass } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { signInAction } from '../actions';
import { initialSignInState, type SignInField } from '../form-state';
import { ErrorSummary } from './error-summary';
import { PasswordField } from './password-field';
import { summaryItems } from './summary-items';
import { TextField } from './text-field';

const FIELD_IDS: Record<SignInField, string> = {
  email: 'login-email',
  password: 'login-password',
};

export function SignInForm() {
  const [state, formAction, isPending] = useActionState(signInAction, initialSignInState);
  const { fields } = messages.auth;
  const text = messages.auth.signIn;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <ErrorSummary items={summaryItems(state, FIELD_IDS)} />
      <TextField
        id={FIELD_IDS.email}
        name="email"
        label={fields.email}
        type="email"
        autoComplete="email"
        defaultValue={state.values.email}
        errors={state.fieldErrors.email}
      />
      <PasswordField
        id={FIELD_IDS.password}
        name="password"
        label={fields.password}
        autoComplete="current-password"
        errors={state.fieldErrors.password}
      />
      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? text.submitting : text.submit}
      </button>
    </form>
  );
}
