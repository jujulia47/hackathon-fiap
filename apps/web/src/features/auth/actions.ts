'use server';

import { redirect } from 'next/navigation';
import { checkSignIn, isAuthError, signInFailure, validatePassword, type AuthErrorCode } from '@hackathon/core';
import { createServerAuthRepository, createServerRepositories } from '@/lib/auth/server';
import { DASHBOARD_PATH, ONBOARDING_PATH } from '@/lib/paths';
import type { FieldErrorCode, SignInState, SignUpField, SignUpState } from './form-state';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const readText = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
};

const toErrorCode = (error: unknown): AuthErrorCode => (isAuthError(error) ? error.code : 'unknown');

export async function signUpAction(_previous: SignUpState, formData: FormData): Promise<SignUpState> {
  const name = readText(formData, 'name').trim();
  const email = readText(formData, 'email').trim();
  // Passwords are used as typed: no trimming.
  const password = readText(formData, 'password');
  const passwordConfirmation = readText(formData, 'passwordConfirmation');
  const values = { name, email };

  const fieldErrors: Partial<Record<SignUpField, FieldErrorCode[]>> = {};
  if (!name) fieldErrors.name = ['name_required'];
  if (!email) fieldErrors.email = ['email_required'];
  else if (!EMAIL_PATTERN.test(email)) fieldErrors.email = ['email_invalid'];
  // Same policy the form shows: the server never trusts the browser.
  const passwordProblems = validatePassword(password, { email, name });
  if (passwordProblems.length > 0) fieldErrors.password = passwordProblems;
  if (password !== passwordConfirmation) fieldErrors.passwordConfirmation = ['password_mismatch'];

  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, formError: null, values };

  try {
    const repository = await createServerAuthRepository();
    await repository.signUp({ email, password, displayName: name });
  } catch (error) {
    return { fieldErrors: {}, formError: toErrorCode(error), values };
  }
  // A new account never has a family: straight to the onboarding. Going through /dashboard (which
  // redirects to it) left the onboarding's page in the client router under the /dashboard address,
  // and the push to /dashboard after accepting an invite could show it again (B3-6, item 0).
  redirect(ONBOARDING_PATH);
}

/** Where a signed-in user starts: the dashboard, or the onboarding while there is no family. */
async function homeOfSignedInUser(): Promise<string> {
  const { family } = await createServerRepositories();
  const context = await family.getMyContext();
  // On an error, the dashboard: its own guard decides there.
  return context.ok && context.value === null ? ONBOARDING_PATH : DASHBOARD_PATH;
}

export async function signInAction(_previous: SignInState, formData: FormData): Promise<SignInState> {
  // Only presence checks, the same as the phone's login (checkSignIn in the core).
  const check = checkSignIn({ email: readText(formData, 'email'), password: readText(formData, 'password') });
  const values = { email: check.email };
  if (!check.valid) return { fieldErrors: check.fieldErrors, formError: null, values };

  try {
    const repository = await createServerAuthRepository();
    await repository.signIn({ email: check.email, password: readText(formData, 'password') });
  } catch (error) {
    // One message for every credential problem, so the form never tells whether the email exists.
    return { fieldErrors: {}, formError: signInFailure(toErrorCode(error)), values };
  }
  // Straight to the right place, never a redirect chain through /dashboard (see signUpAction).
  redirect(await homeOfSignedInUser());
}

export async function signOutAction(): Promise<void> {
  try {
    const repository = await createServerAuthRepository();
    await repository.signOut();
  } catch {
    // The local session is cleared even when the server call fails; go to the login page anyway.
  }
  redirect('/login');
}
