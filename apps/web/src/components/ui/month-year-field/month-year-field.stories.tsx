import preview from '#.storybook/preview';
import { useState, type ComponentProps } from 'react';
import { ThemeMatrix } from '@/components/ui/story-support';
import { MonthYearField, type MonthYear } from './month-year-field';

type FieldProps = Omit<ComponentProps<typeof MonthYearField>, 'value' | 'onChange'> & { initial?: MonthYear };

/** The field with its own state, as a form holds it. */
function Controlled({ initial = { month: null, year: null }, ...props }: FieldProps) {
  const [value, setValue] = useState<MonthYear>(initial);
  return <MonthYearField {...props} value={value} onChange={setValue} />;
}

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/MonthYearField',
  component: Controlled,
  tags: ['autodocs'],
  args: { legend: 'Mês e ano de nascimento', fromYear: 2026, toYear: 2008 },
});

export const Empty = meta.story({ name: 'Vazio' });
export const Filled = meta.story({ name: 'Preenchido', args: { initial: { month: 3, year: 2018 } } });
export const WithHint = meta.story({ name: 'Com dica', args: { hint: 'Usamos para sugerir o modo.' } });
export const WithError = meta.story({
  name: 'Erro',
  args: { initial: { month: 12, year: 2026 }, error: 'O mês de nascimento não pode estar no futuro.' },
});
export const Submitting = meta.story({ name: 'Enviando', args: { initial: { month: 3, year: 2018 }, disabled: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <Controlled legend="Vazio" fromYear={2026} toYear={2008} />
      <Controlled legend="Preenchido" fromYear={2026} toYear={2008} initial={{ month: 3, year: 2018 }} />
      <Controlled
        legend="Com erro"
        fromYear={2026}
        toYear={2008}
        initial={{ month: 12, year: 2026 }}
        error="O mês de nascimento não pode estar no futuro."
      />
      <Controlled legend="Enviando" fromYear={2026} toYear={2008} initial={{ month: 3, year: 2018 }} disabled />
    </ThemeMatrix>
  ),
});
