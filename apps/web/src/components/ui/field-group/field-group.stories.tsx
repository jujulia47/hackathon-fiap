import preview from '#.storybook/preview';
import { Checkbox } from '@/components/ui/checkbox';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Switch } from '@/components/ui/switch';
import { FieldGroup } from './field-group';

// Sample texts of the stories (not screens of the app).
const WEEK_DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const weekDays = WEEK_DAYS.map((day, index) => (
  <Checkbox key={day} name="days" value={String(index)} label={day} defaultChecked={index > 0 && index < 6} />
));

const meta = preview.meta({
  title: 'UI/FieldGroup',
  component: FieldGroup,
  tags: ['autodocs'],
  args: { legend: 'Dias da semana', orientation: 'horizontal', children: weekDays },
});

export const WeekDays = meta.story({ name: 'Dias da semana' });
export const WithHint = meta.story({ args: { hint: 'A tarefa aparece nos dias marcados.' } });
export const WithError = meta.story({
  args: {
    error: 'Escolha pelo menos um dia.',
    children: WEEK_DAYS.map((day) => <Checkbox key={day} name="days" label={day} />),
  },
});
export const Vertical = meta.story({
  name: 'Vertical com switches',
  args: {
    legend: 'Avisos',
    orientation: 'vertical',
    children: (
      <>
        <Switch label="Pedido de ajuda" defaultChecked />
        <Switch label="Tarefa concluída" />
      </>
    ),
  },
});
export const Disabled = meta.story({ args: { disabled: true } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <FieldGroup legend="Dias da semana" orientation="horizontal" hint="A tarefa aparece nos dias marcados.">
        {WEEK_DAYS.map((day, index) => (
          <Checkbox key={day} label={day} defaultChecked={index > 0 && index < 6} />
        ))}
      </FieldGroup>
      <FieldGroup legend="Com erro" orientation="horizontal" error="Escolha pelo menos um dia.">
        {WEEK_DAYS.map((day) => (
          <Checkbox key={day} label={day} />
        ))}
      </FieldGroup>
      <FieldGroup legend="Avisos">
        <Switch label="Pedido de ajuda" defaultChecked />
        <Switch label="Tarefa concluída" />
      </FieldGroup>
    </ThemeMatrix>
  ),
});
