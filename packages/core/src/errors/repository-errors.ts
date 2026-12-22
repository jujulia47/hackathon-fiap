// Errors every repository method can return. The apps turn them into messages; nothing throws.
import type { RuleErrorCode } from '../tasks/rule-errors';
import type { Result } from './result';

/** A rule of the domain said no: the same codes the database raises (RULE_ERROR_CODES). */
export interface RuleError {
  kind: 'rule';
  code: RuleErrorCode;
  /**
   * Extra data some codes carry, in camelCase. Read it with the reader of the code
   * (readAlreadyApprovedDetail, readVersionConflictDetail, readTooManyAttemptsDetail).
   */
  detail?: unknown;
}

/** Anything else: network, permission (42501), deadlock that persisted, an unknown error. */
export interface InfrastructureError {
  kind: 'infrastructure';
  cause: unknown;
}

export type RepositoryError = RuleError | InfrastructureError;

/** What every repository method resolves to. */
export type RepositoryResult<T> = Promise<Result<T, RepositoryError>>;

export function ruleError(code: RuleErrorCode, detail?: unknown): RuleError {
  return detail === undefined ? { kind: 'rule', code } : { kind: 'rule', code, detail };
}

export function infrastructureError(cause: unknown): InfrastructureError {
  return { kind: 'infrastructure', cause };
}

/** True for a RuleError, and for one with the given code when a code is passed. */
export function isRuleError(error: RepositoryError, code?: RuleErrorCode): error is RuleError {
  return error.kind === 'rule' && (code === undefined || error.code === code);
}
