import type { AvatarColor } from '@hackathon/core';
import preview from '#.storybook/preview';
import { useState, type ComponentProps } from 'react';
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
