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
export { checkSignIn, signInFailure, type SignInCheck, type SignInFieldProblem } from './auth/sign-in';
export {
  childModeContext,
  childModeExits,
  childrenToActAs,
  type BiometricsState,
  type ChildModeExit,
} from './acting/child-mode';
export {
  PARENTS_AREA_LIMITS,
  parentsAreaAccess,
  parentsAreaTimeout,
  type ParentsAreaAccess,
  type ParentsAreaClock,
  type ParentsAreaTimeout,
} from './acting/parents-area';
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
export {
  LATEST_POSTPONE_TIME,
  MEAL_TIMES,
  POSTPONABLE_STATUSES,
  POSTPONE_STEP_MINUTES,
  checkPostponeTime,
  childPostponeState,
  customPostponeBounds,
  instantAt,
  localDateTimeIn,
  postponeSuggestions,
  type ChildPostponeState,
  type LocalTime,
  type PostponeOccurrenceInput,
  type PostponeRepository,
  type PostponeSuggestion,
  type PostponeSuggestionKind,
  type PostponeTimeProblem,
} from './tasks/postpone-times';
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
export { AVATAR_COLORS, firstFreeAvatarColor, isAvatarColor, type AvatarColor } from './profiles/avatar-colors';
export { initials } from './profiles/initials';
export {
  DEVICE_PLATFORMS,
  DEVICE_REVOKED_REASONS,
  type CreatedPairingCode,
  type DevicePlatform,
  type DeviceRepository,
  type DeviceRevokedReason,
  type PairDeviceInput,
  type PairedDevice,
  type PairingStatus,
} from './devices/device-repository';
export {
  APP_LINK_SCHEME,
  PAIRING_CODE_LENGTH,
  formatPairingCode,
  isPairingCodeFormat,
  normalizePairingCode,
  pairingCodeFromLink,
  pairingLink,
} from './devices/pairing-code';
export { fail, ok, type Result } from './errors/result';
export {
  infrastructureError,
  isRuleError,
  ruleError,
  type InfrastructureError,
  type RepositoryError,
  type RepositoryResult,
  type RuleError,
} from './errors/repository-errors';
export {
  readAlreadyApprovedDetail,
  readAlreadyCorrectedDetail,
  readTooManyAttemptsDetail,
  readVersionConflictDetail,
  type AlreadyApprovedDetail,
  type AlreadyCorrectedDetail,
  type TooManyAttemptsDetail,
  type VersionConflictDetail,
} from './errors/error-details';
export type {
  AddChildInput,
  ChildMember,
  ContextProfile,
  CreateFamilyInput,
  Family,
  FamilyMember,
  FamilyRepository,
  GuardianMember,
  MyContext,
  ProfileKind,
  UpdateChildInput,
  UpdateFamilyInput,
  UpdateMyProfileInput,
} from './family/family-repository';
export type { AcceptInviteInput, CreatedInvite, Invite, InviteRepository } from './invites/invite-repository';
export { inviteStatus, type InviteStatus } from './invites/invite-status';
export {
  formatInviteCode,
  INVITE_CODE_LENGTH,
  INVITE_PATH,
  inviteLink,
  normalizeInviteCode,
  readInviteCodeFromFragment,
} from './invites/invite-code';
export {
  TASK_CATEGORIES,
  type ConfirmationReleasedBy,
  type SaveTaskInput,
  type SetTaskStatusInput,
  type Skill,
  type SkillFilter,
  type Task,
  type TaskCategory,
  type TaskDetail,
  type TaskFilter,
  type TaskListItem,
  type TaskRepository,
  type TaskSkill,
} from './tasks/task-repository';
export type {
  ChildDayChannelStatus,
  ChildDayRepository,
  ChildDaySubscription,
  HelpRequest,
  MarkStepInput,
  Occurrence,
  OccurrenceActionsRepository,
  OccurrenceDetail,
  OccurrenceListItem,
  OccurrenceLiveRepository,
  OccurrenceRange,
  OccurrenceRepository,
  OccurrenceStep,
  RequestHelpInput,
} from './tasks/occurrence-repository';
export type {
  BatchApprovalItem,
  ConfirmationItem,
  ConfirmationOutcome,
  ConfirmationRepository,
  RequestRevisionInput,
} from './tasks/confirmation-repository';
export {
  approveConfirmation,
  approveConfirmations,
  confirmationExit,
  groupConfirmationsByChild,
  leftTheQueue,
  requestConfirmationRevision,
  summarizeBatchApproval,
  type BatchApprovalSummary,
  type ConfirmationExit,
  type ConfirmationGroup,
} from './tasks/confirmations';
export {
  correctApproval,
  correctionMinutesLeft,
  correctionSplit,
  correctionWindowEndsAt,
  type CorrectionOutcome,
  type CorrectionPreview,
  type CorrectionRepository,
  type CorrectionResult,
  type CorrectionSplit,
  type CorrectOccurrenceInput,
} from './tasks/correction';
export type { AlertRepository, OpenHelpRequest, SystemNoticeEntry } from './alerts/alert-repository';
export {
  SYSTEM_NOTICE_KINDS,
  elapsedSince,
  systemNoticeKind,
  toSystemNotices,
  unreadAlertCount,
  type Elapsed,
  type ElapsedUnit,
  type SystemNotice,
  type SystemNoticeKind,
} from './alerts/alerts';
export {
  FAMILY_LIVE_SOURCES,
  type FamilyChannelStatus,
  type FamilyLiveRepository,
  type FamilyLiveSource,
} from './family/family-live-repository';
export {
  COMPLETION_MESSAGES,
  completionMessage,
  nextStepIndex,
  pendingStepCount,
  remainingMinutesToAnnounce,
  remainingSeconds,
  type CompletionMessage,
  type CompletionMessageKey,
} from './tasks/guided-task';
export {
  dayProgress,
  GREETINGS,
  greetingFor,
  groupByPeriod,
  isPastTime,
  pickNowOccurrence,
  type DayOccurrence,
  type DayProgress,
  type Greeting,
  type PeriodGroup,
} from './tasks/my-day';
export {
  plannedOccurrences,
  summaryGroupOf,
  weekDates,
  weekDays,
  weekStartOf,
  weekSummary,
  WEEK_SUMMARY_GROUPS,
  type PlannableTask,
  type PlannedOccurrence,
  type RecordedOccurrence,
  type WeekDay,
  type WeekEntry,
  type WeekInput,
  type WeekSummary,
  type WeekSummaryGroup,
} from './tasks/week';
export {
  DEFAULT_SKILLS,
  DEFAULT_SKILL_KEY_BY_CATEGORY,
  taskDraftToInput,
  trimTaskText,
  validateTaskDraft,
  type TaskDraft,
  type TaskDraftContext,
  type TaskDraftError,
  type TaskDraftField,
  type TaskDraftProblem,
  type TaskRepeat,
} from './tasks/task-draft';
export { checkDisplayName, checkFamilyName, checkName, firstName, trimName, type NameProblem } from './profiles/names';
export {
  CHILD_MODE_MAX_AGE,
  ageInYears,
  checkBirthMonth,
  suggestModeForAge,
  type BirthMonthProblem,
} from './profiles/child-age';
export {
  DAY_PERIODS,
  FONT_SCALE_LEVELS,
  THEMES,
  THEME_PREFERENCES,
  dayPeriod,
  defaultPreferences,
  resolvePreferences,
  type DayPeriod,
  type FontFamilyChoice,
  type FontScaleLevel,
  type PreferenceContext,
  type PreferenceProfile,
  type ResolvedPreferences,
  type SavedPreferences,
  type Theme,
  type ThemePreference,
} from './preferences/preferences';
export {
  CHOICE_GROUP_KINDS,
  arrangeChildDay,
  checkChoiceGroupDraft,
  countableOccurrences,
  moveInOrder,
  orderedOptions,
  type ChildDayEntry,
  type ChoiceDay,
  type ChoiceDayRepository,
  type ChoiceDayState,
  type ChoiceEntry,
  type ChoiceGroup,
  type ChoiceGroupDraft,
  type ChoiceGroupFilter,
  type ChoiceGroupKind,
  type ChoiceGroupOption,
  type ChoiceGroupProblem,
  type ChoiceGroupProblems,
  type ChoiceGroupRepository,
  type ChoiceOptionInput,
  type ChooseOptionInput,
  type NewChoiceTask,
  type OccurrenceEntry,
  type SaveChoiceGroupInput,
  type SetOrderInput,
} from './tasks/choice-groups';
export {
  FOCUS_CATCH_UP_SECONDS,
  MAX_SCHEDULED_REMINDERS,
  REMINDER_ID_PREFIX,
  diffReminders,
  planReminders,
  reminderSignature,
  type FocusWindow,
  type OwnReminder,
  type PlannedReminder,
  type ReminderDiff,
  type ReminderKind,
  type ReminderPlanInput,
  type ScheduledReminder,
} from './reminders/reminders';
export {
  CRYSTAL_ENTRY_KINDS,
  CRYSTAL_STATEMENT_PAGE_SIZE,
  crystalLineAmount,
  crystalLineDate,
  groupCrystalStatement,
  nextCrystalCursor,
  signedCrystals,
  type CrystalAuthor,
  type CrystalCursor,
  type CrystalEntry,
  type CrystalEntryKind,
  type CrystalLine,
  type CrystalRepository,
  type CrystalStatementPage,
  type CrystalStatementQuery,
  type CrystalSummary,
} from './crystals/crystal-statement';
