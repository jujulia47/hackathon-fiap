import type { OccurrenceStatus } from '@hackathon/core';

import type { IconName } from '@/components/icons';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { messages } from '@/messages/pt-BR';

/**
 * How each occurrence status looks (docs/design-system/components/StatusBadge). A status added to
 * the core fails the typecheck here until it gets its tone and icon. Not done is muted, never error.
 */
export const STATUS_BADGES: Record<OccurrenceStatus, { tone: BadgeTone; icon: IconName }> = {
  todo: { tone: 'neutral', icon: 'clock' },
  in_progress: { tone: 'active', icon: 'play' },
  paused: { tone: 'muted', icon: 'pause' },
  awaiting_confirmation: { tone: 'pending', icon: 'clock' },
  in_review: { tone: 'help', icon: 'pencil' },
  done: { tone: 'success', icon: 'check' },
  not_done: { tone: 'muted', icon: 'minus' },
  canceled: { tone: 'outline', icon: 'close' },
};

export function StatusBadge({ status }: { status: OccurrenceStatus }) {
  const { tone, icon } = STATUS_BADGES[status];
  return (
    <Badge tone={tone} icon={icon}>
      {messages.occurrenceStatus[status]}
    </Badge>
  );
}
