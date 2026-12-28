// The guardian's sign-in, the same on the web and on the phone (B4-8): only presence checks (the
// password policy applies when a password is created, not when it is used), and one answer for every
// credential problem, so the form never tells whether the email has an account.
import type { AuthErrorCode } from './auth-repository';

export type SignInFieldProblem = 'email_required' | 'password_required';

export interface SignInCheck {
  /** The email as it is sent: trimmed. The password is used as typed. */
  email: string;
  fieldErrors: { email?: ['email_required']; password?: ['password_required'] };
  /** No field problem: the sign-in can be sent. */
  valid: boolean;
}

export function checkSignIn({ email, password }: { email: string; password: string }): SignInCheck {
  const trimmed = email.trim();
  const fieldErrors: SignInCheck['fieldErrors'] = {};
  if (!trimmed) fieldErrors.email = ['email_required'];
  if (!password) fieldErrors.password = ['password_required'];
  return { email: trimmed, fieldErrors, valid: Object.keys(fieldErrors).length === 0 };
}

/** What the form says when the sign-in fails: too many attempts and the unknown stay; the rest is invalid_credentials. */
export function signInFailure(code: AuthErrorCode): 'invalid_credentials' | 'rate_limited' | 'unknown' {
  return code === 'rate_limited' || code === 'unknown' ? code : 'invalid_credentials';
}
