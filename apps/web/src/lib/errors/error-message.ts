import {
  readAlreadyApprovedDetail,
  readTooManyAttemptsDetail,
  readVersionConflictDetail,
  type RepositoryError,
} from '@hackathon/core';
import { messages } from '@/messages/pt-BR';

const text = messages.errors;

export interface ErrorMessageOptions {
  /** The family's timezone, for the times in the message. Defaults to America/Sao_Paulo. */
  timeZone?: string;
  /** Now, for the minutes still to wait. Defaults to the current time. */
  now?: Date;
}

const formatTime = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(
    new Date(iso),
  );

/**
 * The sentence to show for a repository error. Uses the detail when there is a valid one, and
 * falls back to the plain sentence of the code when it is missing or malformed.
 */
export function errorMessage(error: RepositoryError, options: ErrorMessageOptions = {}): string {
  if (error.kind === 'infrastructure') return text.infrastructure;
  const timeZone = options.timeZone ?? 'America/Sao_Paulo';

  switch (error.code) {
    case 'already_approved': {
      const detail = readAlreadyApprovedDetail(error.detail);
      if (!detail) break;
      const time = formatTime(detail.approvedAt, timeZone);
      return detail.approvedByName ? text.alreadyApprovedBy(detail.approvedByName, time) : text.alreadyApprovedAutomatically(time);
    }
    case 'version_conflict': {
      const detail = readVersionConflictDetail(error.detail);
      if (!detail?.updatedByName) break;
      return text.versionConflictBy(detail.updatedByName, formatTime(detail.updatedAt, timeZone));
    }
    case 'too_many_attempts': {
      const detail = readTooManyAttemptsDetail(error.detail);
      if (!detail) break;
      const now = options.now ?? new Date();
      const minutes = Math.max(1, Math.ceil((Date.parse(detail.retryAfter) - now.getTime()) / 60_000));
      return `${text.rule.too_many_attempts} ${text.retryIn(minutes)}`;
    }
    default:
      break;
  }
  return text.rule[error.code];
}
