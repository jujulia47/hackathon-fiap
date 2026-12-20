import { OCCURRENCE_STATUSES } from '@hackathon/core';
import preview from '#.storybook/preview';
import { ThemeMatrix } from '@/components/ui/story-support';
import { StatusBadge } from './status-badge';

const meta = preview.meta({
  title: 'UI/StatusBadge',
  component: StatusBadge,
  tags: ['autodocs'],
  args: { status: 'todo' },
  argTypes: { status: { control: 'select', options: OCCURRENCE_STATUSES } },
});

export const Todo = meta.story({});
export const InProgress = meta.story({ args: { status: 'in_progress' } });
export const Paused = meta.story({ args: { status: 'paused' } });
export const AwaitingConfirmation = meta.story({ args: { status: 'awaiting_confirmation' } });
export const InReview = meta.story({ args: { status: 'in_review' } });
export const Done = meta.story({ args: { status: 'done' } });
export const NotDone = meta.story({ args: { status: 'not_done' } });
export const Canceled = meta.story({ args: { status: 'canceled' } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-wrap gap-2">
        {OCCURRENCE_STATUSES.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>
    </ThemeMatrix>
  ),
});
