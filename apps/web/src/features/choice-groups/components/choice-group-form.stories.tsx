import preview from '#.storybook/preview';
import { expect, within } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, FAKE_SKILLS, fakeTask } from '@/testing/fake-repositories';
import { catalogOption, existingOption, newChoiceGroupState, type ChoiceGroupFormState } from '@/features/choice-groups/lib/choice-group-form-state';
import { CATALOG_ITEMS } from '@/features/tasks/catalog/catalog-items';
import { ChoiceGroupForm } from './choice-group-form';

const text = messages.choiceGroups;
const TOWELS = fakeTask({ id: 'towels', title: 'Dobrar as toalhas', icon: 'shirt', category: 'home', crystals: 4 });
const TASKS = [TOWELS, fakeTask({ id: 'bed', title: 'Arrumar a cama', icon: 'bed', category: 'home' })];
const plant = CATALOG_ITEMS.find((item) => item.key === 'waterPlant')!;

const FILLED: ChoiceGroupFormState = {
  ...newChoiceGroupState(FAKE_CHILD.id),
  kind: 'one_of_three',
  title: 'Ajudar em casa no sábado',
  daysOfWeek: [6],
  timeOfDay: '10:00',
  options: [catalogOption(plant, FAKE_CHILD.id, FAKE_SKILLS), existingOption(TOWELS)],
};

const meta = preview.meta({
  title: 'Tarefas/ChoiceGroupForm',
  component: ChoiceGroupForm,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/tasks/new', query: {} } } },
  args: {
    familyChildren: [FAKE_CHILD],
    initial: newChoiceGroupState(FAKE_CHILD.id),
    tasks: TASKS,
    skills: FAKE_SKILLS,
    timeZone: 'America/Sao_Paulo',
    askChild: false,
  },
  decorators: [
    (Story) => (
      <FakeProviders tasks={TASKS}>
        <Story />
      </FakeProviders>
    ),
  ],
});

export const Empty = meta.story({
  name: 'Novo, vazio',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: text.create }));
    const summary = await canvas.findByRole('alert');
    await expect(within(summary).getByText(text.errors.kind_required)).toBeVisible();
    await expect(within(summary).getByText(text.errors.too_few_options(2))).toBeVisible();
    // The focus goes to the first field with an error: the kind.
    await expect(canvas.getByRole('radio', { name: new RegExp(text.kinds.order.label) })).toHaveFocus();
  },
});

export const Filled = meta.story({
  name: 'Escolha 1 de 3, preenchido',
  args: { initial: FILLED },
  play: async ({ canvas }) => {
    const items = within(canvas.getByRole('group', { name: text.options.legend })).getAllByRole('listitem');
    await expect(items).toHaveLength(2);
    await expect(items[0]).toHaveTextContent('Regar a planta');
    await expect(canvas.getByRole('button', { name: text.options.moveUp('Regar a planta') })).toBeDisabled();
  },
});

export const Full = meta.story({
  name: 'Três tarefas, o máximo',
  args: { initial: { ...FILLED, kind: 'order', options: [...FILLED.options, existingOption(TASKS[1]!)] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(text.options.full(3))).toBeVisible();
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <ChoiceGroupForm {...args} initial={FILLED} />
    </ThemeMatrix>
  ),
});
