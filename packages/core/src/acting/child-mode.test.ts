import { describe, expect, it } from 'vitest';
import type { ChildMember, FamilyMember, MyContext } from '../family/family-repository';
import { childModeContext, childModeExits, childrenToActAs } from './child-mode';

const guardian: MyContext = {
  profile: { id: 'guardian-1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: 'family-1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: null,
};

const child = (id: string, displayName: string, mode: ChildMember['mode'] = 'child'): ChildMember => ({
  kind: 'child',
  id,
  displayName,
  avatarColor: 'gold',
  mode,
  birthMonth: '2017-03-01',
  autoReleaseConfirmation: false,
  paired: true,
});

describe('childModeExits', () => {
  it('biometrics first when the phone has them registered; the password always', () => {
    expect(childModeExits({ hardware: true, enrolled: true })).toEqual(['biometrics', 'password']);
  });

  it('without registered biometrics (or without the sensor), only the password', () => {
    expect(childModeExits({ hardware: true, enrolled: false })).toEqual(['password']);
    expect(childModeExits({ hardware: false, enrolled: false })).toEqual(['password']);
    expect(childModeExits({ hardware: false, enrolled: true })).toEqual(['password']);
  });
});

describe('childModeContext', () => {
  it("the child's profile and mode, in the guardian's family", () => {
    expect(childModeContext(guardian, child('child-2', 'Caio Souza', 'teen'))).toEqual({
      profile: { id: 'child-2', kind: 'child', displayName: 'Caio Souza', avatarColor: 'gold' },
      family: guardian.family,
      mode: 'teen',
    });
  });
});

describe('childrenToActAs', () => {
  it('only the children, by name', () => {
    const members: FamilyMember[] = [
      child('c-3', 'Pedro'),
      { kind: 'guardian', id: 'g-1', displayName: 'Ana', avatarColor: 'teal' },
      child('c-1', 'Luísa'),
      child('c-2', 'Ágata'),
    ];
    expect(childrenToActAs(members).map((member) => member.displayName)).toEqual(['Ágata', 'Luísa', 'Pedro']);
  });
});
