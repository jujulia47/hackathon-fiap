-- Form limits as rule numbers, so the screens validate with the same values as the database.
-- The functions (assert_valid_name, normalize_birth_month) use these values; family_management
-- tests the limits at the edges.

-- Same values and keys as DEFAULT_RULES_CONFIG in packages/core/src/rules-config.ts.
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
    'childMaxAge', 18
  );
$$;
