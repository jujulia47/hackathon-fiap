'use client';

import { useActionState } from 'react';
import { primaryButtonClass } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { signUpAction } from '../actions';
import { initialSignUpState, type SignUpField } from '../form-state';
import { ErrorSummary } from './error-summary';
import { PasswordField } from './password-field';
import { summaryItems } from './summary-items';
import { TextField } from './text-field';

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
        defaultValue={state.values.name}
        errors={state.fieldErrors.name}
      />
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
        autoComplete="new-password"
        hint={messages.auth.passwordHint}
        errors={state.fieldErrors.password}
      />
      <PasswordField
        id={FIELD_IDS.passwordConfirmation}
        name="passwordConfirmation"
        label={fields.passwordConfirmation}
        autoComplete="new-password"
        errors={state.fieldErrors.passwordConfirmation}
      />
      <button type="submit" disabled={isPending} className={primaryButtonClass}>
        {isPending ? text.submitting : text.submit}
      </button>
    </form>
  );
}
