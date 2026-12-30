import { describe, expect, it } from 'vitest';
import type { MyContext } from '../family/family-repository';
import { PARENTS_AREA_LIMITS, parentsAreaAccess, parentsAreaTimeout } from './parents-area';

const luisa: MyContext = {
  profile: { id: 'child-1', kind: 'child', displayName: 'Luísa Souza', avatarColor: 'gold' },
  family: { id: 'family-1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: 'child',
};
const guardianOf = (familyId: string): MyContext => ({
  profile: { id: 'guardian-1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: familyId, name: 'Família', timezone: 'America/Sao_Paulo' },
  mode: null,
});

describe('parentsAreaAccess', () => {
  it('only a guardian of the child’s own family enters', () => {
    expect(parentsAreaAccess(luisa, guardianOf('family-1'))).toBe('allowed');
    expect(parentsAreaAccess(luisa, guardianOf('family-2'))).toBe('other_family');
  });

  it('an account without a family, or a child’s profile, is no_family', () => {
    expect(parentsAreaAccess(luisa, null)).toBe('no_family');
    expect(parentsAreaAccess(luisa, { ...luisa, profile: { ...luisa.profile, id: 'child-2' } })).toBe('no_family');
  });
});

describe('parentsAreaTimeout', () => {
  const start = 1_000_000;
  it('goes on while touched and in the foreground', () => {
    expect(parentsAreaTimeout({ now: start + PARENTS_AREA_LIMITS.idleMs - 1, lastTouchAt: start, backgroundSince: null })).toBeNull();
  });

  it('ends after 10 minutes without a touch', () => {
    expect(PARENTS_AREA_LIMITS.idleMs).toBe(600_000);
    expect(parentsAreaTimeout({ now: start + 600_000, lastTouchAt: start, backgroundSince: null })).toBe('idle');
  });

  it('ends after more than 1 minute in the background; exactly 1 minute still goes on', () => {
    expect(PARENTS_AREA_LIMITS.backgroundMs).toBe(60_000);
    expect(parentsAreaTimeout({ now: start + 60_000, lastTouchAt: start, backgroundSince: start })).toBeNull();
    expect(parentsAreaTimeout({ now: start + 60_001, lastTouchAt: start, backgroundSince: start })).toBe('background');
  });

  it('the background is said first when both apply', () => {
    expect(parentsAreaTimeout({ now: start + 700_000, lastTouchAt: start, backgroundSince: start })).toBe('background');
  });
});
