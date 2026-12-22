// Integration tests against the local Supabase.
import { afterAll, describe, expect, it } from 'vitest';
import {
  birthMonthYearsAgo,
  cleanup,
  expectFail,
  expectOk,
  signedInClient,
  trackFamily,
} from '../test-support';
import { SupabaseFamilyRepository } from './supabase-family-repository';

afterAll(cleanup);

describe('SupabaseFamilyRepository', () => {
  it('first access: null context, createFamily, then the context in camelCase', async () => {
    const { client } = await signedInClient('family');
    const repository = new SupabaseFamilyRepository(client);

    expect(expectOk(await repository.getMyContext())).toBeNull();
    const context = expectOk(
      await repository.createFamily({ familyName: 'Família Rocha', displayName: 'Ana Rocha', avatarColor: 'teal' }),
    );
    trackFamily(context.family.id);
    expect(context).toEqual({
      profile: { id: expect.any(String), kind: 'guardian', displayName: 'Ana Rocha', avatarColor: 'teal' },
      family: { id: expect.any(String), name: 'Família Rocha', timezone: 'America/Sao_Paulo' },
      mode: null,
    });
    expect(expectOk(await repository.getMyContext())).toEqual(context);
  });

  it('createFamily twice is a RuleError invalid_transition', async () => {
    const { client } = await signedInClient('twice');
    const repository = new SupabaseFamilyRepository(client);
    trackFamily(expectOk(await repository.createFamily({ familyName: 'Uma', displayName: 'Bia', avatarColor: 'gold' })).family.id);
    expect(
      expectFail(await repository.createFamily({ familyName: 'Outra', displayName: 'Bia', avatarColor: 'gold' })),
    ).toEqual({ kind: 'rule', code: 'invalid_transition' });
  });

  it('updates the family and the own profile, adds and updates a child, lists the members', async () => {
    const { client } = await signedInClient('members');
    const repository = new SupabaseFamilyRepository(client);
    const context = expectOk(
      await repository.createFamily({
        familyName: 'Família Dias',
        displayName: 'Caio',
        avatarColor: 'slate',
        timezone: 'America/Manaus',
      }),
    );
    trackFamily(context.family.id);
    expect(context.family.timezone).toBe('America/Manaus');

    expect(expectOk(await repository.updateFamily({ name: 'Família Dias Lima', timezone: 'America/Sao_Paulo' }))).toEqual({
      id: context.family.id,
      name: 'Família Dias Lima',
      timezone: 'America/Sao_Paulo',
    });
    expect(expectOk(await repository.updateMyProfile({ displayName: 'Caio Dias', avatarColor: 'plum' }))).toEqual({
      kind: 'guardian',
      id: context.profile.id,
      displayName: 'Caio Dias',
      avatarColor: 'plum',
    });

    const child = expectOk(
      await repository.addChild({ displayName: 'Lia', birthMonth: birthMonthYearsAgo(13), mode: 'teen', avatarColor: 'rose' }),
    );
    expect(child).toEqual({
      kind: 'child',
      id: expect.any(String),
      displayName: 'Lia',
      avatarColor: 'rose',
      mode: 'teen',
      birthMonth: birthMonthYearsAgo(13),
      autoReleaseConfirmation: false,
      paired: false,
    });

    const updated = expectOk(
      await repository.updateChild({
        childId: child.id,
        displayName: 'Lia Dias',
        birthMonth: birthMonthYearsAgo(13),
        avatarColor: 'dusk',
        autoReleaseConfirmation: true,
      }),
    );
    expect(updated).toMatchObject({ displayName: 'Lia Dias', avatarColor: 'dusk', autoReleaseConfirmation: true, mode: 'teen' });

    expect(expectOk(await repository.listMembers())).toEqual([
      { kind: 'guardian', id: context.profile.id, displayName: 'Caio Dias', avatarColor: 'plum' },
      updated,
    ]);
  });

  it('a rule error from addChild (age out of range) is invalid_input', async () => {
    const { client } = await signedInClient('young');
    const repository = new SupabaseFamilyRepository(client);
    trackFamily(expectOk(await repository.createFamily({ familyName: 'Família', displayName: 'Rui', avatarColor: 'forest' })).family.id);
    expect(
      expectFail(await repository.addChild({ displayName: 'Bebê', birthMonth: birthMonthYearsAgo(2), mode: 'child', avatarColor: 'gold' })),
    ).toEqual({ kind: 'rule', code: 'invalid_input' });
  });

  it('updateChild of another family is not_found', async () => {
    const owner = new SupabaseFamilyRepository((await signedInClient('owner')).client);
    trackFamily(expectOk(await owner.createFamily({ familyName: 'A', displayName: 'Ana', avatarColor: 'teal' })).family.id);
    const child = expectOk(await owner.addChild({ displayName: 'Téo', birthMonth: birthMonthYearsAgo(7), mode: 'child', avatarColor: 'gold' }));

    const stranger = new SupabaseFamilyRepository((await signedInClient('stranger')).client);
    trackFamily(expectOk(await stranger.createFamily({ familyName: 'B', displayName: 'Rui', avatarColor: 'teal' })).family.id);
    expect(
      expectFail(
        await stranger.updateChild({
          childId: child.id,
          displayName: 'Outro',
          birthMonth: birthMonthYearsAgo(7),
          avatarColor: 'gold',
          autoReleaseConfirmation: false,
        }),
      ),
    ).toEqual({ kind: 'rule', code: 'not_found' });
  });
});
