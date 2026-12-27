// Typed details of the rule errors that carry one. Each reader checks the shape and returns
// undefined for a missing or malformed detail: it never throws, so a screen can always fall back to
// the plain message of the code.

/** already_approved: someone approved the occurrence first. */
export interface AlreadyApprovedDetail {
  /** Null when the system approved it (automatic approval). */
  approvedBy: string | null;
  approvedByName: string | null;
  /** ISO date-time. */
  approvedAt: string;
}

/** version_conflict: the task changed since it was read. */
export interface VersionConflictDetail {
  currentVersion: number;
  /** Null when the change came from the system. */
  updatedBy: string | null;
  updatedByName: string | null;
  /** ISO date-time. */
  updatedAt: string;
}

/** too_many_attempts: too many wrong invite codes. */
export interface TooManyAttemptsDetail {
  /** ISO date-time from which a new attempt is allowed. */
  retryAfter: string;
}

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isDateTime = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value));

const isOptionalText = (value: unknown): value is string | null => value === null || typeof value === 'string';

export function readAlreadyApprovedDetail(detail: unknown): AlreadyApprovedDetail | undefined {
  if (!isObject(detail)) return undefined;
  const { approvedBy = null, approvedByName = null, approvedAt } = detail;
  if (!isOptionalText(approvedBy) || !isOptionalText(approvedByName) || !isDateTime(approvedAt)) return undefined;
  return { approvedBy, approvedByName, approvedAt };
}

export function readVersionConflictDetail(detail: unknown): VersionConflictDetail | undefined {
  if (!isObject(detail)) return undefined;
  const { currentVersion, updatedBy = null, updatedByName = null, updatedAt } = detail;
  if (
    typeof currentVersion !== 'number' ||
    !Number.isInteger(currentVersion) ||
    !isOptionalText(updatedBy) ||
    !isOptionalText(updatedByName) ||
    !isDateTime(updatedAt)
  ) {
    return undefined;
  }
  return { currentVersion, updatedBy, updatedByName, updatedAt };
}

export function readTooManyAttemptsDetail(detail: unknown): TooManyAttemptsDetail | undefined {
  if (!isObject(detail) || !isDateTime(detail.retryAfter)) return undefined;
  return { retryAfter: detail.retryAfter };
}

/** already_corrected: another guardian corrected the approval first (B4-3). */
export interface AlreadyCorrectedDetail {
  correctedBy: string | null;
  correctedByName: string | null;
  /** ISO date-time. */
  correctedAt: string;
  /** The note the first correction sent to the child. */
  note: string | null;
}

export function readAlreadyCorrectedDetail(detail: unknown): AlreadyCorrectedDetail | undefined {
  if (!isObject(detail)) return undefined;
  const { correctedBy = null, correctedByName = null, correctedAt, note = null } = detail;
  if (!isOptionalText(correctedBy) || !isOptionalText(correctedByName) || !isDateTime(correctedAt) || !isOptionalText(note)) {
    return undefined;
  }
  return { correctedBy, correctedByName, correctedAt, note };
}
