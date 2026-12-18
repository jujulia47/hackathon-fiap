import { describe, expect, it } from 'vitest';
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, validatePassword } from './password-policy';

const context = { email: 'mariana.souza@example.com', name: 'Mariana Souza' };

describe('validatePassword', () => {
  it('accepts a long passphrase without composition rules', () => {
    expect(validatePassword('cavalo bateria grampo correto', context)).toEqual([]);
    expect(validatePassword('todasminusculas', context)).toEqual([]);
  });

  it('rejects passwords shorter than the minimum', () => {
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH - 1))).toContain('too_short');
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH))).not.toContain('too_short');
  });

  it('rejects passwords longer than 72 bytes', () => {
    expect(validatePassword('a'.repeat(PASSWORD_MAX_BYTES))).not.toContain('too_long');
    expect(validatePassword('a'.repeat(PASSWORD_MAX_BYTES + 1))).toContain('too_long');
  });

  it('counts an accented letter as 2 bytes', () => {
    expect(validatePassword('é'.repeat(36))).not.toContain('too_long');
    expect(validatePassword('é'.repeat(37))).toContain('too_long');
  });

  it('counts an emoji as 4 bytes', () => {
    expect(validatePassword('🐱'.repeat(18))).not.toContain('too_long');
    expect(validatePassword('🐱'.repeat(19))).toContain('too_long');
  });

  it('counts Unicode characters, not code units', () => {
    expect(validatePassword('🐱🐶🐭🐹🐰🦊🐻🐼')).not.toContain('too_short');
  });

  it('rejects the email, its local part and the name', () => {
    expect(validatePassword('mariana.souza@example.com', context)).toContain('contains_personal_info');
    expect(validatePassword('xx-mariana-2024', context)).toContain('contains_personal_info');
    expect(validatePassword('souza12345', context)).toContain('contains_personal_info');
    expect(validatePassword('MarianaSouza!', context)).toContain('contains_personal_info');
  });

  it('ignores case and accents when comparing personal info', () => {
    expect(validatePassword('JOSEsilva99', { name: 'José Silva' })).toContain('contains_personal_info');
  });

  it('ignores short name parts', () => {
    expect(validatePassword('banana-com-mel', { name: 'Ana Li' })).toEqual([]);
  });

  it('rejects common passwords in any case', () => {
    expect(validatePassword('password123')).toEqual(['too_common']);
    expect(validatePassword('Senha123')).toEqual(['too_common']);
    expect(validatePassword('FLAMENGO')).toEqual(['too_common']);
  });

  it('returns every problem found', () => {
    expect(validatePassword('senha', { name: 'Senha' })).toEqual([
      'too_short',
      'contains_personal_info',
      'too_common',
    ]);
  });
});
