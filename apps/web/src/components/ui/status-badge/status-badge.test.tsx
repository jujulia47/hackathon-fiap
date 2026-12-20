import { OCCURRENCE_STATUSES } from '@hackathon/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
    expect(spec.icon).toBeTypeOf('function');
    expect(['neutral', 'info', 'success', 'warning', 'error']).toContain(spec.variant);
  });

  it('a task not done is never shown as an error', () => {
    expect(Object.values(STATUS_BADGES).map((spec) => spec.variant)).not.toContain('error');
  });

  it('renders the label as text, with a decorative icon', () => {
    render(<StatusBadge status="awaiting_confirmation" />);
    const badge = screen.getByText('Aguardando confirmação');
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
