import type { FamilyMember, OpenHelpRequest, SystemNoticeEntry } from '@hackathon/core';
import preview from '#.storybook/preview';
import { expect, waitFor, within } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeHelpRequest,
  fakeNotice,
  type FakeBehavior,
} from '@/testing/fake-repositories';
import { AlertsScreen } from './alerts-screen';

const text = messages.alerts;
// Sample alerts of the stories (not screens of the app). "Now" is fixed.
const NOW = new Date('2026-12-26T21:00:00Z');
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  { ...FAKE_CHILD, displayName: 'Luísa' },
  { ...FAKE_SECOND_CHILD, displayName: 'João' },
];

const HELP: OpenHelpRequest[] = [
  fakeHelpRequest({ id: 'help-backpack', createdAt: '2026-12-26T20:48:00Z' }),
  fakeHelpRequest({
    id: 'help-toys',
    childId: FAKE_SECOND_CHILD.id,
    stepPosition: 2,
    createdAt: '2026-12-26T20:30:00Z',
    task: { title: 'Guardar os brinquedos', icon: 'ball', category: 'home' },
  }),
];
const NOTICES: SystemNoticeEntry[] = [
  fakeNotice({ id: 'notice-approved', seq: 4, createdAt: '2026-12-26T19:00:00Z' }),
  fakeNotice({
    id: 'notice-expired',
    seq: 3,
    action: 'expire',
    childId: FAKE_SECOND_CHILD.id,
    createdAt: '2026-12-26T03:00:00Z',
    task: { id: 'task-2', title: 'Ler um capítulo' },
  }),
  // A kind of a later block: the center leaves it out.
  fakeNotice({ id: 'notice-later', seq: 2, action: 'level_up', entity: 'skill' }),
  fakeNotice({ id: 'notice-device', seq: 1, action: 'revoke_inactive_device', entity: 'device', task: null, read: true, createdAt: '2026-12-24T03:00:00Z' }),
];

const meta = preview.meta({
  title: 'Alertas/AlertsScreen',
  component: AlertsScreen,
  args: { now: NOW },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/alerts', query: {} } } },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders
        members={MEMBERS}
        helpRequests={(parameters.help as OpenHelpRequest[] | undefined) ?? HELP}
        notices={(parameters.notices as SystemNoticeEntry[] | undefined) ?? NOTICES}
        queries={(parameters.queries as FakeBehavior | undefined) ?? 'ok'}
        mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}
      >
        <Story />
      </FakeProviders>
    ),
  ],
});

export const WithAlerts = meta.story({
  name: 'Com alertas',
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Luísa pediu ajuda em Arrumar a mochila')).toBeVisible();
    await expect(canvas.getByText('João pediu ajuda em Guardar os brinquedos')).toBeVisible();
    await expect(canvas.getByText(text.help.step(2))).toBeVisible();
    await expect(canvas.getByText('há 12 minutos')).toHaveAttribute('datetime', '2026-12-26T20:48:00Z');
    // Newest first; the kind of a later block is left out.
    const notices = within(canvas.getByRole('region', { name: text.system.title })).getAllByRole('listitem');
    await expect(notices).toHaveLength(3);
    await expect(notices[0]).toHaveTextContent('Arrumar a mochila de Luísa foi confirmada automaticamente depois de 24 horas.');
    await expect(notices[0]).toHaveTextContent(text.system.unread);
    await expect(notices[2]).toHaveTextContent(text.system.read);
  },
});

export const Attend = meta.story({
  name: 'Marcar como atendido',
  play: async ({ canvas, userEvent }) => {
    const button = await canvas.findByRole('button', {
      name: `${text.help.attend} ${text.help.attendTarget('Luísa', 'Arrumar a mochila')}`,
    });
    await userEvent.click(button);
    await expect(await canvas.findByRole('status')).toHaveTextContent(text.help.attended('Luísa'));
    await waitFor(() => expect(canvas.queryByText('Luísa pediu ajuda em Arrumar a mochila')).toBeNull());
    // The focus goes to the next request's button.
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: `${text.help.attend} ${text.help.attendTarget('João', 'Guardar os brinquedos')}` })).toHaveFocus(),
    );
  },
});

export const MarkAllRead = meta.story({
  name: 'Marcar todas como lidas',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole('button', { name: text.system.markAllRead }));
    await expect(await canvas.findByRole('status')).toHaveTextContent(text.system.markedAll);
    await waitFor(() => expect(canvas.queryByRole('button', { name: text.system.markAllRead })).toBeNull());
    await expect(canvas.getByRole('heading', { name: text.system.title })).toHaveFocus();
    await expect(canvas.queryByText(text.system.unread)).toBeNull();
  },
});

export const MarkOneRead = meta.story({
  name: 'Marcar uma como lida',
  play: async ({ canvas, userEvent }) => {
    const buttons = await canvas.findAllByRole('button', { name: new RegExp(`^${text.system.markRead}`) });
    await expect(buttons).toHaveLength(2);
    await userEvent.click(buttons[0]!);
    await waitFor(() => expect(canvas.getAllByRole('button', { name: new RegExp(`^${text.system.markRead}`) })).toHaveLength(1));
    await waitFor(() => expect(canvas.getByRole('button', { name: new RegExp(`^${text.system.markRead}`) })).toHaveFocus());
  },
});

export const AttendFailed = meta.story({
  name: 'Erro ao marcar como atendido',
  parameters: { mutations: { error: { kind: 'infrastructure', cause: 'offline' } } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click((await canvas.findAllByRole('button', { name: new RegExp(`^${text.help.attend}`) }))[0]!);
    // An error never goes to a Toast: it stays on the page, and the request stays open.
    await expect(await canvas.findByRole('alert')).toHaveTextContent(messages.errors.infrastructure);
    await expect(canvas.getByText('Luísa pediu ajuda em Arrumar a mochila')).toBeVisible();
  },
});

export const OnlyNotices = meta.story({ name: 'Sem pedidos de ajuda', parameters: { help: [] } });

export const Empty = meta.story({
  name: 'Vazia, nos 4 temas',
  parameters: { help: [], notices: [] },
  render: (args) => (
    <ThemeMatrix>
      <AlertsScreen {...args} />
    </ThemeMatrix>
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findAllByRole('heading', { name: text.emptyTitle })).toHaveLength(4);
  },
});

export const Loading = meta.story({
  name: 'Carregando, nos 4 temas',
  parameters: { queries: 'pending' },
  render: (args) => (
    <ThemeMatrix>
      <AlertsScreen {...args} />
    </ThemeMatrix>
  ),
});

export const Failed = meta.story({
  name: 'Erro ao carregar, nos 4 temas',
  parameters: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } },
  render: (args) => (
    <ThemeMatrix>
      <AlertsScreen {...args} />
    </ThemeMatrix>
  ),
  play: async ({ canvas }) => {
    await expect(await canvas.findAllByRole('heading', { name: text.loadError })).toHaveLength(4);
  },
});

export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } } });
