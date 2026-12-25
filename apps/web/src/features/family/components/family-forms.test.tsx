import { ruleError, type RepositoryError } from '@hackathon/core';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, type FakeOptions } from '@/testing/fake-repositories';
import { AcceptInviteForm } from './accept-invite-form';
import { AddChildForm } from './add-child-form';
import { CreateFamilyForm } from './create-family-form';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const calls = vi.fn();
// The error summary (the toast region is an alert too).
const summary = () => screen.getByText(messages.ui.errorSummaryTitle).closest('[role="alert"]');
beforeEach(() => {
  calls.mockClear();
  push.mockClear();
  vi.useRealTimers();
});

function renderWith(ui: React.ReactNode, options: FakeOptions = {}) {
  return render(
    <FakeProviders onCall={calls} {...options}>
      {ui}
    </FakeProviders>,
  );
}

const thisYear = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date()));

async function fillChild(name: string, age: number) {
  await userEvent.type(screen.getByLabelText(messages.childForm.name), name);
  await userEvent.selectOptions(screen.getByLabelText(messages.ui.month), messages.ui.monthNames[0]);
  await userEvent.selectOptions(screen.getByLabelText(messages.ui.year), String(thisYear - age));
  await userEvent.click(screen.getByRole('radio', { name: messages.ui.avatarColors.gold }));
}

describe('AddChildForm', () => {
  it('trims the name before sending', async () => {
    const onAdded = vi.fn();
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={onAdded} />);
    await fillChild('   Luísa    Souza  ', 8);
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submit }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(calls).toHaveBeenCalledWith('addChild', {
      displayName: 'Luísa Souza',
      birthMonth: `${thisYear - 8}-01-01`,
      avatarColor: 'gold',
      mode: 'child',
    });
  });

  it('suggests the mode by age, and the guardian can pick the other one', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />);
    await fillChild('João', 13);
    expect(screen.getByRole('radio', { name: messages.childModes.teen.label })).toBeChecked();
    expect(screen.getByText(messages.childForm.suggestedMode(messages.childModes.teen.label))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: messages.childModes.child.label }));
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submit }));
    await waitFor(() => expect(calls).toHaveBeenCalledWith('addChild', expect.objectContaining({ mode: 'child' })));
  });

  it('shows each error on its field and in the summary, and focuses the first field', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />);
    await userEvent.type(screen.getByLabelText(messages.childForm.name), '   ');
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submit }));
    expect(summary()).toHaveTextContent(messages.formErrors.nameRequired);
    expect(summary()).toHaveTextContent(messages.formErrors.birthMonthRequired);
    // The color is never missing: it starts chosen.
    expect(summary()).not.toHaveTextContent(messages.formErrors.colorRequired);
    expect(screen.getByLabelText(messages.childForm.name)).toHaveAccessibleDescription(
      expect.stringContaining(messages.formErrors.nameRequired),
    );
    await waitFor(() => expect(screen.getByLabelText(messages.childForm.name)).toHaveFocus());
    expect(calls).not.toHaveBeenCalled();
  });

  it('starts with the first color no member of the family uses', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />, {
      members: [
        { kind: 'guardian', id: 'g1', displayName: 'Ana Souza', avatarColor: 'terracotta' },
        { kind: 'guardian', id: 'g2', displayName: 'Davi Souza', avatarColor: 'gold' },
        { ...FAKE_CHILD, avatarColor: 'forest' },
      ],
    });
    await waitFor(() => expect(screen.getByRole('radio', { name: messages.ui.avatarColors.dusk })).toBeChecked());
    await userEvent.click(screen.getByRole('radio', { name: messages.ui.avatarColors.rose }));
    expect(screen.getByRole('radio', { name: messages.ui.avatarColors.rose })).toBeChecked();
  });

  it('sends the color chosen by default when the guardian keeps it', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />);
    await userEvent.type(screen.getByLabelText(messages.childForm.name), 'Luísa');
    await userEvent.selectOptions(screen.getByLabelText(messages.ui.month), messages.ui.monthNames[0]);
    await userEvent.selectOptions(screen.getByLabelText(messages.ui.year), String(thisYear - 8));
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submit }));
    // The fake family has one guardian, in teal: the first free color is terracotta.
    await waitFor(() => expect(calls).toHaveBeenCalledWith('addChild', expect.objectContaining({ avatarColor: 'terracotta' })));
  });

  it('shows "Cancelar" only when the screen gives a way back, and closes at once when nothing was filled in', async () => {
    const onCancel = vi.fn();
    const { unmount } = renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />);
    expect(screen.queryByRole('button', { name: messages.childForm.cancel })).not.toBeInTheDocument();
    unmount();

    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.cancel }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(calls).not.toHaveBeenCalled();
  });

  it('sends once when submitted twice while waiting', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />, { mutations: 'pending' });
    await fillChild('Luísa', 8);
    const button = screen.getByRole('button', { name: messages.childForm.submit });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submitting }));
    expect(calls).toHaveBeenCalledTimes(1);
  });
});

describe('CreateFamilyForm', () => {
  it('starts with the first color of the palette chosen, and sends it when kept', async () => {
    renderWith(<CreateFamilyForm />);
    expect(screen.getByRole('radio', { name: messages.ui.avatarColors.terracotta })).toBeChecked();
    await userEvent.type(screen.getByLabelText(messages.onboarding.family.familyName), 'Família Souza');
    await userEvent.type(screen.getByLabelText(messages.onboarding.family.yourName), 'Ana');
    await userEvent.click(screen.getByRole('button', { name: messages.onboarding.family.submit }));
    await waitFor(() => expect(calls).toHaveBeenCalledWith('createFamily', expect.objectContaining({ avatarColor: 'terracotta' })));
  });

  it('trims the family name and the guardian name before sending', async () => {
    renderWith(<CreateFamilyForm />);
    await userEvent.type(screen.getByLabelText(messages.onboarding.family.familyName), '  Família   Souza ');
    await userEvent.type(screen.getByLabelText(messages.onboarding.family.yourName), ' Ana ');
    await userEvent.click(screen.getByRole('radio', { name: messages.ui.avatarColors.teal }));
    await userEvent.click(screen.getByRole('button', { name: messages.onboarding.family.submit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/onboarding/children'));
    expect(calls).toHaveBeenCalledWith('createFamily', {
      familyName: 'Família Souza',
      displayName: 'Ana',
      avatarColor: 'teal',
      timezone: expect.any(String),
    });
  });
});

describe('AcceptInviteForm', () => {
  const submit = async () => {
    await userEvent.type(screen.getByLabelText(messages.onboarding.invite.code), 'ZZZZ-9999');
    await userEvent.type(screen.getByLabelText(messages.onboarding.invite.yourName), 'Davi');
    await userEvent.click(screen.getByRole('radio', { name: messages.ui.avatarColors.forest }));
    await userEvent.click(screen.getByRole('button', { name: messages.onboarding.invite.submit }));
  };

  it('starts with the first color of the palette chosen', () => {
    renderWith(<AcceptInviteForm />);
    expect(screen.getByRole('radio', { name: messages.ui.avatarColors.terracotta })).toBeChecked();
  });

  it('a wrong code shows on the code field, without leaving the screen', async () => {
    renderWith(<AcceptInviteForm />, { mutations: { error: ruleError('invalid_code') } });
    await submit();
    const code = screen.getByLabelText(messages.onboarding.invite.code);
    await waitFor(() => expect(code).toHaveAccessibleDescription(expect.stringContaining(messages.errors.rule.invalid_code)));
    await waitFor(() => expect(code).toHaveFocus());
    expect(push).not.toHaveBeenCalled();
  });

  it('too many attempts shows how long to wait', async () => {
    const retryAfter = new Date(Date.now() + 9 * 60_000).toISOString();
    const error: RepositoryError = ruleError('too_many_attempts', { retryAfter });
    renderWith(<AcceptInviteForm />, { mutations: { error } });
    await submit();
    await waitFor(() => expect(summary()).toHaveTextContent(messages.errors.retryIn(9)));
  });
});
