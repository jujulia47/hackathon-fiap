import preview from '#.storybook/preview';
import { expect, fn, waitFor } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { fakeOccurrence, type FakeBehavior } from '@/testing/fake-repositories';
import { RescheduleDialog } from './reschedule-dialog';

const text = messages.reschedule;
const CHILD = 'Luísa';
// 22/12 at 10h02 in São Paulo; the task was for 8h.
const NOW = new Date('2026-12-22T13:02:00Z');
const OCCURRENCE = fakeOccurrence({ id: 'occurrence-today', day: '2026-12-22', scheduledAt: '2026-12-22T11:00:00Z' });

const meta = preview.meta({
  title: 'Adiar/RescheduleDialog',
  component: RescheduleDialog,
  args: {
    occurrence: OCCURRENCE,
    childName: CHILD,
    timeZone: 'America/Sao_Paulo',
    now: NOW,
    onClose: fn(),
    onDone: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders occurrences={[OCCURRENCE]} mutations={(parameters.mutations as FakeBehavior | undefined) ?? 'ok'}>
        <Story />
      </FakeProviders>
    ),
  ],
});

export const Suggestions = meta.story({
  name: 'Sugestões da manhã',
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByText(text.description('Arrumar a mochila', CHILD, '08:00'))).toBeVisible();
    for (const [kind, time] of [
      ['in_15', '10:20'],
      ['in_30', '10:35'],
      ['in_60', '11:05'],
      ['after_lunch', '13:30'],
    ] as const) {
      await expect(canvas.getByRole('radio', { name: text.option(text.suggestions[kind], time) })).toBeInTheDocument();
    }
    // Nothing chosen: the group says what to do, and nothing is sent.
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByText(text.errors.choose)).toBeVisible();
    await expect(args.onDone).not.toHaveBeenCalled();

    await userEvent.click(canvas.getByText(text.option(text.suggestions.after_lunch, '13:30')));
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await waitFor(() => expect(args.onDone).toHaveBeenCalledWith(OCCURRENCE, '2026-12-22T16:30:00.000Z'));
  },
});

export const OtherTime = meta.story({
  name: 'Outro horário',
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText(text.other));
    const field = await canvas.findByLabelText(text.otherLabel);
    await expect(field).toHaveAccessibleDescription(new RegExp(text.otherHint('10:05', '23:55')));
    await userEvent.type(field, '09:00');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(field).toHaveAccessibleDescription(new RegExp(text.errors.past));
    await expect(args.onDone).not.toHaveBeenCalled();

    await userEvent.clear(field);
    await userEvent.type(field, '17:45');
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await waitFor(() => expect(args.onDone).toHaveBeenCalledWith(OCCURRENCE, '2026-12-22T20:45:00.000Z'));
  },
});

export const NoTimeLeft = meta.story({
  name: 'Sem horário no dia',
  args: { now: new Date('2026-12-23T02:56:00Z') },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(text.noTimeLeft)).toBeVisible();
    await expect(canvas.queryByRole('button', { name: text.submit })).not.toBeInTheDocument();
  },
});

export const Failed = meta.story({
  name: 'Erro ao mudar',
  parameters: { mutations: { error: { kind: 'rule', code: 'postpone_time_invalid' } } },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByText(text.option(text.suggestions.in_15, '10:20')));
    await userEvent.click(canvas.getByRole('button', { name: text.submit }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent(messages.errors.rule.postpone_time_invalid);
    // The choice stays, to try another.
    await expect(canvas.getByRole('radio', { name: text.option(text.suggestions.in_15, '10:20') })).toBeChecked();
    await expect(args.onDone).not.toHaveBeenCalled();
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: (args) => (
    <ThemeMatrix>
      <RescheduleDialog {...args} modal={false} />
    </ThemeMatrix>
  ),
});
