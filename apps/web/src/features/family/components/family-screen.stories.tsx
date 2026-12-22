import preview from '#.storybook/preview';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import { fakeInvite, type FakeBehavior } from '@/features/family/testing/fake-repositories';
import type { FamilyMember, Invite } from '@hackathon/core';
import { FamilyScreen } from './family-screen';

const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: 'guardian-1', displayName: 'Ana Souza', avatarColor: 'teal' },
  { kind: 'guardian', id: 'guardian-2', displayName: 'Bruno Souza', avatarColor: 'dusk' },
];

const INVITES: Invite[] = [
  fakeInvite({ id: 'a', invitedName: 'Carla Lima' }),
  fakeInvite({ id: 'e', invitedName: 'Davi Rocha', expiresAt: new Date(Date.now() - 3_600_000).toISOString() }),
];

const meta = preview.meta({
  title: 'Família/FamilyScreen',
  component: FamilyScreen,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/family' } } },
  decorators: [
    (Story, { parameters }) => (
      <FamilyProviders
        members={MEMBERS}
        invites={(parameters.invites as Invite[] | undefined) ?? INVITES}
        queries={(parameters.queries as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FamilyProviders>
    ),
  ],
});

export const WithInvites = meta.story({ name: 'Com convites' });
export const NoInvites = meta.story({ name: 'Sem convites', parameters: { invites: [] } });
export const Loading = meta.story({ name: 'Carregando', parameters: { queries: 'pending' } });
export const Failed = meta.story({
  name: 'Erro',
  parameters: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } },
});
export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } } });
