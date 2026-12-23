import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor } from '@testing-library/react-native';
import { Animated, Easing } from 'react-native';

import { Spinner } from '@/components/ui/spinner';
import { freezeClock } from '@/testing/freeze-clock';
import { renderWithTheme } from '@/testing/render-with-theme';

type LoopSpy = {
  start: jest.Mock<Animated.CompositeAnimation['start']>;
  stop: jest.Mock<() => void>;
};

/** Wraps the real Animated.loop and records each loop's start and stop. */
function spyOnLoops() {
  const realLoop = Animated.loop;
  const loops: LoopSpy[] = [];
  const loop = jest.spyOn(Animated, 'loop').mockImplementation((animation, config) => {
    const real = realLoop(animation, config);
    const spy: LoopSpy = { start: jest.fn((callback) => real.start(callback)), stop: jest.fn(() => real.stop()) };
    loops.push(spy);
    return { ...spy, reset: () => real.reset() };
  });
  return {
    loop,
    /** Loops started and not stopped yet. */
    running: () => loops.filter((spy) => spy.start.mock.calls.length > spy.stop.mock.calls.length).length,
    stops: () => loops.reduce((total, spy) => total + spy.stop.mock.calls.length, 0),
  };
}

const spinner = () => screen.getByTestId('spinner', { includeHiddenElements: true });

beforeEach(() => {
  // The animation runs on fake timers with a fixed "now": no real clock, no test waits for a turn.
  freezeClock();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Spinner animation', () => {
  it('starts on mount: one 800ms linear turn, repeated', async () => {
    const loops = spyOnLoops();
    const timing = jest.spyOn(Animated, 'timing');
    await renderWithTheme(<Spinner />);

    expect(loops.loop).toHaveBeenCalledTimes(1);
    expect(loops.running()).toBe(1);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 800, easing: Easing.linear }));
  });

  it('stops when unmounted, leaving no loop running after the test', async () => {
    const loops = spyOnLoops();
    const { unmount } = await renderWithTheme(<Spinner />);
    expect(loops.running()).toBe(1);

    await unmount();
    expect(loops.stops()).toBe(1);
    expect(loops.running()).toBe(0);
  });

  it('never starts under reduced motion (app preference), and stays still', async () => {
    const loops = spyOnLoops();
    await renderWithTheme(<Spinner />, { reducedMotion: true });

    expect(loops.loop).not.toHaveBeenCalled();
    expect(spinner()).toHaveStyle({ transform: [{ rotate: '0deg' }] });
  });

  it('stops when the system turns reduced motion on', async () => {
    const loops = spyOnLoops();
    await renderWithTheme(<Spinner />, { systemReducedMotion: true });

    await waitFor(() => expect(loops.stops()).toBe(1));
    expect(loops.running()).toBe(0);
    expect(spinner()).toHaveStyle({ transform: [{ rotate: '0deg' }] });
  });
});
