import { pairingLink } from '@hackathon/core';
import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { QR_THEME, QrCode } from './qr-code';

const meta = preview.meta({
  title: 'Família/QrCode',
  component: QrCode,
  args: { value: pairingLink('123456'), label: 'QR code para conectar o celular de Luísa Souza, com o código 123 456' },
});

/** The page's theme changes around it; the QR stays dark on light (Pergaminho) in all four. */
export const AllThemes = meta.story({
  name: 'Em todos os temas',
  render: (args) => (
    <ThemeMatrix>
      <div className="w-state-art">
        <QrCode {...args} />
      </div>
    </ThemeMatrix>
  ),
  play: async ({ canvas }) => {
    for (const qr of canvas.getAllByRole('img')) await expect(qr).toHaveAttribute('data-theme', QR_THEME);
  },
});
