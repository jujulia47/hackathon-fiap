import type { SaveTaskInput, SetTaskStatusInput, SkillFilter, TaskFilter, TaskRepository } from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { requireFound, runQuery } from '../errors';
import {
  TASK_DETAIL_COLUMNS,
  TASK_LIST_COLUMNS,
  toSaveTaskJson,
  toSkill,
  toTask,
  toTaskDetail,
  toTaskListItem,
  type TaskDetailRow,
  type TaskListRow,
} from './task-mappers';

export class SupabaseTaskRepository implements TaskRepository {
  constructor(private readonly client: DatabaseClient) {}

  listTasks({ childId, statuses }: TaskFilter = {}) {
    return runQuery(
      () => {
        let query = this.client.from('tasks').select(TASK_LIST_COLUMNS);
        if (childId) query = query.eq('child_id', childId);
        if (statuses) query = query.in('status', statuses);
        return query.order('time_of_day').order('title').overrideTypes<TaskListRow[], { merge: false }>();
      },
      (rows) => rows.map(toTaskListItem),
    );
  }

  getTask(taskId: string) {
    return requireFound(
      runQuery(
        () =>
          this.client
            .from('tasks')
            .select(TASK_DETAIL_COLUMNS)
            .eq('id', taskId)
            .maybeSingle()
            .overrideTypes<TaskDetailRow | null, { merge: false }>(),
        (row) => (row ? toTaskDetail(row) : null),
      ),
    );
  }

  saveTask(task: SaveTaskInput, expectedVersion?: number) {
    return runQuery(
      () =>
        this.client.rpc('save_task', {
          task: toSaveTaskJson(task),
          ...(expectedVersion === undefined ? {} : { expected_version: expectedVersion }),
        }),
      toTask,
    );
  }

  setTaskStatus({ taskId, status, expectedVersion }: SetTaskStatusInput) {
    return runQuery(
      () => this.client.rpc('set_task_status', { task_id: taskId, status, expected_version: expectedVersion }),
      toTask,
    );
  }

  listSkills({ mode }: SkillFilter = {}) {
    return runQuery(
      () => {
        const query = this.client.from('skills').select('*');
        return (mode ? query.contains('modes', [mode]) : query).order('name');
      },
      (rows) => rows.map(toSkill),
    );
  }
}
