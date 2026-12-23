import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { OCCURRENCE_STATUSES } from '@hackathon/core';
import { colors } from '@hackathon/tokens';
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { BADGE_COLORS } from '@/components/ui/badge';
import { STATUS_BADGES, StatusBadge } from '@/components/ui/status-badge';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

// The labels the web shows (apps/web/src/messages/pt-BR.ts, occurrenceStatus).
const WEB_LABELS = {
  todo: 'A fazer',
  in_progress: 'Em andamento',
  paused: 'Pausada',
  awaiting_confirmation: 'Aguardando confirmação',
  in_review: 'Em revisão',
  done: 'Concluída',
  not_done: 'Não realizada',
  canceled: 'Cancelada',
} as const;

describe('StatusBadge', () => {
  it('covers the 8 statuses of the core', () => {
    expect(OCCURRENCE_STATUSES).toHaveLength(8);
    expect(Object.keys(STATUS_BADGES).sort()).toEqual([...OCCURRENCE_STATUSES].sort());
  });

  it.each(OCCURRENCE_STATUSES)('%s: the web label with an icon, never color alone', async (status) => {
    await renderWithTheme(<StatusBadge status={status} />);
    expect(screen.getByText(WEB_LABELS[status])).toBeOnTheScreen();
    expect(STATUS_BADGES[status].icon).toBeTruthy();
  });

  it('not done uses ink-muted, never the error color', async () => {
    await renderWithTheme(<StatusBadge status="not_done" />);
    const color = StyleSheet.flatten(screen.getByText(WEB_LABELS.not_done).props.style).color;
    expect(color).toBe(colors.light['ink-muted']);
    expect(color).not.toBe(colors.light.error);
    expect(BADGE_COLORS[STATUS_BADGES.not_done.tone].background).not.toBe('error-surface');
  });

  it('no status uses the error tone', () => {
    for (const status of OCCURRENCE_STATUSES) expect(STATUS_BADGES[status].tone).not.toBe('error');
  });
});
