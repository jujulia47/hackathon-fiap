import type { TaskIconKey } from '@hackathon/icons';
import { messages } from '@/messages/pt-BR';

// The keys of tasks.icon, the icon each one draws and the category fallback live in packages/icons,
// shared with the mobile. The web adds the accessible names of its picker.
export { CATEGORY_ICONS, TASK_ICONS, TASK_ICON_KEYS, isTaskIconKey, taskIconName, type TaskIconKey } from '@hackathon/icons';

/** Each icon's accessible name; the type makes a new key need its name. */
export const TASK_ICON_NAMES: Record<TaskIconKey, string> = messages.taskForm.iconNames;

