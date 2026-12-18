// Port for authentication. The infrastructure package implements it with Supabase.

export interface AuthUser {
  id: string;
  email: string;
  /** Name given at sign up. Null for users created without one. */
  displayName: string | null;
}

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'email_taken'
  | 'weak_password'
  | 'rate_limited'
  | 'unknown';

/** Every AuthRepository method rejects with this error. The apps map each code to a message. */
export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, options?: { cause?: unknown }) {
    super(`Auth error: ${code}`, options);
    this.name = 'AuthError';
    this.code = code;
  }
}

export function isAuthError(error: unknown): error is AuthError {
  return error instanceof AuthError;
}

export interface AuthRepository {
  signUp(input: SignUpInput): Promise<AuthUser>;
  signIn(input: SignInInput): Promise<AuthUser>;
  signOut(): Promise<void>;
  /** The signed-in user, or null when there is no valid session. */
  getCurrentUser(): Promise<AuthUser | null>;
}
