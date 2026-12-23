import { jest } from '@jest/globals';

/** The fixed "now" of the tests: 10:00 in São Paulo, a weekday, the light theme. */
export const TEST_NOW = new Date('2026-12-22T13:00:00Z');

/**
 * Fake timers at TEST_NOW: nothing reads the machine's clock, and a looping animation (Spinner,
 * LoadingState) never advances on its own, so a test checks the state without waiting for it.
 * Pair with jest.useRealTimers() in afterEach.
 */
export function freezeClock(now: Date = TEST_NOW) {
  jest.useFakeTimers({ now });
}
