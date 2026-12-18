// Form state shared by the auth Server Actions and forms. Kept out of actions.ts, which may only
// export async functions ('use server').
import type { AuthErrorCode, PasswordProblem } from '@hackathon/core';

export type FieldErrorCode =
  | PasswordProblem
  | 'name_required'
  | 'email_required'
  | 'email_invalid'
  | 'password_required'
  | 'password_mismatch';

export type AuthMessageCode = FieldErrorCode | AuthErrorCode;

export interface AuthFormState<Field extends string> {
  fieldErrors: Partial<Record<Field, FieldErrorCode[]>>;
  /** Error that belongs to the whole form, such as invalid_credentials. */
  formError: AuthErrorCode | null;
  /** Values sent back to refill the form. Passwords are never sent back. */
  values: Partial<Record<Field, string>>;
}

export type SignUpField = 'name' | 'email' | 'password' | 'passwordConfirmation';
export type SignInField = 'email' | 'password';

export type SignUpState = AuthFormState<SignUpField>;
export type SignInState = AuthFormState<SignInField>;

export const initialSignUpState: SignUpState = { fieldErrors: {}, formError: null, values: {} };
export const initialSignInState: SignInState = { fieldErrors: {}, formError: null, values: {} };
