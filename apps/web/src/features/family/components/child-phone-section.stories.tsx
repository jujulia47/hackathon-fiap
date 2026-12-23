import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect, within } from 'storybook/test';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, fakeDevice, type FakeOptions } from '@/testing/fake-repositories';
import { ChildPhoneSection } from './child-phone-section';

const text = messages.children.phone;
const dialogText = messages.pairingDialog;

const meta = preview.meta({
  title: 'Família/ChildPhoneSection',
  component: ChildPhoneSection,
  args: { child: FAKE_CHILD, timeZone: 'America/Sao_Paulo' },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders {...((parameters.fakes as FakeOptions | undefined) ?? {})}>
        <Story />
      </FakeProviders>
    ),
  ],
});

const WITH_PHONE: FakeOptions = { devices: { [FAKE_CHILD.id]: fakeDevice() } };

/** The dialogs are in the top layer, outside the story's canvas. */
const page = ({ canvasElement }: Pick<StoryContext, 'canvasElement'>) => within(canvasElement.ownerDocument.body);

export const WithoutPhone = meta.story({
  name: 'Sem celular',
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.none)).toBeVisible();
    await expect(canvas.getByText(text.onePhone)).toBeVisible();
  },
});

export const WithPhone = meta.story({
  name: 'Com celular',
  parameters: { fakes: WITH_PHONE },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.connected)).toBeVisible();
    await expect(canvas.getByText('Android')).toBeVisible();
    await expect(canvas.getByRole('button', { name: text.disconnect })).toBeVisible();
  },
});

export const Loading = meta.story({ name: 'Carregando', parameters: { fakes: { queries: 'pending' } } });

export const Failed = meta.story({
  name: 'Erro',
  parameters: { fakes: { queries: { error: { kind: 'infrastructure', cause: 'offline' } } } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.loadError)).toBeVisible();
  },
});

export const ConfirmDisconnect = meta.story({
  name: 'Confirmar desconexão',
  parameters: { fakes: WITH_PHONE },
  play: async (context) => {
    await context.userEvent.click(await context.canvas.findByRole('button', { name: text.disconnect }));
    const dialog = page(context).getByRole('dialog', { name: text.disconnectTitle(FAKE_CHILD.displayName) });
    await expect(dialog).toHaveAccessibleDescription(text.disconnectDescription(FAKE_CHILD.displayName));
    // Destructive: focus starts on "Manter conectado".
    await expect(within(dialog).getByRole('button', { name: text.keep })).toHaveFocus();
  },
});

export const Pairing = meta.story({
  name: 'Conectar: código e QR',
  play: async (context) => {
    await context.userEvent.click(await context.canvas.findByRole('button', { name: text.connect }));
    const dialog = page(context).getByRole('dialog', { name: dialogText.title });
    await expect(await within(dialog).findByText('123 456')).toBeVisible();
  },
});

export const PairingConnects = meta.story({
  name: 'Conectar: o celular conecta',
  // The second read after the code (the first poll, 3 s later) finds the phone.
  parameters: { fakes: { pairAfterReads: { reads: 2, platform: 'android' } } },
  play: async (context) => {
    await context.userEvent.click(await context.canvas.findByRole('button', { name: text.connect }));
    const dialog = page(context).getByRole('dialog', { name: dialogText.title });
    await expect(await within(dialog).findByRole('heading', { name: dialogText.connectedTitle }, { timeout: 6000 })).toBeVisible();
  },
});

export const WithPhoneMobile = meta.story({
  name: 'Com celular no celular',
  parameters: { fakes: WITH_PHONE },
  globals: { viewport: { value: 'mobile1' } },
  play: WithPhone.input.play,
});
