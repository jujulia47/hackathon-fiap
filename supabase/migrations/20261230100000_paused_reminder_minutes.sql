-- B4-6: the phone's local reminders (ADR-010). A paused task gets a reminder this many minutes after
-- it was paused ("Quer retomar ou adiar?", decisoes-de-produto: 30 minutes), before the 60 minutes
-- after which the job returns it to todo (pausedReturnMinutes). The number lives here, with the core's
-- DEFAULT_RULES_CONFIG (parity test); the database does not use it, the phone schedules the reminder.
create or replace function public.rules_config()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'postponeLimitPerDay', jsonb_build_object('child', 1, 'teen', 2),
    'autoApprovalAfterHours', 24,
    'correctionWindowHours', 24,
    'remindersForRemindedMark', 2,
    'skillWeight', jsonb_build_object('primary', 1, 'secondary', 0.5),
    'skillWindowWeight', 5,
    'skillLevelUpShare', 0.8,
    'skillLevelDownShare', 0.6,
    'revisionNoteMaxLength', 280,
    'pausedReturnMinutes', 60,
    'inviteValidHours', 48,
    'inviteMaxActive', 5,
    'inviteMaxFailedAttempts', 5,
    'inviteAttemptWindowMinutes', 15,
    'displayNameMaxLength', 40,
    'familyNameMaxLength', 60,
    'childMinAge', 5,
    'childMaxAge', 18,
    'taskTitleMaxLength', 80,
    'taskStepsMax', 10,
    'taskStepMaxLength', 120,
    'crystalsMax', 1000,
    'taskSkillsMax', 3,
    'timerMinutesMax', 180,
    'pairingCodeMinutes', 10,
    'pairingMaxFailedPerUser', 5,
    'pairingAttemptWindowMinutes', 15,
    'deviceInactiveDays', 30,
    'deviceTouchIntervalMinutes', 60,
    'orphanAnonymousHours', 24,
    'choiceGroupMinOptions', 2,
    'choiceGroupMaxOptions', 3,
    'pausedReminderMinutes', 30
  );
$$;
