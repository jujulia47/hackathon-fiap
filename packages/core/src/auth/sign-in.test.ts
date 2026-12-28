import { describe, expect, it } from 'vitest';
import { checkSignIn, signInFailure } from './sign-in';

describe('checkSignIn', () => {
  it('only presence: the email trimmed, the password as typed', () => {
    expect(checkSignIn({ email: '  ana@example.com ', password: ' senha ' })).toEqual({
      email: 'ana@example.com',
      fieldErrors: {},
      valid: true,
    });
  });

  it('says each missing field', () => {
    expect(checkSignIn({ email: '   ', password: '' })).toEqual({
      email: '',
      fieldErrors: { email: ['email_required'], password: ['password_required'] },
      valid: false,
    });
    expect(checkSignIn({ email: 'não é e-mail', password: 'x' }).valid).toBe(true);
  });
});

describe('signInFailure', () => {
  it('never tells whether the email exists', () => {
    expect(signInFailure('invalid_credentials')).toBe('invalid_credentials');
    expect(signInFailure('email_taken')).toBe('invalid_credentials');
    expect(signInFailure('weak_password')).toBe('invalid_credentials');
    expect(signInFailure('rate_limited')).toBe('rate_limited');
    expect(signInFailure('unknown')).toBe('unknown');
  });
});
