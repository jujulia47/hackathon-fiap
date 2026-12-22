import preview from '#.storybook/preview';
import { useState, type ComponentProps } from 'react';
import { ThemeMatrix } from '@/components/ui/story-support';
import { RadioGroup } from './radio-group';

type Mode = 'child' | 'teen';
type GroupProps = Omit<ComponentProps<typeof RadioGroup<Mode>>, 'value' | 'onChange' | 'options'> & {
  initial?: Mode | null;
};

// Sample texts of the stories (not screens of the app).
const OPTIONS = [
  { value: 'child', label: 'Criança', description: 'Telas mais simples, com figuras.' },
  { value: 'teen', label: 'Adolescente', description: 'Mais autonomia na rotina.' },
] as const;

/** The group with its own state, as a form holds it. */
function Controlled({ initial = null, ...props }: GroupProps) {
  const [value, setValue] = useState<Mode | null>(initial);
  return <RadioGroup {...props} options={OPTIONS} value={value} onChange={setValue} />;
}

const meta = preview.meta({
  title: 'UI/RadioGroup',
  component: Controlled,
  tags: ['autodocs'],
  args: { legend: 'Modo', name: 'mode' },
});

export const Empty = meta.story({ name: 'Vazio' });
export const Filled = meta.story({ name: 'Preenchido', args: { initial: 'teen', hint: 'Sugerido pela idade: Adolescente.' } });
export const WithError = meta.story({ name: 'Erro', args: { error: 'Escolha o modo.' } });
export const Submitting = meta.story({ name: 'Enviando', args: { initial: 'child', disabled: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      {/* One form per panel: radios with the same name are one group only inside the same form. */}
      <form className="flex flex-col gap-6">
        <Controlled legend="Vazio" name="empty" />
        <Controlled legend="Preenchido" name="filled" initial="teen" />
        <Controlled legend="Com erro" name="error" error="Escolha o modo." />
        <Controlled legend="Enviando" name="disabled" initial="child" disabled />
      </form>
    </ThemeMatrix>
  ),
});
