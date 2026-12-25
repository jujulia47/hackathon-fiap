import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, FAKE_CONTEXT, type FakeOptions } from '@/testing/fake-repositories';
import { OnboardingChildren } from './onboarding-children';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));

const text = messages.onboarding.children;
const GUARDIAN = { kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' } as const;

function renderStep(options: FakeOptions = {}) {
  render(
    <FakeProviders {...options}>
      <main>
        <OnboardingChildren />
      </main>
    </FakeProviders>,
  );
}

/**
 * The screen has exactly these buttons and links, in this order (found by accessible name, as a
 * screen reader reads them).
 */
function expectActions(names: string[]) {
  const main = within(screen.getByRole('main'));
  const all = [...main.queryAllByRole('button'), ...main.queryAllByRole('link')];
  expect(all).toHaveLength(names.length);
  const found = names.map((name) => main.queryByRole('button', { name }) ?? main.getByRole('link', { name }));
  found.slice(1).forEach((element, index) =>
    expect(found[index]!.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(),
  );
}

describe('OnboardingChildren: the buttons of each state', () => {
  it('with no child yet: the form with "Adicionar filho" and "Adicionar depois", no "Concluir" and no "Cancelar"', async () => {
    renderStep({ members: [GUARDIAN] });
    const submit = await screen.findByRole('button', { name: messages.childForm.submit });
    expect(submit).toHaveAttribute('type', 'submit');
    expect(screen.getByRole('link', { name: text.later })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: text.finish })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: messages.childForm.cancel })).not.toBeInTheDocument();
    // "Adicionar depois" sits beside the submit, inside the form.
    expect(submit.closest('form')).toContainElement(screen.getByRole('link', { name: text.later }));
  });

  it('with children and the form closed: "Adicionar outro filho" (secondary) then "Concluir" (primary)', async () => {
    renderStep({ members: [GUARDIAN, FAKE_CHILD] });
    const another = await screen.findByRole('button', { name: text.addAnother });
    const finish = screen.getByRole('link', { name: text.finish });
    expectActions([text.addAnother, text.finish]);
    expect(another.className).toMatch(/bg-surface-card/);
    expect(finish.className).toMatch(/\bbg-primary\b/);
    expect(screen.queryByRole('button', { name: messages.childForm.submit })).not.toBeInTheDocument();
  });

  it('with children and the form open: only "Adicionar filho" and "Cancelar"; Cancelar closes it', async () => {
    renderStep({ members: [GUARDIAN, FAKE_CHILD] });
    await userEvent.click(await screen.findByRole('button', { name: text.addAnother }));
    expectActions([messages.childForm.submit, messages.childForm.cancel]);
    expect(screen.queryByRole('link', { name: text.finish })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: messages.childForm.cancel }));
    expect(screen.queryByRole('button', { name: messages.childForm.submit })).not.toBeInTheDocument();
    expectActions([text.addAnother, text.finish]);
    await waitFor(() => expect(screen.getByRole('heading', { name: text.added })).toHaveFocus());
  });
});
