import { describe, expect, it } from 'vitest';
import { RULE_ERROR_CODES, isRuleErrorCode } from './rule-errors';

describe('rule error codes', () => {
  it('include the codes added for the guardian actions', () => {
    expect(RULE_ERROR_CODES).toEqual(
      expect.arrayContaining(['invalid_input', 'already_approved', 'version_conflict']),
    );
  });

  it('include the codes of the guardian invites', () => {
    expect(RULE_ERROR_CODES).toEqual(expect.arrayContaining(['invalid_code', 'too_many_attempts']));
  });

  it('recognizes only known codes', () => {
    expect(isRuleErrorCode('already_approved')).toBe(true);
    expect(isRuleErrorCode('version_conflict')).toBe(true);
    expect(isRuleErrorCode('unknown_code')).toBe(false);
    expect(isRuleErrorCode(42)).toBe(false);
  });
});
