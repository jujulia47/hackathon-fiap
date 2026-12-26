import { addDays, type ConfirmationItem, type FamilyMember, type OccurrenceListItem, type OccurrenceStatus, type TaskListItem } from '@hackathon/core';
import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { familyWeek } from '@/features/dashboard/lib/family-week';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FAKE_SECOND_CHILD,
  fakeConfirmation,
  fakeOccurrence,
  fakeTask,
  type FakeBehavior,
} from '@/testing/fake-repositories';
import { DashboardScreen } from './dashboard-screen';

const text = messages.dashboard;
const GUARDIAN: FamilyMember = { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' };
const MEMBERS: FamilyMember[] = [GUARDIAN, FAKE_CHILD, FAKE_SECOND_CHILD];

// The stories run on the real date: the week is the current one of the family, built when they load.
const { today, start } = familyWeek(FAKE_CONTEXT.family.timezone);
const joao = { childId: FAKE_SECOND_CHILD.id, child: { displayName: FAKE_SECOND_CHILD.displayName, avatarColor: FAKE_SECOND_CHILD.avatarColor } };

const TASKS: TaskListItem[] = [
  fakeTask({ id: 't1', title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', timeOfDay: '07:30' }),
  fakeTask({ id: 't2', title: 'Ler 10 minutos', icon: 'book', category: 'school', daysOfWeek: [1, 3, 5], timeOfDay: '19:00' }),
  fakeTask({ id: 't3', title: 'Arrumar o quarto', icon: 'broom', category: 'home', daysOfWeek: [6], timeOfDay: '10:00', ...joao }),
];

/** The recorded occurrences of the week up to today: a mix of every summary group. */
function recordedWeek(): OccurrenceListItem[] {
  const statuses: OccurrenceStatus[] = ['done', 'not_done', 'done', 'awaiting_confirmation', 'in_progress', 'done', 'todo'];
  const items: OccurrenceListItem[] = [];
  for (let index = 0, day = start; day <= today; index += 1, day = addDays(day, 1)) {
    items.push(
      fakeOccurrence({
        id: `brush-${day}`,
        day,
        scheduledAt: `${day}T10:30:00Z`,
        status: statuses[index] ?? 'todo',
        task: { title: 'Escovar os dentes', icon: 'tooth', category: 'self_care', stepCount: 0 },
      }),
      fakeOccurrence({
        id: `room-${day}`,
        childId: FAKE_SECOND_CHILD.id,
        day,
        scheduledAt: `${day}T13:00:00Z`,
        status: day === today ? 'todo' : 'done',
        task: { title: 'Arrumar o quarto', icon: 'broom', category: 'home', stepCount: 0 },
      }),
    );
  }
  return items;
}

const meta = preview.meta({
  title: 'Painel/DashboardScreen',
  component: DashboardScreen,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/dashboard', query: {} } } },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders
        members={(parameters.members as FamilyMember[] | undefined) ?? MEMBERS}
        tasks={TASKS}
        occurrences={recordedWeek()}
        queries={(parameters.queries as FakeBehavior | undefined) ?? 'ok'}
        confirmations={(parameters.confirmations as ConfirmationItem[] | undefined) ?? []}
      >
        <Story />
      </FakeProviders>
    ),
  ],
});

export const AllChildren = meta.story({
  name: 'Esta semana, todos os filhos',
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { level: 3, name: text.summaryTitle })).toBeVisible();
    await expect(canvas.getByText(text.today)).toBeVisible();
  },
});

export const OneChild = meta.story({
  name: 'Esta semana, um filho',
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/dashboard', query: { child: FAKE_CHILD.id } } } },
});

export const NextWeek = meta.story({
  name: 'Próxima semana, planejada',
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/dashboard', query: { week: addDays(start, 7) } } },
  },
  play: async ({ canvas }) => {
    await expect((await canvas.findAllByText(text.planned)).length).toBeGreaterThan(0);
  },
});

export const Mobile = meta.story({ name: 'Celular', globals: { viewport: { value: 'mobile1' } } });

export const NoChildren = meta.story({ name: 'Sem filhos', parameters: { members: [GUARDIAN] } });

export const Loading = meta.story({ name: 'Carregando', parameters: { queries: 'pending' } });

export const Failed = meta.story({
  name: 'Erro',
  parameters: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } },
});

export const WithConfirmations = meta.story({
  name: 'Com confirmações esperando',
  parameters: { confirmations: [fakeConfirmation({ id: 'c1' }), fakeConfirmation({ id: 'c2' }), fakeConfirmation({ id: 'c3' })] },
  play: async ({ canvas }) => {
    // The number of the whole family's queue: a CountBadge for the eye, said in words to screen readers.
    await expect(await canvas.findByRole('heading', { level: 3, name: text.summaryTitle })).toBeVisible();
    const link = await canvas.findByRole('link', { name: new RegExp(`^${text.seeConfirmations}.*${text.awaitingCount(3)}$`) });
    await expect(link).toHaveAttribute('href', '/confirmations');
  },
});
