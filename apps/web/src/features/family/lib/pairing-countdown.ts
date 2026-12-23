// The countdown of a pairing code ("Vale por 9:42"). Pure functions: the dialog ticks every second,
// but a screen reader hears only the milestones (5 minutes, 1 minute, expired).

/** Whole seconds until the deadline (rounded up: 9:42.3 left reads 9:43), never below 0. */
export function secondsLeft(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** 9:42, 0:05, 10:00: minutes without padding, seconds always with two digits. */
export function formatCountdown(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export type CountdownMilestone = 'fiveMinutes' | 'oneMinute' | 'expired';

/**
 * The last milestone reached: what the live region says. It changes only three times in a code's
 * life (at 5:00, 1:00 and 0:00), so the screen reader speaks three times and never each second.
 */
export function countdownMilestone(seconds: number): CountdownMilestone | null {
  if (seconds <= 0) return 'expired';
  if (seconds <= 60) return 'oneMinute';
  if (seconds <= 5 * 60) return 'fiveMinutes';
  return null;
}
