// The app's clock. Every "now" of the screens (the minute clock, the period of the day and its auto
// theme) comes from here, so a development tool can move it and the whole app follows.

export interface Clock {
  now(): Date;
  /** Called when the time jumps (only the development clock jumps). Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

const systemClock: Clock = {
  now: () => new Date(),
  subscribe: () => () => {},
};

/**
 * The system clock. In development, the clock of src/dev/dev-clock.ts, which the components catalog
 * can set to a time of the day to see the four periods. In a production bundle __DEV__ is false, the
 * branch and the require are removed at build time, and this is the system clock.
 */
export const clock: Clock = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only in development, see above.
    (require('@/dev/dev-clock') as { devClock: Clock }).devClock
  : systemClock;
