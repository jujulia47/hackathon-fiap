// Error codes of the rules (tasks, family, invites). The database raises the same codes, with SQLSTATE RL001 and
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
  // A wrong, expired, canceled or used invite code: one answer for all, so the code never tells
  // whether it exists.
  'invalid_code',
  // Too many failed invite codes. Detail: { retry_after } (ISO date-time).
  'too_many_attempts',
  // Someone corrected the approval first (B4-3). Detail: { corrected_by, corrected_by_name,
  // corrected_at, note }.
  'already_corrected',
  // "Escolha 1 de 3" (B4-4): the chosen option already started, so the choice no longer changes.
  'choice_locked',
  // "Escolha 1 de 3": an option starts only once the child chose it.
  'choice_required',
  // Postponing (B4-5): the new time is not today in the family's day, or already passed. Detail:
  // { day, time_zone }.
  'postpone_time_invalid',
] as const;

export type RuleErrorCode = (typeof RULE_ERROR_CODES)[number];

export function isRuleErrorCode(value: unknown): value is RuleErrorCode {
  return typeof value === 'string' && (RULE_ERROR_CODES as readonly string[]).includes(value);
}
