import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor } from '@testing-library/react-native';
import { Animated } from 'react-native';

import { LoadingState } from '@/components/ui/loading-state';
import { freezeClock } from '@/testing/freeze-clock';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('LoadingState', () => {
  it('skeleton: busy, named by what loads', async () => {
    // The glow's loop is frozen: the state is checked as soon as it renders.
    freezeClock();
    await renderWithTheme(<LoadingState label="Carregando tarefas" lines={4} />);
    const region = screen.getByLabelText('Carregando tarefas');
    expect(region).toBeBusy();
    expect(screen.getAllByTestId('skeleton-line', { includeHiddenElements: true })).toHaveLength(4);
  });

  it('the skeleton glows when motion is allowed', async () => {
    const loop = jest.spyOn(Animated, 'loop');
    await renderWithTheme(<LoadingState />);
    expect(loop).toHaveBeenCalled();
  });

  it('no animation under reduced motion (app preference)', async () => {
    const loop = jest.spyOn(Animated, 'loop');
    await renderWithTheme(<LoadingState />, { reducedMotion: true });
    await renderWithTheme(<LoadingState variant="indicator" />, { reducedMotion: true });
    expect(loop).not.toHaveBeenCalled();
  });

  it('stops when the system turns reduced motion on', async () => {
    const stop = jest.fn();
    jest.spyOn(Animated, 'loop').mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() });
    await renderWithTheme(<LoadingState />, { systemReducedMotion: true });
    await waitFor(() => expect(stop).toHaveBeenCalled());
  });

  it('indicator: the text stays visible', async () => {
    freezeClock();
    await renderWithTheme(<LoadingState variant="indicator" label="Salvando…" />);
    expect(screen.getByLabelText('Salvando…')).toBeBusy();
  });
});
