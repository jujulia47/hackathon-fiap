import type { RepositoryError } from '@hackathon/core';

/**
 * The store keeps only serializable values. A RuleError already is (its detail came from JSON);
 * the cause of an InfrastructureError can be an Error object, so it keeps only its name, message
 * and code.
 */
export function toSerializableError(error: RepositoryError): RepositoryError {
  if (error.kind === 'rule') return error;
  const { cause } = error;
  if (typeof cause !== 'object' || cause === null) return { kind: 'infrastructure', cause: String(cause) };
  const { name, message, code } = cause as { name?: unknown; message?: unknown; code?: unknown };
  return {
    kind: 'infrastructure',
    cause: {
      name: typeof name === 'string' ? name : undefined,
      message: typeof message === 'string' ? message : undefined,
      code: typeof code === 'string' ? code : undefined,
    },
  };
}

/** What an unwrapped mutation rejects with: the repository error, or an unexpected throw. */
export function asRepositoryError(error: unknown): RepositoryError {
  if (typeof error === 'object' && error !== null && 'kind' in error) {
    const kind = (error as { kind: unknown }).kind;
    if (kind === 'rule' || kind === 'infrastructure') return error as RepositoryError;
  }
  return { kind: 'infrastructure', cause: error instanceof Error ? error.message : String(error) };
}
