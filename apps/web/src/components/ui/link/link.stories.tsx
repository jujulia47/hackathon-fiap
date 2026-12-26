import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { inlineLinkClass, linkClass } from '@/components/interactive-styles';

// "Link solto, sem sublinhado; link dentro de frase, sublinhado" (docs/design-system/README.md).
// Links are next/link or <a> with these classes (src/components/interactive-styles.ts); sample texts.
const meta = preview.meta({ title: 'UI/Link' });

function Links() {
  return (
    <div className="flex flex-col gap-4 text-body text-ink">
      <a href="#semana" className={linkClass}>
        Ver a semana
      </a>
      <p>
        Ainda não tem conta?{' '}
        <a href="#criar" className={inlineLinkClass}>
          Criar conta
        </a>
      </p>
    </div>
  );
}

const loose = (canvasElement: HTMLElement) => canvasElement.querySelector('a[href="#semana"]') as HTMLElement;
const inline = (canvasElement: HTMLElement) => canvasElement.querySelector('a[href="#criar"]') as HTMLElement;

async function expectLinkLooks(canvasElement: HTMLElement) {
  const looseLink = loose(canvasElement);
  await expect(getComputedStyle(looseLink).textDecorationLine).toBe('none');
  // The tap target of the design system: 48px tall.
  await expect(looseLink.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  await expect(getComputedStyle(inline(canvasElement)).textDecorationLine).toBe('underline');
}

export const LooseAndInline = meta.story({
  name: 'Solto e dentro de frase',
  render: () => <Links />,
  play: async ({ canvasElement }) => expectLinkLooks(canvasElement),
});

export const Hover = meta.story({
  render: () => <Links />,
  parameters: { pseudo: { hover: true } },
  play: async ({ canvasElement }) => expectLinkLooks(canvasElement),
});

export const Focus = meta.story({
  name: 'Foco',
  render: () => <Links />,
  parameters: { pseudo: { focusVisible: true } },
  play: async ({ canvasElement, userEvent }) => {
    await expectLinkLooks(canvasElement);
    // Focus from the keyboard: the focus ring of the design system, still no underline.
    await userEvent.tab();
    await expect(loose(canvasElement)).toHaveFocus();
    await expect(getComputedStyle(loose(canvasElement)).outlineStyle).toBe('solid');
    await expect(getComputedStyle(loose(canvasElement)).textDecorationLine).toBe('none');
  },
});
