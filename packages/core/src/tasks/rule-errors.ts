// Error codes of the task rules. The database raises the same codes, with SQLSTATE RL001 and
// the code as the message; a database test compares rule_error_codes() with this list.

export const RULE_ERROR_CODES = [
  'not_found',
  'invalid_transition',
  'not_allowed_for_actor',
  'postpone_limit_reached',
  'correction_window_closed',
  'too_early_for_auto_approval',
  'invalid_input',
  'already_approved',
  'version_conflict',
] as const;

export type RuleErrorCode = (typeof RULE_ERROR_CODES)[number];

export function isRuleErrorCode(value: unknown): value is RuleErrorCode {
  return typeof value === 'string' && (RULE_ERROR_CODES as readonly string[]).includes(value);
}
