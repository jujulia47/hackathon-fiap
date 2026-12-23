import { readTooManyAttemptsDetail, type RepositoryError } from '@hackathon/core';

import { messages } from '@/messages/pt-BR';

const text = messages.errors;

/**
 * The sentence to show for a repository error: one per rule code (messages.errors.rule has them all,
 * the type checks it), with the minutes still to wait for too_many_attempts when the detail has them.
 */
export function errorMessage(error: RepositoryError, now: Date = new Date()): string {
  if (error.kind === 'infrastructure') return text.infrastructure;
  if (error.code === 'too_many_attempts') {
    const detail = readTooManyAttemptsDetail(error.detail);
    if (detail) {
      const minutes = Math.max(1, Math.ceil((Date.parse(detail.retryAfter) - now.getTime()) / 60_000));
      return `${text.rule.too_many_attempts} ${text.retryIn(minutes)}`;
    }
  }
  return text.rule[error.code];
}
