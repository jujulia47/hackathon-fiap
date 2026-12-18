export const CORE_VERSION = '0.0.0';

export {
  AuthError,
  isAuthError,
  type AuthErrorCode,
  type AuthRepository,
  type AuthUser,
  type SignInInput,
  type SignUpInput,
} from './auth/auth-repository';
export {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  validatePassword,
  type PasswordContext,
  type PasswordProblem,
} from './auth/password-policy';
