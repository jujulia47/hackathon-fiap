import { OCCURRENCE_STATUSES } from '@hackathon/core';
import { render, screen } from '@testing-library/react';
import { ICONS } from '@hackathon/icons';
import { describe, expect, it } from 'vitest';
import { BADGE_VARIANTS } from '@/components/ui/badge';
import { StatusBadge } from './status-badge';
import { STATUS_BADGES } from './status-badge-map';

const LABELS = {
  todo: 'A fazer',
  in_progress: 'Em andamento',
  paused: 'Pausada',
  awaiting_confirmation: 'Aguardando confirmação',
  in_review: 'Em revisão',
  done: 'Concluída',
  not_done: 'Não realizada',
  canceled: 'Cancelada',
};

describe('STATUS_BADGES', () => {
  it('covers exactly the eight statuses of the core', () => {
    expect(OCCURRENCE_STATUSES).toHaveLength(8);
    expect(Object.keys(STATUS_BADGES).sort()).toEqual([...OCCURRENCE_STATUSES].sort());
  });

  it.each(OCCURRENCE_STATUSES)('%s has its label, an icon and a variant', (status) => {
    const spec = STATUS_BADGES[status];
    expect(spec.label).toBe(LABELS[status]);
    expect(ICONS).toHaveProperty(spec.icon);
    expect(BADGE_VARIANTS).toContain(spec.variant);
  });

  it('a task not done is never shown as an error', () => {
    expect(Object.values(STATUS_BADGES).map((spec) => spec.variant)).not.toContain('error');
  });

  it('follows the design system: not done and paused in ink-muted, done in success, canceled outlined', () => {
    expect(STATUS_BADGES.not_done).toMatchObject({ variant: 'muted', icon: 'minus' });
    expect(STATUS_BADGES.paused).toMatchObject({ variant: 'muted', icon: 'pause' });
    expect(STATUS_BADGES.done).toMatchObject({ variant: 'success', icon: 'check' });
    expect(STATUS_BADGES.canceled).toMatchObject({ variant: 'outline', icon: 'close' });
  });

  it('renders the label as text, with a decorative icon', () => {
    render(<StatusBadge status="awaiting_confirmation" />);
    const badge = screen.getByText('Aguardando confirmação');
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
