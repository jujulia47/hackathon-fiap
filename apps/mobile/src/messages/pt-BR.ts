export const messages = {
  welcome: {
    title: 'Que bom ter você aqui!',
    description: 'Aqui você acompanha suas tarefas, um passo de cada vez.',
  },
  ui: {
    loading: 'Carregando…',
    retry: 'Tentar de novo',
    close: 'Fechar',
    optional: '(opcional)',
    errorPrefix: 'Erro:',
    successPrefix: 'Certo:',
    codeHint: (length: number) => `${length} dígitos`,
    crystals: (amount: number) => (amount === 1 ? '1 cristal' : `${amount} cristais`),
    crystalsPending: (amount: number) => `+${amount} a caminho`,
    crystalsPendingLabel: (amount: number) =>
      amount === 1 ? '1 cristal a caminho' : `${amount} cristais a caminho`,
    noticeKinds: {
      info: 'Aviso:',
      help: 'Pedido de ajuda:',
      pending: 'Pendência:',
      success: 'Sucesso:',
      error: 'Erro:',
    },
  },
  // The same labels as the web (apps/web/src/messages/pt-BR.ts, occurrenceStatus).
  occurrenceStatus: {
    todo: 'A fazer',
    in_progress: 'Em andamento',
    paused: 'Pausada',
    awaiting_confirmation: 'Aguardando confirmação',
    in_review: 'Em revisão',
    done: 'Concluída',
    not_done: 'Não realizada',
    canceled: 'Cancelada',
  },
} as const;
