// Routes of the guardians' screens. The path is in English; the screens are in Portuguese.
export const LOGIN_PATH = '/login';
export const DASHBOARD_PATH = '/dashboard';
export const ONBOARDING_PATH = '/onboarding';
export const ONBOARDING_FAMILY_PATH = '/onboarding/family';
export const ONBOARDING_INVITE_PATH = '/onboarding/invite';
export const ONBOARDING_CHILDREN_PATH = '/onboarding/children';
export const CHILDREN_PATH = '/children';
export const NEW_CHILD_PATH = '/children/new';
export const childPath = (childId: string) => `/children/${childId}`;
export const TASKS_PATH = '/tasks';
export const NEW_TASK_PATH = '/tasks/new';
export const taskPath = (taskId: string) => `/tasks/${taskId}`;
/** Editing a choice group (B4-4); a new one starts in /tasks/new. */
export const choiceGroupPath = (groupId: string) => `/tasks/groups/${groupId}`;
/** The confirmation queue (block 4). */
export const CONFIRMATIONS_PATH = '/confirmations';
/** The alerts center (block 4). */
export const ALERTS_PATH = '/alerts';
