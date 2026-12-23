import preview from '#.storybook/preview';
import { expect, within } from 'storybook/test';
import { Button } from '@/components/ui/button';
import { ThemeMatrix } from '@/components/ui/story-support';
import { ToastProvider, useToast } from './toast-provider';
import { TOAST_VARIANTS, ToastView } from './toast-view';

// Sample texts of the stories (not screens of the app).
const MESSAGES = {
  success: 'Tarefa salva.',
  info: 'Lembrete enviado para a Ana.',
} as const;

function Triggers() {
  const { show } = useToast();
  return (
    <div className="flex flex-wrap gap-2">
      {TOAST_VARIANTS.map((variant) => (
        <Button key={variant} variant="secondary" onClick={() => show({ variant, message: MESSAGES[variant] })}>
          {`Mostrar ${variant}`}
        </Button>
      ))}
    </div>
  );
}

const meta = preview.meta({
  title: 'UI/Toast',
  component: ToastView,
  tags: ['autodocs'],
  args: { variant: 'success', message: MESSAGES.success, duration: null, onDismiss: () => undefined },
});

export const Success = meta.story({});
export const Info = meta.story({ args: { variant: 'info', message: MESSAGES.info } });
export const WithAction = meta.story({
  name: 'Com ação',
  args: { variant: 'info', message: 'Tarefa pausada.', action: { label: 'Desfazer', onClick: () => undefined } },
});

export const WithProvider = meta.story({
  name: 'Com o provider',
  render: () => (
    <ToastProvider>
      <Triggers />
    </ToastProvider>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Mostrar success' }));
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.getByRole('status')).toHaveTextContent(MESSAGES.success);
  },
});

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-col gap-2">
        {TOAST_VARIANTS.map((variant) => (
          <ToastView key={variant} variant={variant} message={MESSAGES[variant]} duration={null} onDismiss={() => undefined} />
        ))}
      </div>
    </ThemeMatrix>
  ),
});
