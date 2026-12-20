import preview from '#.storybook/preview';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Select } from './select';

// Sample texts of the stories (not screens of the app).
const options = (
  <>
    <option value="morning">Manhã</option>
    <option value="afternoon">Tarde</option>
    <option value="evening">Noite</option>
  </>
);

const meta = preview.meta({
  title: 'UI/Select',
  component: Select,
  tags: ['autodocs'],
  args: { label: 'Período', name: 'period', children: options },
});

export const Default = meta.story({});
export const WithPlaceholder = meta.story({ args: { placeholder: 'Escolha um período' } });
export const WithHint = meta.story({ args: { hint: 'Quando a tarefa aparece no dia.' } });
export const WithError = meta.story({ args: { placeholder: 'Escolha um período', error: 'Escolha um período.' } });
export const Hover = meta.story({ parameters: { pseudo: { hover: true } } });
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <Select label="Período">{options}</Select>
      <Select label="Com placeholder" placeholder="Escolha um período">
        {options}
      </Select>
      <Select label="Com dica" hint="Quando a tarefa aparece no dia.">
        {options}
      </Select>
      <Select label="Com erro" placeholder="Escolha um período" error="Escolha um período.">
        {options}
      </Select>
      <Select label="Desabilitado" disabled>
        {options}
      </Select>
    </ThemeMatrix>
  ),
});
