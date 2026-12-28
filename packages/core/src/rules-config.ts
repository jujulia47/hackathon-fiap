// Numbers behind the task and skill rules. The database must use the same values: change them
// here and in the matching migration together.

export interface RulesConfig {
  /** Postpones a child may make per day, by mode. Postpones made by a guardian do not count. */
  postponeLimitPerDay: { child: number; teen: number };
  /** The system approves an occurrence that has waited for confirmation this long. */
  autoApprovalAfterHours: number;
  /** A guardian may send a done occurrence back to review until this long after it was done. */
  correctionWindowHours: number;
  /** From this many reminders on, the occurrence gets the "reminded" mark. */
  remindersForRemindedMark: number;
  /** Weight of an occurrence in the skill level, by how the task relates to the skill. */
  skillWeight: { primary: number; secondary: number };
  /** The skill level only changes once the latest occurrences add up to this weight. */
  skillWindowWeight: number;
  /** Share of the window weight at the next level or above needed to move up. */
  skillLevelUpShare: number;
  /** Share of the window weight that is not_done needed to move down. */
  skillLevelDownShare: number;
  /** Maximum length, in characters, of a revision or correction note. */
  revisionNoteMaxLength: number;
  /**
   * A paused occurrence goes back to todo after this many minutes without a decision.
   * The phone reminds the child halfway.
   */
  pausedReturnMinutes: number;
  /** A guardian invite code works for this long after it is created. */
  inviteValidHours: number;
  /** Invites a family may have active at once (not accepted, canceled or expired). */
  inviteMaxActive: number;
  /** Failed invite codes a user may try within the window before having to wait. */
  inviteMaxFailedAttempts: number;
  /** Window, in minutes, that counts the failed invite codes. */
  inviteAttemptWindowMinutes: number;
  /** Longest name of a person (guardian or child), after trimming. */
  displayNameMaxLength: number;
  /** Longest family name, after trimming. */
  familyNameMaxLength: number;
  /** Youngest and oldest age (whole years, counted by month) of a child in the app. */
  childMinAge: number;
  childMaxAge: number;
  /** Longest task title, after trimming. */
  taskTitleMaxLength: number;
  /** Most steps a task may have. */
  taskStepsMax: number;
  /** Longest step text, after trimming. */
  taskStepMaxLength: number;
  /** Most crystals a task may give (the least is 0). */
  crystalsMax: number;
  /** Most skills a task may train (the least is 1, the primary one). */
  taskSkillsMax: number;
  /** Longest suggested time of a task, in minutes (the least is 1). */
  timerMinutesMax: number;
  /** A pairing code (the child's phone) works for this long after it is created. */
  pairingCodeMinutes: number;
  /** Failed pairing codes one phone (anonymous user) may try within the window before having to wait. */
  pairingMaxFailedPerUser: number;
  /** Window, in minutes, that counts the failed pairing codes. */
  pairingAttemptWindowMinutes: number;
  /** A paired phone not opened for this many days is disconnected by the daily cleanup. */
  deviceInactiveDays: number;
  /** The phone's last use (last_seen_at) is written at most once every this many minutes. */
  deviceTouchIntervalMinutes: number;
  /** An anonymous user (a phone) that is no child's for this many hours is deleted by the daily cleanup. */
  orphanAnonymousHours: number;
  /** Fewest and most tasks of a choice group ("Escolha a ordem", "Escolha 1 de 3"). */
  choiceGroupMinOptions: number;
  choiceGroupMaxOptions: number;
  /** A paused task's reminder ("Quer retomar ou adiar?"), this many minutes after the pause (B4-6). */
  pausedReminderMinutes: number;
}

export const DEFAULT_RULES_CONFIG: Readonly<RulesConfig> = Object.freeze({
  postponeLimitPerDay: Object.freeze({ child: 1, teen: 2 }),
  autoApprovalAfterHours: 24,
  correctionWindowHours: 24,
  remindersForRemindedMark: 2,
  skillWeight: Object.freeze({ primary: 1, secondary: 0.5 }),
  skillWindowWeight: 5,
  skillLevelUpShare: 0.8,
  skillLevelDownShare: 0.6,
  revisionNoteMaxLength: 280,
  pausedReturnMinutes: 60,
  inviteValidHours: 48,
  inviteMaxActive: 5,
  inviteMaxFailedAttempts: 5,
  inviteAttemptWindowMinutes: 15,
  displayNameMaxLength: 40,
  familyNameMaxLength: 60,
  childMinAge: 5,
  childMaxAge: 18,
  taskTitleMaxLength: 80,
  taskStepsMax: 10,
  taskStepMaxLength: 120,
  crystalsMax: 1000,
  taskSkillsMax: 3,
  timerMinutesMax: 180,
  pairingCodeMinutes: 10,
  pairingMaxFailedPerUser: 5,
  pairingAttemptWindowMinutes: 15,
  deviceInactiveDays: 30,
  deviceTouchIntervalMinutes: 60,
  orphanAnonymousHours: 24,
  choiceGroupMinOptions: 2,
  choiceGroupMaxOptions: 3,
  pausedReminderMinutes: 30,
});
