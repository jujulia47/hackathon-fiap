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
