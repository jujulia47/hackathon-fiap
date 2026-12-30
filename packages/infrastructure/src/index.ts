export { signInAnonymously } from './auth/anonymous-session';
export { currentUserId, setSessionAutoRefresh, signOutHere } from './auth/device-session';
export { checkPassword, type PasswordCheckSettings } from './auth/password-check';
export { refreshSession, type SessionClaims } from './auth/session';
export { SupabaseAuthRepository, toAuthError } from './auth/supabase-auth-repository';
export { createSupabaseBrowserClient, type BrowserClientOptions } from './supabase/browser-client';
export {
  createSupabaseMemoryClient,
  createSupabaseMobileClient,
  MEMORY_SESSION_KEY,
  type MobileClientOptions,
  type SessionStorage,
} from './supabase/mobile-client';
export { createSupabaseServerClient, type ServerClientOptions } from './supabase/server-client';
export type { DatabaseClient } from './supabase/client';
export { runQuery, toRepositoryError } from './supabase/errors';
export { SupabaseAlertRepository } from './supabase/alerts/supabase-alert-repository';
export { SupabaseCrystalRepository } from './supabase/crystals/supabase-crystal-repository';
export { SupabaseSkillProgressRepository } from './supabase/skills/supabase-skill-progress-repository';
export { SupabaseDeviceRepository } from './supabase/devices/supabase-device-repository';
export { SupabaseFamilyLiveRepository } from './supabase/family/supabase-family-live-repository';
export { SupabaseFamilyRepository } from './supabase/family/supabase-family-repository';
export { SupabaseInviteRepository } from './supabase/invites/supabase-invite-repository';
export { SupabaseChoiceGroupRepository } from './supabase/tasks/supabase-choice-group-repository';
export {
  SupabaseOccurrenceRepository,
  type ChildAction,
  type OccurrenceRepositoryOptions,
} from './supabase/tasks/supabase-occurrence-repository';
export { SupabaseTaskRepository } from './supabase/tasks/supabase-task-repository';
