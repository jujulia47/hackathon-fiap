import { ruleError } from '@hackathon/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import { fakeInvite, type FakeOptions } from '@/features/family/testing/fake-repositories';
import { FamilyScreen } from './family-screen';

const text = messages.family;
const dialogText = messages.inviteDialog;

function renderScreen(options: FakeOptions = {}) {
  return render(
    <FamilyProviders {...options}>
      <FamilyScreen />
    </FamilyProviders>,
  );
}

const openDialog = () => screen.getByRole('dialog');

// The empty state's button: there is another one next to the title, with the same name.
const inviteButton = async () =>
  within(await screen.findByRole('region', { name: text.invitesTitle })).getByRole('button', { name: text.invite });

afterEach(() => vi.restoreAllMocks());

describe('FamilyScreen', () => {
  it('lists the guardians with "(você)" and only the active and expired invites', async () => {
    renderScreen({
      invites: [
        fakeInvite({ id: 'a', invitedName: 'Bruno' }),
        fakeInvite({ id: 'e', invitedName: 'Carla', expiresAt: new Date(Date.now() - 3_600_000).toISOString() }),
        fakeInvite({ id: 'c', invitedName: 'Dora', canceledAt: new Date().toISOString() }),
        fakeInvite({ id: 'x', invitedName: 'Edu', acceptedAt: new Date().toISOString() }),
      ],
    });
    const guardians = await screen.findByRole('region', { name: text.guardiansTitle });
    expect(guardians).toHaveTextContent(`Ana Souza ${text.you}`);

    const invites = screen.getByRole('region', { name: text.invitesTitle });
    const items = within(invites).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Bruno');
    expect(items[0]).toHaveTextContent(text.inviteStatus.active);
    // "Now" is rounded to the minute, so 47 hours left may read 48.
    expect(items[0]!.textContent).toMatch(new RegExp(`${text.expiresIn(47)}|${text.expiresIn(48)}`));
    expect(items[1]).toHaveTextContent('Carla');
    expect(items[1]).toHaveTextContent(text.inviteStatus.expired);
    expect(within(items[1]!).queryByRole('button')).toBeNull();
  });

  it('shows the empty state with the invite action', async () => {
    renderScreen();
    const invites = await screen.findByRole('region', { name: text.invitesTitle });
    expect(within(invites).getByRole('heading', { name: text.invitesEmptyTitle })).toBeVisible();
    await userEvent.click(within(invites).getByRole('button', { name: text.invite }));
    expect(openDialog()).toHaveAccessibleName(dialogText.title);
  });

  it('cancels an invite after a destructive confirmation, with a toast', async () => {
    renderScreen({ invites: [fakeInvite({ invitedName: 'Bruno' })] });
    await userEvent.click(await screen.findByRole('button', { name: text.cancelInviteOf('Bruno') }));
    const dialog = openDialog();
    expect(dialog).toHaveAccessibleName(text.cancelTitle('Bruno'));
    // A destructive confirmation starts on "Manter convite".
    expect(within(dialog).getByRole('button', { name: text.keepInvite })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole('button', { name: text.cancelInvite }));
    expect(await screen.findByText(text.canceled)).toBeVisible();
    await waitFor(() => expect(screen.getByRole('heading', { name: text.invitesEmptyTitle })).toBeVisible());
    await waitFor(() => expect(screen.getByRole('heading', { name: text.invitesTitle })).toHaveFocus());
  });
});

describe('InviteDialog', () => {
  async function createInvite(name = '  Bruno   Souza ') {
    await userEvent.click(await inviteButton());
    const dialog = openDialog();
    await userEvent.type(within(dialog).getByRole('textbox', { name: dialogText.name }), name);
    await userEvent.click(within(dialog).getByRole('button', { name: dialogText.submit }));
    return dialog;
  }

  it('trims the name, shows the code once with the link, and forgets it on close', async () => {
    const calls = vi.fn();
    renderScreen({ onCall: calls });
    const dialog = await createInvite();
    expect(calls).toHaveBeenCalledWith('createInvite', 'Bruno Souza');
    expect(await within(dialog).findByText('ABCD-2345')).toBeVisible();
    expect(dialog).toHaveAccessibleName(dialogText.createdTitle('Bruno Souza'));
    expect(within(dialog).getByRole('textbox', { name: dialogText.link })).toHaveValue(
      `${window.location.origin}/invite#code=ABCD2345`,
    );
    expect(dialog).toHaveTextContent(dialogText.onceWarning);

    await userEvent.click(within(dialog).getByRole('button', { name: dialogText.done }));
    await waitFor(() => expect(screen.queryByText('ABCD-2345')).toBeNull());
    // The new invite fills the list, so only the button next to the title is left.
    await userEvent.click(screen.getByRole('button', { name: text.invite }));
    expect(openDialog()).toHaveAccessibleName(dialogText.title);
    expect(screen.queryByText('ABCD-2345')).toBeNull();
  });

  it('copies with the Clipboard API, with a toast and a message for screen readers', async () => {
    const writeText = vi.fn(async () => {});
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ writeText } as unknown as Clipboard);
    renderScreen();
    const dialog = await createInvite('Bruno');
    await userEvent.click(await within(dialog).findByRole('button', { name: dialogText.copyLink }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite#code=ABCD2345`);
    expect(within(dialog).getByRole('status')).toHaveTextContent(dialogText.linkCopied);
    await userEvent.click(within(dialog).getByRole('button', { name: dialogText.copyCode }));
    expect(writeText).toHaveBeenLastCalledWith('ABCD-2345');
    expect(within(dialog).getByRole('status')).toHaveTextContent(dialogText.codeCopied);
  });

  it('without the Clipboard API, selects the text and asks to copy it', async () => {
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({
      writeText: vi.fn(async () => Promise.reject(new DOMException('denied', 'NotAllowedError'))),
    } as unknown as Clipboard);
    renderScreen();
    const dialog = await createInvite('Bruno');
    await userEvent.click(await within(dialog).findByRole('button', { name: dialogText.copyCode }));
    expect(within(dialog).getByRole('status')).toHaveTextContent(dialogText.copyFallback);
    expect(window.getSelection()?.toString()).toBe('ABCD-2345');
  });

  it('shows the limit of active invites inside the dialog', async () => {
    renderScreen({ mutations: { error: ruleError('invalid_transition') } });
    const dialog = await createInvite('Bruno');
    expect(await within(dialog).findByText(messages.errors.rule.invalid_transition)).toBeVisible();
  });
});
