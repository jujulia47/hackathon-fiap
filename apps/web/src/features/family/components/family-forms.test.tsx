import { ruleError, type RepositoryError } from '@hackathon/core';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/messages/pt-BR';
import { FamilyProviders } from '@/features/family/testing/family-providers';
import type { FakeOptions } from '@/features/family/testing/fake-repositories';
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
    <FamilyProviders onCall={calls} {...options}>
      {ui}
    </FamilyProviders>,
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
    await fillChild('   Bia    Souza  ', 9);
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submit }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(calls).toHaveBeenCalledWith('addChild', {
      displayName: 'Bia Souza',
      birthMonth: `${thisYear - 9}-01-01`,
      avatarColor: 'gold',
      mode: 'child',
    });
  });

  it('suggests the mode by age, and the guardian can pick the other one', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />);
    await fillChild('Caio', 13);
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
    expect(summary()).toHaveTextContent(messages.formErrors.colorRequired);
    expect(screen.getByLabelText(messages.childForm.name)).toHaveAccessibleDescription(
      expect.stringContaining(messages.formErrors.nameRequired),
    );
    await waitFor(() => expect(screen.getByLabelText(messages.childForm.name)).toHaveFocus());
    expect(calls).not.toHaveBeenCalled();
  });

  it('sends once when submitted twice while waiting', async () => {
    renderWith(<AddChildForm timeZone="America/Sao_Paulo" onAdded={() => {}} />, { mutations: 'pending' });
    await fillChild('Bia', 9);
    const button = screen.getByRole('button', { name: messages.childForm.submit });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole('button', { name: messages.childForm.submitting }));
    expect(calls).toHaveBeenCalledTimes(1);
  });
});

describe('CreateFamilyForm', () => {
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
