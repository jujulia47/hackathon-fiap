import { describe, expect, it } from 'vitest';
import {
  dayPeriod,
  defaultPreferences,
  resolvePreferences,
  type PreferenceContext,
  type SavedPreferences,
} from './preferences';

const SAO_PAULO = 'America/Sao_Paulo';

/** A moment at hour:minute in São Paulo (UTC-3, no daylight saving time since 2019). */
function inSaoPaulo(hour: number, minute = 0): Date {
  return new Date(Date.UTC(2026, 11, 22, hour + 3, minute));
}

function context(overrides: Partial<PreferenceContext> = {}): PreferenceContext {
  return { systemReducedMotion: false, now: inSaoPaulo(10), timeZone: SAO_PAULO, mode: 'child', ...overrides };
}

function saved(overrides: Partial<SavedPreferences> = {}): SavedPreferences {
  return { ...defaultPreferences('child'), ...overrides };
}

describe('defaultPreferences', () => {
  it('starts at size 2, auto theme, sounds on and motion following the system', () => {
    expect(defaultPreferences('child')).toEqual({
      fontScale: 2,
      theme: 'auto',
      dyslexiaFont: false,
      simpleMode: false,
      lowStimulus: false,
      reducedMotion: null,
      sounds: true,
      readAloud: true,
    });
  });

  it('reads aloud by default for children, not for teens', () => {
    expect(defaultPreferences('child').readAloud).toBe(true);
    expect(defaultPreferences('teen').readAloud).toBe(false);
  });
});

describe('dayPeriod', () => {
  it.each([
    [4, 59, 'night'],
    [5, 0, 'morning'],
    [11, 59, 'morning'],
    [12, 0, 'afternoon'],
    [16, 59, 'afternoon'],
    [17, 0, 'evening'],
    [18, 59, 'evening'],
    [19, 0, 'night'],
    [0, 0, 'night'],
  ] as const)('at %i:%i in the family time zone is %s', (hour, minute, period) => {
    expect(dayPeriod(inSaoPaulo(hour, minute), SAO_PAULO)).toBe(period);
  });

  it('uses the family time zone, not UTC', () => {
    // 19:30 in São Paulo is 22:30 UTC and 07:30 the next day in Tokyo.
    const now = inSaoPaulo(19, 30);
    expect(dayPeriod(now, SAO_PAULO)).toBe('night');
    expect(dayPeriod(now, 'UTC')).toBe('night');
    expect(dayPeriod(now, 'Asia/Tokyo')).toBe('morning');
  });
});

describe('resolvePreferences', () => {
  it('auto theme turns dark at 19h and is light before it', () => {
    expect(resolvePreferences(saved(), context({ now: inSaoPaulo(18, 59) })).theme).toBe('light');
    const at19 = resolvePreferences(saved(), context({ now: inSaoPaulo(19) }));
    expect(at19).toMatchObject({ theme: 'dark', themeSource: 'auto', period: 'night', periodTint: 'night' });
  });

  it('auto theme is light in the morning, afternoon and evening', () => {
    for (const hour of [5, 12, 17]) {
      expect(resolvePreferences(saved(), context({ now: inSaoPaulo(hour) })).theme).toBe('light');
    }
  });

  it('a fixed Pergaminho (light) theme stays light at 21h, with the period still night', () => {
    const result = resolvePreferences(saved({ theme: 'light' }), context({ now: inSaoPaulo(21) }));
    expect(result).toMatchObject({ theme: 'light', themeSource: 'fixed', period: 'night', periodTint: 'night' });
  });

  it('low stimulus wins: motion reduced and sounds off, even with sounds and motion turned on', () => {
    const result = resolvePreferences(saved({ lowStimulus: true, sounds: true, reducedMotion: false }), context());
    expect(result).toMatchObject({ reducedMotion: true, sounds: false, lowStimulus: true });
  });

  it('follows the system when it asks for reduced motion', () => {
    expect(resolvePreferences(saved(), context({ systemReducedMotion: true })).reducedMotion).toBe(true);
    expect(resolvePreferences(saved(), context()).reducedMotion).toBe(false);
    expect(resolvePreferences(saved({ reducedMotion: true }), context()).reducedMotion).toBe(true);
  });

  it.each(['contrast-light', 'contrast-dark'] as const)('high contrast (%s) has no period tone', (theme) => {
    const result = resolvePreferences(saved({ theme }), context({ now: inSaoPaulo(20) }));
    expect(result).toMatchObject({ theme, period: 'night', periodTint: null });
  });

  it.each([
    [5, 'morning', 'light'],
    [12, 'afternoon', 'light'],
    [17, 'evening', 'light'],
    [19, 'night', 'dark'],
  ] as const)('turns exactly at %ih in the family time zone', (hour, period, theme) => {
    const before = resolvePreferences(saved(), context({ now: new Date(inSaoPaulo(hour).getTime() - 1) }));
    const at = resolvePreferences(saved(), context({ now: inSaoPaulo(hour) }));
    expect(before.period).not.toBe(period);
    expect(at).toMatchObject({ period, theme });
  });

  it('low stimulus locks the sound and motion settings for the child; without it nothing is locked', () => {
    expect(resolvePreferences(saved({ lowStimulus: true }), context()).locked).toEqual({ sounds: true, reducedMotion: true });
    expect(resolvePreferences(saved(), context()).locked).toEqual({ sounds: false, reducedMotion: false });
  });

  it('low stimulus never turns reading aloud off', () => {
    const result = resolvePreferences(saved({ lowStimulus: true, readAloud: true }), context());
    expect(result).toMatchObject({ sounds: false, readAloud: true });
  });

  it('reading aloud on shows the Listen button; off hides it (the flag the screens read)', () => {
    expect(resolvePreferences(saved({ readAloud: true }), context()).readAloud).toBe(true);
    expect(resolvePreferences(saved({ readAloud: false }), context()).readAloud).toBe(false);
  });

  it('the dyslexia font replaces the title and text families', () => {
    expect(resolvePreferences(saved({ dyslexiaFont: true }), context()).fontFamily).toBe('dyslexia');
  });

  it('level 4 puts the cards in one column; the other levels do not', () => {
    expect(resolvePreferences(saved({ fontScale: 4 }), context())).toMatchObject({ fontScale: 4, singleColumn: true });
    for (const fontScale of [1, 2, 3] as const) {
      expect(resolvePreferences(saved({ fontScale }), context()).singleColumn).toBe(false);
    }
  });

  it('guardians have no simple mode and no low stimulus: those support the child', () => {
    const result = resolvePreferences(
      { ...defaultPreferences('guardian'), simpleMode: true, lowStimulus: true },
      context({ mode: 'guardian' }),
    );
    expect(result).toMatchObject({
      simpleMode: false,
      lowStimulus: false,
      sounds: true,
      reducedMotion: false,
      locked: { sounds: false, reducedMotion: false },
    });
    expect(defaultPreferences('guardian').readAloud).toBe(false);
  });

  it('passes the size, font, reading aloud and simple mode through', () => {
    const result = resolvePreferences(
      saved({ fontScale: 4, dyslexiaFont: true, readAloud: false, simpleMode: true }),
      context(),
    );
    expect(result).toMatchObject({ fontScale: 4, fontFamily: 'dyslexia', readAloud: false, simpleMode: true });
    expect(resolvePreferences(saved(), context()).fontFamily).toBe('standard');
  });
});
