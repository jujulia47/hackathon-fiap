import { describe, expect, it } from '@jest/globals';
import { RULE_ERROR_CODES, infrastructureError, ruleError } from '@hackathon/core';

import { errorMessage } from '@/lib/errors/error-message';
import { messages } from '@/messages/pt-BR';

describe('errorMessage (mobile)', () => {
  it('has a sentence for every rule code', () => {
    const sentences = Object.fromEntries(RULE_ERROR_CODES.map((code) => [code, errorMessage(ruleError(code))]));
    expect(sentences).toEqual(messages.errors.rule);
    for (const sentence of Object.values(sentences)) expect(sentence.length).toBeGreaterThan(0);
  });

  it('too_many_attempts says how many minutes to wait', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    const error = ruleError('too_many_attempts', { retryAfter: '2026-12-23T12:14:10Z' });
    expect(errorMessage(error, now)).toBe(`${messages.errors.rule.too_many_attempts} ${messages.errors.retryIn(15)}`);
    expect(errorMessage(ruleError('too_many_attempts', { retryAfter: '2026-12-23T12:00:20Z' }), now)).toContain(
      messages.errors.retryIn(1),
    );
  });

  it('an infrastructure error has its own sentence', () => {
    expect(errorMessage(infrastructureError('offline'))).toBe(messages.errors.infrastructure);
  });
});
