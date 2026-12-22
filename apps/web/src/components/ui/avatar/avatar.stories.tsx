import { AVATAR_COLORS } from '@hackathon/core';
import preview from '#.storybook/preview';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Avatar } from './avatar';

// Sample names of the stories (not data of the app).
const meta = preview.meta({
  title: 'UI/Avatar',
  component: Avatar,
  tags: ['autodocs'],
  args: { name: 'Ana Luiza Souza', color: 'terracotta', size: 'md' },
  argTypes: { color: { control: 'select', options: [...AVATAR_COLORS, 'desconhecida'] } },
});

export const Medium = meta.story({});
export const Small = meta.story({ args: { size: 'sm' } });
export const UnknownColor = meta.story({ name: 'Cor desconhecida', args: { color: 'desconhecida' } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      {(['md', 'sm'] as const).map((size) => (
        <div key={size} className="flex flex-wrap items-center gap-2">
          {AVATAR_COLORS.map((color) => (
            <Avatar key={color} name={`Leo ${color}`} color={color} size={size} />
          ))}
          <Avatar name="Sem Cor" size={size} />
        </div>
      ))}
    </ThemeMatrix>
  ),
});
