import { SYSTEM_NOTICE_KINDS, toSystemNotices, type NoticeDetails, type SystemNoticeKind } from '@hackathon/core';
import preview from '#.storybook/preview';
import { fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { noticeLine } from '@/features/alerts/lib/alert-labels';
import { fakeNotice } from '@/testing/fake-repositories';
import { NoticeRow } from './notice-row';

// Sample notices of the stories (not screens of the app). "Now" is fixed.
const NOW = new Date('2026-12-26T21:00:00Z');
const names = () => 'Luísa';

const DETAILS: Partial<Record<SystemNoticeKind, NoticeDetails>> = {
  level_up: { skillName: 'Organização', level: 'with_reminder', badge: null },
  level_down: { skillName: 'Organização', level: 'with_help', badge: null },
  badge_earned: { skillName: 'Organização', level: null, badge: 'path_opened' },
  confirmation_release_suggested: { skillName: 'Organização', level: null, badge: null },
  confirmation_restore_suggested: { skillName: 'Organização', level: null, badge: null },
};

/** One notice of each kind the center knows, the first ones unread. */
const NOTICES = toSystemNotices(
  (Object.entries(SYSTEM_NOTICE_KINDS) as [SystemNoticeKind, { action: string; entity: string }][]).map(([kind, { action, entity }], index) =>
    fakeNotice({
      id: kind,
      action,
      entity,
      // A correction comes from another guardian, with their name; the rest is the system's.
      actor: action === 'correct' ? { id: 'guardian-2', name: 'Bruno' } : null,
      // B5-1: the skill, the level and the badge of the gamification's notices.
      details: DETAILS[kind] ?? { skillName: null, level: null, badge: null },
      pending: kind === 'confirmation_release_suggested',
      read: index > 3,
      createdAt: new Date(NOW.getTime() - (index + 1) * 50 * 60_000).toISOString(),
    }),
  ),
);
const [UNREAD] = NOTICES;
const READ = { ...UNREAD!, id: 'read', read: true };

const meta = preview.meta({
  title: 'Alertas/NoticeRow',
  component: NoticeRow,
  args: { notice: UNREAD!, line: noticeLine(UNREAD!, names), now: NOW, marking: false, busy: false, onMarkRead: fn() },
  render: (args) => (
    <ul>
      <NoticeRow {...args} />
    </ul>
  ),
});

export const Unread = meta.story({ name: 'Não lida' });
export const Read = meta.story({ name: 'Lida', args: { notice: READ } });
export const Marking = meta.story({ name: 'Marcando', args: { marking: true, busy: true } });

const SUGGESTION = NOTICES.find((notice) => notice.kind === 'confirmation_release_suggested')!;
const suggestionArgs = (answering: 'release' | 'keep' | null) => ({
  target: ': Arrumar a mochila de Luísa',
  answering,
  onRelease: fn(),
  onKeep: fn(),
});

export const Suggestion = meta.story({
  name: 'Sugestão de confiança',
  args: { notice: SUGGESTION, line: noticeLine(SUGGESTION, names), suggestion: suggestionArgs(null) },
});
export const Releasing = meta.story({
  name: 'Liberando a conferência',
  args: { notice: SUGGESTION, line: noticeLine(SUGGESTION, names), busy: true, suggestion: suggestionArgs('release') },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <ul className="flex flex-col gap-3">
        {NOTICES.map((notice) => (
          <NoticeRow
            key={notice.id}
            {...args}
            notice={notice}
            line={noticeLine(notice, names)}
            suggestion={notice.pending ? suggestionArgs(null) : undefined}
          />
        ))}
        <NoticeRow {...args} notice={{ ...UNREAD!, id: 'marking' }} marking busy />
      </ul>
    </ThemeMatrix>
  ),
});
