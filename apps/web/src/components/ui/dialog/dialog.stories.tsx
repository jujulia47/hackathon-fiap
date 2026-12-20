import preview from '#.storybook/preview';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';
import { Button } from '@/components/ui/button';
import { ThemeMatrix } from '@/components/ui/story-support';
import { TextField } from '@/components/ui/text-field';
import { Dialog, type DialogOwnProps, type DialogProps } from './dialog';

// Sample texts of the stories (not screens of the app).

/** Opens on load and keeps an "Abrir" button, so the story can be closed and opened again. */
function Opened(props: DialogOwnProps) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Abrir
      </Button>
      <Dialog {...(props as DialogProps)} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const meta = preview.meta({
  title: 'UI/Dialog',
  component: Dialog,
  tags: ['autodocs'],
  args: { open: true, onClose: fn(), title: 'Editar tarefa' },
});

export const Default = meta.story({
  render: () => (
    <Opened
      title="Editar tarefa"
      description="As mudanças valem a partir de hoje."
      actions={<Button>Salvar</Button>}
    >
      <TextField label="Nome da tarefa" defaultValue="Preparar a mochila" />
    </Opened>
  ),
  play: async ({ canvas }) => {
    const dialog = canvas.getByRole('dialog', { name: 'Editar tarefa' });
    await expect(dialog).toHaveAccessibleDescription('As mudanças valem a partir de hoje.');
  },
});

export const Confirm = meta.story({
  name: 'Confirmação',
  render: () => (
    <Opened
      variant="confirm"
      title="Aprovar a tarefa?"
      description="Ana ganha 20 cristais."
      confirmLabel="Aprovar"
      onConfirm={() => undefined}
    />
  ),
});

export const Destructive = meta.story({
  name: 'Confirmação destrutiva',
  render: () => (
    <Opened
      variant="confirm"
      destructive
      title="Excluir a tarefa?"
      description="Ela sai da rotina de todos os dias. Não dá para desfazer."
      confirmLabel="Excluir"
      onConfirm={() => undefined}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  },
});

export const Side = meta.story({
  name: 'Lateral',
  render: () => (
    <Opened variant="side" title="Menu">
      <p className="text-body">Navegação do celular.</p>
    </Opened>
  ),
});

// Not modal (in the page flow), so the four themes fit side by side.
export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <Dialog
        modal={false}
        open
        onClose={() => undefined}
        title="Editar tarefa"
        description="As mudanças valem a partir de hoje."
        actions={<Button>Salvar</Button>}
      />
      <Dialog
        modal={false}
        open
        onClose={() => undefined}
        variant="confirm"
        destructive
        title="Excluir a tarefa?"
        description="Não dá para desfazer."
        confirmLabel="Excluir"
        onConfirm={() => undefined}
      />
    </ThemeMatrix>
  ),
});
