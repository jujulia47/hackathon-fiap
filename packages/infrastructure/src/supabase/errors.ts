// The single translator from Supabase errors to the core's RepositoryError, and the runner every
// repository method goes through. Nothing here throws: a thrown error (network) becomes an
// InfrastructureError too. The sign-in errors keep their own translator (toAuthError).
import {
  fail,
  infrastructureError,
  isRuleErrorCode,
  ok,
  ruleError,
  type RepositoryError,
  type RepositoryResult,
} from '@hackathon/core';
import { camelizeKeys } from './case';

/** SQLSTATE of the rule errors raised by the database functions (raise_rule_error). */
export const RULE_ERROR_SQLSTATE = 'RL001';
/** SQLSTATE of a deadlock: Postgres rolled the transaction back, so running it again is safe. */
export const DEADLOCK_SQLSTATE = '40P01';

interface PostgrestErrorLike {
  code?: unknown;
  message?: unknown;
  details?: unknown;
}

const isErrorLike = (error: unknown): error is PostgrestErrorLike => typeof error === 'object' && error !== null;

/** details is JSON text; anything that does not parse is dropped, never thrown. */
function parseDetail(details: unknown): unknown {
  if (typeof details !== 'string' || details.trim() === '') return undefined;
  try {
    return camelizeKeys(JSON.parse(details));
  } catch {
    return undefined;
  }
}

/**
 * RL001 becomes a RuleError: the message is the code, details the detail (JSON, keys in
 * camelCase). That includes invalid_code, which the database returns as an HTTP 400 with the same
 * body instead of raising it. Anything else (42501, network, an unknown RL001 message) is an
 * InfrastructureError that keeps the original error as its cause.
 */
export function toRepositoryError(error: unknown): RepositoryError {
  if (isErrorLike(error) && error.code === RULE_ERROR_SQLSTATE && isRuleErrorCode(error.message)) {
    return ruleError(error.message, parseDetail(error.details));
  }
  return infrastructureError(error);
}

const isDeadlock = (error: unknown) => isErrorLike(error) && error.code === DEADLOCK_SQLSTATE;

/** The shape of a supabase-js response: data on success, an error (and null data) on failure. */
type QueryResponse<Data> = { data: Data; error: null } | { data: null; error: unknown };

/**
 * Runs a query and maps its data. A deadlock is tried once more; a second deadlock, like any other
 * error, is translated. A thrown error (the network) is an InfrastructureError.
 */
export async function runQuery<Data, Value>(
  query: () => PromiseLike<QueryResponse<Data>>,
  map: (data: Data) => Value,
): RepositoryResult<Value> {
  try {
    let response = await query();
    if (response.error && isDeadlock(response.error)) response = await query();
    if (response.error) return fail(toRepositoryError(response.error));
    // No error: the success branch, whose data is Data (possibly null, when Data allows it).
    return ok(map(response.data as Data));
  } catch (error) {
    return fail(toRepositoryError(error));
  }
}

/** Turns a missing row (null) into not_found. */
export async function requireFound<Value>(result: RepositoryResult<Value | null>): RepositoryResult<Value> {
  const resolved = await result;
  if (!resolved.ok) return resolved;
  return resolved.value === null ? fail(ruleError('not_found')) : ok(resolved.value);
}
