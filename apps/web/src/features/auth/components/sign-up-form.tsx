'use client';

import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { TextField } from '@/components/ui/text-field';
import { messages } from '@/messages/pt-BR';
import { signUpAction } from '../actions';
import { initialSignUpState, type SignUpField } from '../form-state';
import { ErrorSummary } from './error-summary';
import { fieldErrorMessages } from './field-error-messages';
import { summaryItems } from './summary-items';

const FIELD_IDS: Record<SignUpField, string> = {
  name: 'signup-name',
  email: 'signup-email',
  password: 'signup-password',
  passwordConfirmation: 'signup-password-confirmation',
};

export function SignUpForm() {
  const [state, formAction, isPending] = useActionState(signUpAction, initialSignUpState);
  const { fields } = messages.auth;
  const text = messages.auth.signUp;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <ErrorSummary items={summaryItems(state, FIELD_IDS)} />
      <TextField
        id={FIELD_IDS.name}
        name="name"
        label={fields.name}
        type="text"
        autoComplete="name"
        autoCapitalize="words"
        spellCheck={false}
        defaultValue={state.values.name}
        error={fieldErrorMessages(state.fieldErrors.name)}
      />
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
        autoComplete="new-password"
        hint={messages.auth.passwordHint}
        error={fieldErrorMessages(state.fieldErrors.password)}
      />
      <PasswordField
        id={FIELD_IDS.passwordConfirmation}
        name="passwordConfirmation"
        label={fields.passwordConfirmation}
        autoComplete="new-password"
        error={fieldErrorMessages(state.fieldErrors.passwordConfirmation)}
      />
      <Button type="submit" loading={isPending} loadingLabel={text.submitting}>
        {text.submit}
      </Button>
    </form>
  );
}
