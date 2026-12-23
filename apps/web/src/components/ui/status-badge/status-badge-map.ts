import type { OccurrenceStatus } from '@hackathon/core';
import type { IconName } from '@/components/icons';
import type { BadgeVariant } from '@/components/ui/badge';
import { messages } from '@/messages/pt-BR';

export interface StatusBadgeSpec {
  label: string;
  icon: IconName;
  variant: BadgeVariant;
}

const labels = messages.occurrenceStatus;

/**
 * The only place that says how each occurrence status looks (docs/design-system/components/StatusBadge),
 * the same as the mobile. A status added to the core fails the typecheck here until it gets its
 * label, icon and variant. Not done and paused are muted, never error: a task not done is not a failure.
 */
export const STATUS_BADGES: Record<OccurrenceStatus, StatusBadgeSpec> = {
  todo: { label: labels.todo, icon: 'clock', variant: 'neutral' },
  in_progress: { label: labels.in_progress, icon: 'play', variant: 'active' },
  paused: { label: labels.paused, icon: 'pause', variant: 'muted' },
  awaiting_confirmation: { label: labels.awaiting_confirmation, icon: 'clock', variant: 'pending' },
  in_review: { label: labels.in_review, icon: 'pencil', variant: 'help' },
  done: { label: labels.done, icon: 'check', variant: 'success' },
  not_done: { label: labels.not_done, icon: 'minus', variant: 'muted' },
  canceled: { label: labels.canceled, icon: 'close', variant: 'outline' },
};
