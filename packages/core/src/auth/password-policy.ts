// Password policy based on OWASP ASVS 5.0: length, no personal info, no common passwords.
// There are no composition rules (upper case, digits, symbols) on purpose.
import { COMMON_PASSWORDS } from './common-passwords';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Name and email parts shorter than this are ignored, so "Ana" does not block "banana2024". */
const MIN_PERSONAL_PART_LENGTH = 4;

export type PasswordProblem = 'too_short' | 'too_long' | 'contains_personal_info' | 'too_common';

export interface PasswordContext {
  email?: string;
  name?: string;
}

/** Lower case, accents removed and Unicode normalized, so "José" and "jose" match. */
function normalize(value: string): string {
  return value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

function personalParts({ email, name }: PasswordContext): string[] {
  const parts = new Set<string>();
  if (email) {
    const normalizedEmail = normalize(email);
    parts.add(normalizedEmail);
    const localPart = normalizedEmail.split('@')[0] ?? '';
    parts.add(localPart);
    for (const piece of localPart.split(/[^\p{L}\p{N}]+/u)) parts.add(piece);
  }
  if (name) {
    const normalizedName = normalize(name);
    parts.add(normalizedName);
    parts.add(normalizedName.replace(/\s+/g, ''));
    for (const piece of normalizedName.split(/[^\p{L}\p{N}]+/u)) parts.add(piece);
  }
  return [...parts].filter((part) => part.length >= MIN_PERSONAL_PART_LENGTH);
}

/**
 * Returns every problem found, in a fixed order. An empty list means the password is accepted.
 * Length counts Unicode characters, so an emoji counts as one.
 */
export function validatePassword(password: string, context: PasswordContext = {}): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  const length = [...password].length;
  const normalized = normalize(password);

  if (length < PASSWORD_MIN_LENGTH) problems.push('too_short');
  if (length > PASSWORD_MAX_LENGTH) problems.push('too_long');
  if (personalParts(context).some((part) => normalized.includes(part))) {
    problems.push('contains_personal_info');
  }
  if (COMMON_PASSWORDS.has(normalized)) problems.push('too_common');

  return problems;
}
