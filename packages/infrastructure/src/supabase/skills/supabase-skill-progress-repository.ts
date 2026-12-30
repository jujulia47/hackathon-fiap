import {
  type ChildDayChannelStatus,
  type ChildDaySubscription,
  type RepositoryResult,
  type SkillLevel,
  type SkillProgressEntry,
  type SkillProgressRepository,
  type TaskCategory,
  type TrailFootprint,
} from '@hackathon/core';
import type { DatabaseClient } from '../client';
import { runQuery } from '../errors';
import { channelTopic, onRowChanges, openAuthorizedChannel } from '../realtime';

interface FootprintJson {
  id: string;
  occurrence_id: string;
  /** Null: the occurrence was not done. */
  mark: 'independent' | 'reminded' | 'helped' | null;
  weight: number;
  day: string;
  task_title: string;
  task_icon: string;
  task_category: TaskCategory;
}

interface ProgressRow {
  skill_id: string;
  skill_key: string | null;
  name: string;
  icon: string;
  level: SkillLevel;
  days_practiced: number;
  footprints: FootprintJson[] | null;
  level_dropped: boolean;
}

function toTrailFootprint(row: FootprintJson): TrailFootprint {
  return {
    id: row.id,
    occurrenceId: row.occurrence_id,
    result: row.mark ?? 'not_done',
    weight: Number(row.weight),
    day: row.day,
    task: { title: row.task_title, icon: row.task_icon, category: row.task_category },
  };
}

function toSkillProgress(row: ProgressRow): SkillProgressEntry {
  return {
    skillId: row.skill_id,
    key: row.skill_key,
    name: row.name,
    icon: row.icon,
    level: row.level,
    daysPracticed: row.days_practiced,
    footprints: (row.footprints ?? []).map(toTrailFootprint),
    levelDropped: row.level_dropped,
  };
}

/**
 * "Meu progresso" (B5-2): list_skill_progress reads the child's active skills with their latest
 * footprints (the child their own, a guardian the family's). The child's channel listens to their
 * footprints (new, or removed by a correction) and levels.
 */
export class SupabaseSkillProgressRepository implements SkillProgressRepository {
  constructor(private readonly client: DatabaseClient) {}

  listSkillProgress(childId: string): RepositoryResult<SkillProgressEntry[]> {
    return runQuery(
      () => this.client.rpc('list_skill_progress', { child_id: childId }),
      // The generated types say footprints is Json; its shape is the function's jsonb_build_object.
      (rows) => (rows as unknown as ProgressRow[]).map(toSkillProgress),
    );
  }

  subscribeToSkillProgress(
    childId: string,
    onChange: () => void,
    onStatus?: (status: ChildDayChannelStatus) => void,
  ): ChildDaySubscription {
    const filter = `child_id=eq.${childId}`;
    return openAuthorizedChannel(
      this.client,
      channelTopic(`skills:${childId}`),
      (channel) => onRowChanges(onRowChanges(channel, 'footprints', filter, onChange), 'child_skills', filter, onChange),
      onStatus,
    );
  }
}
