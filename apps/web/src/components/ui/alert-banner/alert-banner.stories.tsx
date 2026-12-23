import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { ALERT_TONES, AlertBanner, type AlertTone } from '@/components/ui/alert-banner';

// Sample texts of the stories (not screens of the app).
const SAMPLES: Record<AlertTone, string> = {
  info: 'As tarefas novas começam amanhã.',
  help: 'A Ana pediu ajuda em "Preparar a mochila".',
  pending: '3 tarefas esperam a sua conferência.',
  success: 'A família foi criada.',
  error: 'Não deu para pausar a tarefa. Tente de novo.',
};

const meta = preview.meta({
  title: 'UI/AlertBanner',
  component: AlertBanner,
  tags: ['autodocs'],
  args: { tone: 'info', children: SAMPLES.info },
  argTypes: { tone: { control: 'select', options: ALERT_TONES } },
});

export const Info = meta.story({});
export const Error = meta.story({
  args: { tone: 'error', children: SAMPLES.error },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(`Erro: ${SAMPLES.error}`);
  },
});
export const WithActionAndClose = meta.story({
  name: 'Com ação e fechar',
  args: {
    tone: 'pending',
    title: 'Conferências',
    children: SAMPLES.pending,
    action: { label: 'Conferir agora', onClick: fn() },
    onDismiss: fn(),
  },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Fechar' }));
    await expect(args.onDismiss).toHaveBeenCalledOnce();
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-col gap-2">
        {ALERT_TONES.map((tone) => (
          <AlertBanner key={tone} tone={tone}>
            {SAMPLES[tone]}
          </AlertBanner>
        ))}
      </div>
    </ThemeMatrix>
  ),
});
