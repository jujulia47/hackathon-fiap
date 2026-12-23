import { ruleError } from '@hackathon/core';
import type { StoryContext } from '@storybook/nextjs-vite';
import preview from '#.storybook/preview';
import { expect, fn, within } from 'storybook/test';
import { errorMessage } from '@/lib/errors/error-message';
import { messages } from '@/messages/pt-BR';
import { fakeDevice } from '@/testing/fake-repositories';
import { PairingDialog } from './pairing-dialog';

const text = messages.pairingDialog;

// The dialog alone, one story per step of the code: the hook that moves between them is tested in
// child-phone-section.browser.test.tsx, and ChildPhoneSection's stories run it with fakes.
const meta = preview.meta({
  title: 'Família/PairingDialog',
  component: PairingDialog,
  args: {
    open: true,
    onClose: fn(),
    onNewCode: fn(),
    childName: 'Luísa Souza',
    pairing: { step: 'open', code: '123456', secondsLeft: 582 },
  },
});

/** The dialog is in the top layer, outside the story's canvas. */
const dialogOf = ({ canvasElement }: Pick<StoryContext, 'canvasElement'>) =>
  within(within(canvasElement.ownerDocument.body).getByRole('dialog'));

export const Open = meta.story({
  name: 'Código aberto',
  play: async (context) => {
    const dialog = dialogOf(context);
    await expect(dialog.getByText('123 456')).toBeVisible();
    await expect(dialog.getByRole('img', { name: text.qrLabel('Luísa Souza', '123 456') })).toBeVisible();
    await expect(dialog.getByText(text.validFor('9:42'))).toBeVisible();
    // Nothing to announce before 5 minutes.
    await expect(dialog.getByRole('status')).toHaveTextContent('');
  },
});

export const OneMinuteLeft = meta.story({
  name: 'Falta menos de 1 minuto',
  args: { pairing: { step: 'open', code: '123456', secondsLeft: 42 } },
  play: async (context) => {
    await expect(dialogOf(context).getByRole('status')).toHaveTextContent(text.announcements.oneMinute);
  },
});

export const Creating = meta.story({ name: 'Gerando o código', args: { pairing: { step: 'creating' } } });

export const Failed = meta.story({
  name: 'Erro ao gerar',
  args: { pairing: { step: 'failed', message: errorMessage(ruleError('not_found')) } },
  play: async (context) => {
    await expect(dialogOf(context).getByRole('button', { name: messages.ui.retry })).toBeVisible();
  },
});

export const Expired = meta.story({
  name: 'Código expirado',
  args: { pairing: { step: 'expired' } },
  play: async (context) => {
    const dialog = dialogOf(context);
    await expect(dialog.getByRole('button', { name: text.newCode })).toBeVisible();
    await expect(dialog.queryByText('123 456')).toBeNull();
    await expect(dialog.getByRole('status')).toHaveTextContent(text.announcements.expired);
  },
});

export const Connected = meta.story({
  name: 'Celular conectado',
  args: { pairing: { step: 'connected', device: fakeDevice({ platform: 'ios' }) } },
  play: async (context) => {
    const dialog = dialogOf(context);
    await expect(dialog.getByRole('heading', { name: text.connectedTitle })).toBeVisible();
    await expect(dialog.getByText(text.connectedPlatform('iPhone'))).toBeVisible();
    await expect(dialog.getByRole('button', { name: text.done })).toBeVisible();
  },
});

export const OpenMobile = meta.story({
  name: 'Código aberto no celular',
  globals: { viewport: { value: 'mobile1' } },
  play: Open.input.play,
});
