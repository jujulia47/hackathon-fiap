import preview from '#.storybook/preview';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Divider, dividedItem } from '@/components/ui/divider';
import { cardSurface } from '@/components/ui/card';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/Divider',
  component: Divider,
  tags: ['autodocs'],
});

export const Default = meta.story({
  render: () => (
    <div className={`${cardSurface} flex flex-col gap-3`}>
      <p className="text-body">Manhã</p>
      <Divider />
      <p className="text-body">Tarde</p>
    </div>
  ),
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <ul className={`${cardSurface} flex flex-col`}>
        {['Escovar os dentes', 'Preparar a mochila', 'Regar as plantas'].map((item) => (
          <li key={item} className={`py-3 text-body first:pt-0 last:pb-0 ${dividedItem}`}>
            {item}
          </li>
        ))}
      </ul>
    </ThemeMatrix>
  ),
});
