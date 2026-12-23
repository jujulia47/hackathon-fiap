import preview from '#.storybook/preview';
import { expect } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { CrystalChip } from '@/components/ui/crystal-chip';

const meta = preview.meta({
  title: 'UI/CrystalChip',
  component: CrystalChip,
  tags: ['autodocs'],
  args: { amount: 15 },
});

export const Balance = meta.story({
  name: 'Saldo',
  play: async ({ canvas }) => {
    await expect(canvas.getByText('15 cristais')).toBeInTheDocument();
  },
});
export const Pending = meta.story({ name: 'A caminho', args: { variant: 'pending', amount: 20 } });
export const Large = meta.story({ name: 'Grande', args: { size: 'lg', amount: 120 } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-wrap items-center gap-2">
        <CrystalChip amount={1} />
        <CrystalChip amount={15} />
        <CrystalChip amount={20} variant="pending" />
        <CrystalChip amount={120} size="lg" />
      </div>
    </ThemeMatrix>
  ),
});
