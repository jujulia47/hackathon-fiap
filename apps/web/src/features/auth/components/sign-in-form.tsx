'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';
import { messages } from '@/messages/pt-BR';
import { signInAction } from '../actions';
import { initialSignInState, type SignInField } from '../form-state';
import { ErrorSummary } from './error-summary';
import { fieldErrorMessages } from './field-error-messages';
import { summaryItems } from './summary-items';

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
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        defaultValue={state.values.email}
        error={fieldErrorMessages(state.fieldErrors.email)}
      />
      <PasswordField
        id={FIELD_IDS.password}
        name="password"
        label={fields.password}
        autoComplete="current-password"
        error={fieldErrorMessages(state.fieldErrors.password)}
      />
      <Button type="submit" loading={isPending} loadingLabel={text.submitting}>
        {text.submit}
      </Button>
    </form>
  );
}
