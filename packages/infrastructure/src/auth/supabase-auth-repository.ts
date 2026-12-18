import {
  AuthError,
  type AuthErrorCode,
  type AuthRepository,
  type AuthUser,
  type SignInInput,
  type SignUpInput,
} from '@hackathon/core';
import {
  isAuthError as isSupabaseAuthError,
  type AuthError as SupabaseAuthError,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';

// Supabase Auth error codes: https://supabase.com/docs/guides/auth/debugging/error-codes
const ERROR_CODES: Record<string, AuthErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  user_already_exists: 'email_taken',
  email_exists: 'email_taken',
  weak_password: 'weak_password',
  over_request_rate_limit: 'rate_limited',
  over_email_send_rate_limit: 'rate_limited',
  over_sms_send_rate_limit: 'rate_limited',
};

const TOO_MANY_REQUESTS = 429;

// Supabase answers a password over 72 bytes (the bcrypt limit) with validation_failed.
const PASSWORD_TOO_LONG = /longer than 72/i;

function codeFor(error: SupabaseAuthError): AuthErrorCode {
  const mapped = error.code ? ERROR_CODES[error.code] : undefined;
  if (mapped) return mapped;
  if (error.code === 'validation_failed' && PASSWORD_TOO_LONG.test(error.message)) {
    return 'weak_password';
  }
  if (error.status === TOO_MANY_REQUESTS) return 'rate_limited';
  return 'unknown';
}

export function toAuthError(error: unknown): AuthError {
  if (isSupabaseAuthError(error)) return new AuthError(codeFor(error), { cause: error });
  return new AuthError('unknown', { cause: error });
}

function toAuthUser(user: User): AuthUser {
  if (!user.email) throw new AuthError('unknown', { cause: new Error('User without email') });
  const displayName: unknown = user.user_metadata?.display_name;
  return {
    id: user.id,
    email: user.email,
    displayName: typeof displayName === 'string' && displayName.trim() ? displayName : null,
  };
}

/** AuthRepository backed by Supabase Auth. Works with any Supabase client (browser, server or plain). */
export class SupabaseAuthRepository implements AuthRepository {
  constructor(private readonly client: SupabaseClient) {}

  async signUp({ email, password, displayName }: SignUpInput): Promise<AuthUser> {
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw toAuthError(error);
    if (!data.user) throw new AuthError('unknown');
    return toAuthUser(data.user);
  }

  async signIn({ email, password }: SignInInput): Promise<AuthUser> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw toAuthError(error);
    return toAuthUser(data.user);
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) throw toAuthError(error);
  }

  async getCurrentUser(): Promise<AuthUser | null> {
    // getUser validates the session with the server; getSession only reads local storage.
    const { data, error } = await this.client.auth.getUser();
    if (error) {
      if (error.name === 'AuthSessionMissingError') return null;
      throw toAuthError(error);
    }
    return data.user ? toAuthUser(data.user) : null;
  }
}
