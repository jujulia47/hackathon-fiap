import type { OccurrenceStatus } from '@hackathon/core';
import type { ComponentType } from 'react';
import {
  CheckCircleIcon,
  CircleIcon,
  HourglassIcon,
  MinusCircleIcon,
  PauseIcon,
  PlayIcon,
  ReviewIcon,
  SlashCircleIcon,
  type IconProps,
} from '@/components/icons';
import type { BadgeVariant } from '@/components/ui/badge';
import { messages } from '@/messages/pt-BR';

export interface StatusBadgeSpec {
  label: string;
  icon: ComponentType<IconProps>;
  variant: BadgeVariant;
}

const labels = messages.occurrenceStatus;

/**
 * The only place that says how each occurrence status looks. A status added to the core fails the
 * typecheck here until it gets its label, icon and variant.
 * not_done is neutral, never error: a task not done is not a failure (error is for system errors).
 */
export const STATUS_BADGES: Record<OccurrenceStatus, StatusBadgeSpec> = {
  todo: { label: labels.todo, icon: CircleIcon, variant: 'neutral' },
  in_progress: { label: labels.in_progress, icon: PlayIcon, variant: 'info' },
  paused: { label: labels.paused, icon: PauseIcon, variant: 'neutral' },
  awaiting_confirmation: { label: labels.awaiting_confirmation, icon: HourglassIcon, variant: 'warning' },
  in_review: { label: labels.in_review, icon: ReviewIcon, variant: 'info' },
  done: { label: labels.done, icon: CheckCircleIcon, variant: 'success' },
  not_done: { label: labels.not_done, icon: MinusCircleIcon, variant: 'neutral' },
  canceled: { label: labels.canceled, icon: SlashCircleIcon, variant: 'neutral' },
};
