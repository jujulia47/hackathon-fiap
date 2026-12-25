import type { AvatarColor } from '@hackathon/core';
import preview from '#.storybook/preview';
import { useState, type ComponentProps } from 'react';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { AvatarColorPicker } from './avatar-color-picker';

type PickerProps = Omit<ComponentProps<typeof AvatarColorPicker>, 'value' | 'onChange'> & { initial?: AvatarColor | null };

/** The picker with its own state, as a form holds it. */
function Controlled({ initial = null, ...props }: PickerProps) {
  const [value, setValue] = useState<AvatarColor | null>(initial);
  return <AvatarColorPicker {...props} value={value} onChange={setValue} />;
}

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/AvatarColorPicker',
  component: Controlled,
  tags: ['autodocs'],
  args: { legend: 'Cor', name: 'color', previewName: 'Ana Souza' },
});

export const Empty = meta.story({ name: 'Vazio' });
export const Filled = meta.story({ name: 'Preenchido', args: { initial: 'forest' } });
export const WithError = meta.story({ name: 'Erro', args: { error: 'Escolha uma cor.' } });
export const Submitting = meta.story({ name: 'Enviando', args: { initial: 'plum', disabled: true } });
export const Mobile = meta.story({ name: 'Celular', args: { initial: 'gold' }, globals: { viewport: { value: 'mobile1' } } });

// A 360px phone, the common Android width (the default viewports have 320 and 414).
const PHONE_360 = { phone360: { name: 'Celular 360px', styles: { width: '360px', height: '800px' }, type: 'mobile' as const } };

/**
 * Every color name fits in its option (nothing cut or spilling out), in the expected number of
 * columns, with the options and the message on screen.
 */
async function expectNamesFit(canvasElement: HTMLElement, columns: number) {
  const labels = [...canvasElement.querySelectorAll('label')];
  await expect(labels).toHaveLength(8);
  for (const label of labels) {
    await expect(label.checkVisibility()).toBe(true);
    // The option does not overflow its cell, and the name inside it is whole.
    await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    const name = label.querySelector('span.flex-auto')!;
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
  }
  await expect(new Set(labels.map((label) => Math.round(label.getBoundingClientRect().left))).size).toBe(columns);
}

export const Phone360Scale4 = meta.story({
  name: 'Celular 360px, escala 4, com erro',
  args: { initial: 'teal', error: 'Escolha outra cor.' },
  parameters: { viewport: { options: PHONE_360 } },
  globals: { viewport: { value: 'phone360' }, fontScale: '4' },
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(360);
    await expectNamesFit(canvasElement, 2);
  },
});

/** Inside the onboarding column (content-narrow), on a wide screen: still 2 columns. */
export const OnboardingWidthScale4 = meta.story({
  name: 'Largura do onboarding, escala 4',
  args: { initial: 'dusk' },
  globals: { fontScale: '4' },
  decorators: [
    (Story) => (
      <div className="max-w-content-narrow">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => expectNamesFit(canvasElement, 2),
});

/** A wide form, as the child's profile on a computer: 4 columns at the default scale. */
export const ProfileWidth = meta.story({
  name: 'Largura do perfil do filho',
  args: { initial: 'rose' },
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  decorators: [
    (Story) => (
      <div className="max-w-content-wide p-8">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => expectNamesFit(canvasElement, 4),
});

/** The same width at scale 4: back to 2 columns, so the names still fit. */
export const ProfileWidthScale4 = meta.story({
  ...ProfileWidth.input,
  name: 'Largura do perfil do filho, escala 4',
  globals: { viewport: { value: 'desktop', isRotated: false }, fontScale: '4' },
  play: async ({ canvasElement }) => expectNamesFit(canvasElement, 2),
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      {/* One form per panel: radios with the same name are one group only inside the same form. */}
      <form className="flex flex-col gap-6">
        <Controlled legend="Vazio" name="empty" previewName="Ana Souza" />
        <Controlled legend="Preenchido" name="filled" previewName="Ana Souza" initial="dusk" />
        <Controlled legend="Com erro" name="error" previewName="Ana Souza" error="Escolha uma cor." />
        <Controlled legend="Enviando" name="disabled" previewName="Ana Souza" initial="teal" disabled />
      </form>
    </ThemeMatrix>
  ),
});
