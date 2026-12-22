export const CORE_VERSION = '0.0.0';

export {
  AuthError,
  isAuthError,
  type AuthErrorCode,
  type AuthRepository,
  type AuthUser,
  type SignInInput,
  type SignUpInput,
} from './auth/auth-repository';
export {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  validatePassword,
  type PasswordContext,
  type PasswordProblem,
} from './auth/password-policy';
export { DEFAULT_RULES_CONFIG, type RulesConfig } from './rules-config';
export {
  addDays,
  compareLocalDates,
  dayOfWeek,
  isLocalDate,
  type LocalDate,
} from './tasks/local-date';
export {
  FINAL_STATUSES,
  OCCURRENCE_ACTIONS,
  OCCURRENCE_STATUSES,
  applyTransition,
  canTransition,
  isFinalStatus,
  isPausedReturnDue,
  lastOpenDate,
  type Actor,
  type CanceledReason,
  type ChildMode,
  type OccurrenceAction,
  type OccurrenceState,
  type OccurrenceStatus,
  type TransitionError,
  type TransitionErrorCode,
  type TransitionInput,
  type TransitionResult,
} from './tasks/occurrence-status';
export {
  checkPostpone,
  countsTowardPostponeLimit,
  postponeLimitPerDay,
  type PostponeDecision,
  type PostponeInput,
} from './tasks/postpone-policy';
export { MARKS, markFor, type Mark, type MarkSignals } from './tasks/mark';
export { RULE_ERROR_CODES, isRuleErrorCode, type RuleErrorCode } from './tasks/rule-errors';
export { normalizeRevisionNote, type RevisionNoteResult } from './tasks/revision-note';
export {
  INITIAL_SKILL_LEVEL,
  SKILL_LEVELS,
  nextSkillLevel,
  type SkillHistoryEntry,
  type SkillLevel,
  type SkillResult,
} from './skills/skill-level';
export { occurrenceDatesBetween, type TaskSchedule, type TaskStatus } from './tasks/recurrence';
export { AVATAR_COLORS, isAvatarColor, type AvatarColor } from './profiles/avatar-colors';
