import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { OccurrenceStatus } from '@hackathon/core';
import { colors, size } from '@hackathon/tokens';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { TaskCard } from '@/components/ui/task-card';
import { messages } from '@/messages/pt-BR';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

const styleOf = (element: { props: Record<string, unknown> }) => StyleSheet.flatten(element.props.style as never);

async function renderCard(status: OccurrenceStatus, extra: Partial<Parameters<typeof TaskCard>[0]> = {}, theme = {}) {
  const onPress = jest.fn();
  await renderWithTheme(
    <TaskCard
      testID="card"
      category="school"
      icon="backpack"
      title="Arrumar a mochila"
      time="16h30"
      status={status}
      crystals={10}
      onPress={onPress}
      {...extra}
    />,
    theme,
  );
  return onPress;
}

const mark = () => screen.getByTestId('status-mark', { includeHiddenElements: true });

describe('TaskCard', () => {
  it('the category square, the title, "16h30 · ◆ 10 · com conferência", one button read in order', async () => {
    const onPress = await renderCard('todo', { needsConfirmation: true });
    const card = screen.getByRole('button');
    expect(card.props.accessibilityLabel).toBe(
      ['Arrumar a mochila', '16h30', messages.ui.crystals(10), messages.taskCard.withConfirmation, messages.statusMark.todo].join('. '),
    );
    const square = screen.getByTestId('category-square-school', { includeHiddenElements: true });
    expect(styleOf(square)).toMatchObject({ backgroundColor: colors.light['category-school-surface'] });
    const details = screen.getByTestId('task-card-details', { includeHiddenElements: true });
    expect(within(details).getByText('16h30', { includeHiddenElements: true })).toBeTruthy();
    expect(within(details).getByText('10', { includeHiddenElements: true })).toBeTruthy();
    expect(within(details).getByText(messages.taskCard.withConfirmation, { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(card);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('postponed: the dashed tag "Adiada para 19h" takes the time\'s place, and is read in its place', async () => {
    await renderCard('todo', { postponedTo: 'Adiada para 19h' });
    const details = screen.getByTestId('task-card-details', { includeHiddenElements: true });
    expect(within(details).getByText('Adiada para 19h', { includeHiddenElements: true })).toBeTruthy();
    expect(within(details).queryByText('16h30', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByRole('button').props.accessibilityLabel).toContain('Arrumar a mochila. Adiada para 19h.');
  });

  it('framed: surface-card (white) with the period\'s line', async () => {
    await renderCard('todo');
    expect(styleOf(screen.getByRole('button'))).toMatchObject({
      backgroundColor: '#ffffff',
      borderColor: colors.light['period-morning-line'],
      borderWidth: 1,
    });
  });

  it('not framed: a row of a list, without a box of its own', async () => {
    await renderCard('todo', { framed: false });
    const row = styleOf(screen.getByRole('button'));
    expect(row.borderWidth).toBeUndefined();
    expect(row.backgroundColor).toBe('transparent');
  });

  it('done: a green mark of 30 with a check, read "Feita"', async () => {
    await renderCard('done');
    expect(mark().props.accessibilityLabel).toBe(messages.statusMark.done);
    expect(styleOf(mark())).toMatchObject({
      width: size['status-mark'],
      height: size['status-mark'],
      backgroundColor: colors.light.forest,
    });
  });

  it('awaiting confirmation: a dashed gold mark with the crystal, read "Esperando conferência"; crystals on the way', async () => {
    await renderCard('awaiting_confirmation');
    expect(mark().props.accessibilityLabel).toBe(messages.statusMark.awaiting_confirmation);
    expect(styleOf(mark())).toMatchObject({ borderStyle: 'dashed', borderColor: colors.light.gold });
    expect(screen.getByRole('button').props.accessibilityLabel).toContain(messages.ui.crystalsPendingLabel(10));
  });

  it.each(['todo', 'in_progress', 'paused', 'in_review'] as const)('%s: an empty outline', async (status) => {
    await renderCard(status);
    expect(styleOf(mark())).toMatchObject({ backgroundColor: 'transparent', borderStyle: 'solid', borderColor: colors.light['line-strong'] });
  });

  it.each(['not_done', 'canceled'] as const)('%s: the status as text in ink-muted, never a color of failure', async (status) => {
    await renderCard(status);
    expect(mark()).toHaveTextContent(messages.occurrenceStatus[status]);
    expect(styleOf(mark())).toMatchObject({ color: colors.light['ink-muted'] });
  });

  it('high contrast: the square is the card with the line edge', async () => {
    await renderCard('todo', {}, { theme: 'contrast-dark' });
    const square = screen.getByTestId('category-square-school', { includeHiddenElements: true });
    expect(styleOf(square)).toMatchObject({
      backgroundColor: colors['contrast-dark']['surface-card'],
      borderWidth: 1,
      borderColor: colors['contrast-dark'].line,
    });
  });
});
