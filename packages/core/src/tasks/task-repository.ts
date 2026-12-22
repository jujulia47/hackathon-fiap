// Port for tasks and skills. The infrastructure package implements it with Supabase.
import type { RepositoryResult } from '../errors/repository-errors';
import type { AvatarColor } from '../profiles/avatar-colors';
import type { LocalDate } from './local-date';
import type { ChildMode } from './occurrence-status';
import type { TaskStatus } from './recurrence';

export const TASK_CATEGORIES = ['home', 'school', 'self_care', 'family', 'leisure'] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

/** Who removed the confirmation: the guardians, an accepted suggestion or the automatic release. */
export type ConfirmationReleasedBy = 'guardians' | 'suggestion' | 'app';

export interface Task {
  id: string;
  childId: string;
  title: string;
  icon: string;
  category: TaskCategory;
  needsConfirmation: boolean;
  confirmationReleasedBy: ConfirmationReleasedBy | null;
  crystals: number;
  timerMinutes: number | null;
  /** 0 = Sunday ... 6 = Saturday. Empty for a one-off task. */
  daysOfWeek: number[];
  /** "HH:mm". */
  timeOfDay: string;
  /** Set only for a one-off task. */
  dueDate: LocalDate | null;
  choiceGroupId: string | null;
  status: TaskStatus;
  /** Send it back as expectedVersion when saving. */
  version: number;
  createdBy: string;
  updatedBy: string | null;
  /** ISO date-time. */
  updatedAt: string;
}

/** A task as the lists show it: with its child and its primary skill, read in the same query. */
export interface TaskListItem extends Task {
  child: { displayName: string; avatarColor: AvatarColor };
  /** Null only for data written before every task had a primary skill. */
  primarySkill: { id: string; key: string | null; name: string } | null;
}

export interface TaskSkill {
  skillId: string;
  isPrimary: boolean;
}

export interface TaskDetail extends Task {
  /** Step texts, in order. */
  steps: string[];
  /** The primary skill first. */
  skills: TaskSkill[];
}

export interface SaveTaskInput {
  /** Leave out to create. */
  id?: string;
  childId: string;
  title: string;
  icon: string;
  category: TaskCategory;
  needsConfirmation?: boolean;
  crystals?: number;
  timerMinutes?: number | null;
  /** Recurring task: the days. One-off task: leave empty and set dueDate. */
  daysOfWeek?: number[];
  timeOfDay: string;
  dueDate?: LocalDate | null;
  choiceGroupId?: string | null;
  /** Replaces the steps (up to 10). */
  steps?: string[];
  /** Replaces the skills. Leave out to use the default skill of the category. */
  skills?: TaskSkill[];
}

export interface SetTaskStatusInput {
  taskId: string;
  status: TaskStatus;
  expectedVersion: number;
}

export interface TaskFilter {
  childId?: string;
  /** Leave out for every status. */
  statuses?: TaskStatus[];
}

export interface Skill {
  id: string;
  /** Stable key of a default skill (self_care, money...); null for a family's own skill. */
  key: string | null;
  name: string;
  icon: string;
  description: string;
  modes: ChildMode[];
  /** True for the skills every family has. */
  isDefault: boolean;
}

export interface SkillFilter {
  /** Only the skills that apply to this mode. */
  mode?: ChildMode;
}

export interface TaskRepository {
  /** Ordered by time of day, then title. One query, child and primary skill included. */
  listTasks(filter?: TaskFilter): RepositoryResult<TaskListItem[]>;
  /** not_found when the task is not of the family. */
  getTask(taskId: string): RepositoryResult<TaskDetail>;
  /**
   * Creates (no id) or updates (with id). An update needs expectedVersion; a stale one is
   * version_conflict (detail: VersionConflictDetail).
   */
  saveTask(task: SaveTaskInput, expectedVersion?: number): RepositoryResult<Task>;
  setTaskStatus(input: SetTaskStatusInput): RepositoryResult<Task>;
  /** Default skills and the family's own, ordered by name. */
  listSkills(filter?: SkillFilter): RepositoryResult<Skill[]>;
}
