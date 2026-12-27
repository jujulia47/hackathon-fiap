import { ok, type ConfirmationItem, type ConfirmationOutcome, type FamilyMember } from '@hackathon/core';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { ToastProvider } from '@/components/ui/toast';
import { makeStore, StoreProvider, useFamilyLiveQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import {
  FAKE_CHILD,
  FAKE_CONTEXT,
  FakeFamilyLive,
  fakeConfirmation,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { ConfirmationsScreen } from './confirmations-screen';

const text = messages.confirmations;
const NOW = new Date('2026-12-22T23:00:00Z');
const MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' },
  { kind: 'guardian', id: 'guardian-2', displayName: 'Bruno', avatarColor: 'gold' },
  FAKE_CHILD,
];
const BACKPACK = fakeConfirmation({ id: 'backpack', awaitingConfirmationSince: '2026-12-22T21:00:00Z' });
const TEETH = fakeConfirmation({
  id: 'teeth',
  awaitingConfirmationSince: '2026-12-22T21:30:00Z',
  task: { title: 'Escovar os dentes', icon: 'toothbrush', category: 'self_care', stepCount: 0 },
});
const PLANT = fakeConfirmation({
  id: 'plant',
  awaitingConfirmationSince: '2026-12-22T22:00:00Z',
  task: { title: 'Regar a planta', icon: 'plant', category: 'home', stepCount: 0 },
});

/** The shell's subscription to the family's channel (LiveAppShell). */
function Channel() {
  useFamilyLiveQuery(FAKE_CONTEXT.family.id);
  return null;
}

/** The queue as the database has it now: the test takes items out "elsewhere". */
function renderLiveScreen(options: FakeOptions = {}) {
  const live = new FakeFamilyLive();
  let queue: ConfirmationItem[] = [BACKPACK, TEETH, PLANT];
  const outcomes: Record<string, ConfirmationOutcome> = {};
  const repositories = fakeRepositories({
    members: MEMBERS,
    live,
    outcomes,
    listAwaitingConfirmation: async () => ok([...queue]),
    ...options,
  });
  const store = makeStore(() => repositories);
  render(
    <ToastProvider>
      <StoreProvider store={store}>
        <Channel />
        <ConfirmationsScreen now={NOW} />
      </StoreProvider>
    </ToastProvider>,
  );
  /** Someone else settles items: they leave the queue, and the channel says the occurrences changed. */
  const settleElsewhere = (changes: ConfirmationOutcome[]) => {
    for (const change of changes) outcomes[change.occurrenceId] = change;
    queue = queue.filter((item) => !changes.some((change) => change.occurrenceId === item.id));
    live.emit('occurrences');
  };
  return { settleElsewhere };
}

// Without the app's CSS here, the screen-reader-only part joins the visible word without a space.
const confirmName = (title: string) => new RegExp(`^${text.confirm}\\s?${title}$`);
const confirmButton = (title: string) => screen.getByRole('button', { name: confirmName(title) });

describe('ConfirmationsScreen, live (B4-2)', () => {
  it('Bruno confirms the item I am on: it leaves, the reason is said, and the focus goes to the next one', async () => {
    const { settleElsewhere } = renderLiveScreen();
    await screen.findByRole('checkbox', { name: 'Arrumar a mochila' });
    confirmButton('Arrumar a mochila').focus();

    settleElsewhere([{ occurrenceId: 'backpack', status: 'done', approvedBy: 'guardian-2' }]);

    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Arrumar a mochila' })).toBeNull());
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text.left.approvedBy('Bruno', 'Arrumar a mochila')));
    expect(confirmButton('Escovar os dentes')).toHaveFocus();
  });

  it('says the 24h approval and my other tab; the focus stays where it was when it was elsewhere', async () => {
    const { settleElsewhere } = renderLiveScreen();
    await screen.findByRole('checkbox', { name: 'Regar a planta' });
    confirmButton('Regar a planta').focus();

    settleElsewhere([
      { occurrenceId: 'backpack', status: 'done', approvedBy: null },
      { occurrenceId: 'teeth', status: 'done', approvedBy: FAKE_CONTEXT.profile.id },
    ]);

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        `${text.left.autoApproved('Arrumar a mochila')} ${text.left.approvedByMe('Escovar os dentes')}`,
      ),
    );
    expect(confirmButton('Regar a planta')).toHaveFocus();
  });

  it('the last item leaves: the focus goes to the title, and a revision says the child', async () => {
    const { settleElsewhere } = renderLiveScreen();
    await screen.findByRole('checkbox', { name: 'Regar a planta' });
    settleElsewhere([
      { occurrenceId: 'backpack', status: 'done', approvedBy: 'guardian-2' },
      { occurrenceId: 'teeth', status: 'done', approvedBy: 'guardian-2' },
    ]);
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Escovar os dentes' })).toBeNull());
    confirmButton('Regar a planta').focus();

    settleElsewhere([{ occurrenceId: 'plant', status: 'in_review', approvedBy: null }]);

    expect(await screen.findByText(text.left.revisionRequested('Regar a planta', FAKE_CHILD.displayName))).toBeVisible();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: text.title })).toHaveFocus());
  });

  it('what I confirm here is not said twice', async () => {
    renderLiveScreen({ listAwaitingConfirmation: undefined, confirmations: [BACKPACK, TEETH] });
    await userEvent.click(await screen.findByRole('button', { name: confirmName('Arrumar a mochila') }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text.result.approvedOne('Arrumar a mochila')));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.getByRole('status')).not.toHaveTextContent(text.left.approvedByMe('Arrumar a mochila'));
  });
});
