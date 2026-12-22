// snake_case <-> camelCase for tasks and skills.
import type { AvatarColor, SaveTaskInput, Skill, Task, TaskDetail, TaskListItem } from '@hackathon/core';
import type { Json, Tables } from '../database.types';

export function toTask(row: Tables<'tasks'>): Task {
  return {
    id: row.id,
    childId: row.child_id,
    title: row.title,
    icon: row.icon,
    category: row.category,
    needsConfirmation: row.needs_confirmation,
    confirmationReleasedBy: row.confirmation_released_by,
    crystals: row.crystals,
    timerMinutes: row.timer_minutes,
    daysOfWeek: row.days_of_week,
    // Postgres sends time as HH:mm:ss; the domain uses HH:mm.
    timeOfDay: row.time_of_day.slice(0, 5),
    dueDate: row.due_date,
    choiceGroupId: row.choice_group_id,
    status: row.status,
    version: row.version,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

// The child through tasks_child_id_fkey (tasks also points at profiles through created_by and
// updated_by), and every skill of the task with its name: the mapper keeps the primary one.
export const TASK_LIST_COLUMNS =
  '*, child:profiles!tasks_child_id_fkey(display_name, avatar_color), task_skills(is_primary, skill:skills(id, key, name))';

export type TaskListRow = Tables<'tasks'> & {
  child: Pick<Tables<'profiles'>, 'display_name' | 'avatar_color'>;
  task_skills: (Pick<Tables<'task_skills'>, 'is_primary'> & { skill: Pick<Tables<'skills'>, 'id' | 'key' | 'name'> })[];
};

export function toTaskListItem(row: TaskListRow): TaskListItem {
  const primary = row.task_skills.find((taskSkill) => taskSkill.is_primary)?.skill;
  return {
    ...toTask(row),
    // The database only accepts the palette (a check on profiles.avatar_color).
    child: { displayName: row.child.display_name, avatarColor: row.child.avatar_color as AvatarColor },
    primarySkill: primary ? { id: primary.id, key: primary.key, name: primary.name } : null,
  };
}

export const TASK_DETAIL_COLUMNS = '*, task_steps(position, text), task_skills(skill_id, is_primary)';

export type TaskDetailRow = Tables<'tasks'> & {
  task_steps: Pick<Tables<'task_steps'>, 'position' | 'text'>[];
  task_skills: Pick<Tables<'task_skills'>, 'skill_id' | 'is_primary'>[];
};

export function toTaskDetail(row: TaskDetailRow): TaskDetail {
  return {
    ...toTask(row),
    steps: [...row.task_steps].sort((a, b) => a.position - b.position).map((step) => step.text),
    skills: [...row.task_skills]
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.skill_id.localeCompare(b.skill_id))
      .map((skill) => ({ skillId: skill.skill_id, isPrimary: skill.is_primary })),
  };
}

/** The JSON save_task reads. Fields left out keep the database defaults. */
export function toSaveTaskJson(task: SaveTaskInput): Json {
  const json: Record<string, Json | undefined> = {
    id: task.id,
    child_id: task.childId,
    title: task.title,
    icon: task.icon,
    category: task.category,
    needs_confirmation: task.needsConfirmation,
    crystals: task.crystals,
    timer_minutes: task.timerMinutes,
    days_of_week: task.daysOfWeek,
    time_of_day: task.timeOfDay,
    due_date: task.dueDate,
    choice_group_id: task.choiceGroupId,
    steps: task.steps,
    skills: task.skills?.map((skill) => ({ skill_id: skill.skillId, is_primary: skill.isPrimary })),
  };
  return Object.fromEntries(Object.entries(json).filter(([, value]) => value !== undefined)) as Json;
}

export function toSkill(row: Tables<'skills'>): Skill {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    icon: row.icon,
    description: row.description,
    modes: row.modes,
    isDefault: row.family_id === null,
  };
}
