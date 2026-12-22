import preview from '#.storybook/preview';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import { FAKE_CHILD, type FakeBehavior } from '@/features/family/testing/fake-repositories';
import type { FamilyMember } from '@hackathon/core';
import { ChildrenList } from './children-list';

const MEMBERS: FamilyMember[] = [
  FAKE_CHILD,
  { ...FAKE_CHILD, id: 'child-2', displayName: 'Caio Souza', avatarColor: 'plum', mode: 'teen', birthMonth: '2013-05-01' },
];

const meta = preview.meta({
  title: 'Família/ChildrenList',
  component: ChildrenList,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/children' } } },
  decorators: [
    (Story, { parameters }) => (
      <FamilyProviders
        members={(parameters.members as FamilyMember[] | undefined) ?? MEMBERS}
        queries={(parameters.queries as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FamilyProviders>
    ),
  ],
});

export const WithChildren = meta.story({ name: 'Com filhos' });
export const Empty = meta.story({ name: 'Vazio', parameters: { members: [] } });
export const Loading = meta.story({ name: 'Carregando', parameters: { queries: 'pending' } });
export const Failed = meta.story({
  name: 'Erro',
  parameters: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } },
});
export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } } });

