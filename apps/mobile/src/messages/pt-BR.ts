import type { DayPeriod, Greeting, RuleErrorCode } from '@hackathon/core';

export const messages = {
  welcome: {
    title: 'Que bom ter você aqui!',
    description: 'Aqui você acompanha suas tarefas, um passo de cada vez.',
    haveCode: 'Tenho um código',
  },
  // The opening screen, while the app checks the session saved on the phone.
  start: {
    checking: 'Abrindo…',
    error: 'Não deu para abrir o app',
  },
  pair: {
    title: 'Conectar este celular',
    description: 'Peça a quem cuida de você para abrir o seu perfil no site e tocar em "Conectar celular".',
    code: 'Código de conexão',
    submit: 'Conectar',
    submitting: 'Conectando…',
    incomplete: (length: number) => `Digite os ${length} dígitos do código.`,
    readQr: 'Ler QR code',
    typeInstead: 'Digitar o código',
    // Before the system asks: what the camera is for.
    cameraWhy: 'Para ler o QR code, o app precisa da câmera. Ela só é usada nesta tela, para ler o código.',
    cameraAllow: 'Continuar',
    cameraDenied:
      'A câmera não foi liberada. Você pode digitar o código. Para ler o QR code, libere a câmera para este app nos Ajustes do celular.',
    openSettings: 'Abrir os Ajustes',
    cameraLabel: 'Câmera lendo o QR code',
    notOurQr: 'Este QR code não é um código de conexão. Aponte para o QR code da tela de quem cuida de você.',
    alreadyPaired: 'Este celular já está conectado.',
  },
  disconnected: {
    title: 'Este celular foi desconectado',
    description: 'Peça um novo código para quem cuida de você.',
    haveCode: 'Tenho um novo código',
  },
  // "Meu dia", the child's home. Each tone sentence has the child's and the teen's version (more direct).
  myDay: {
    greetings: {
      good_morning: (name: string) => `Bom dia, ${name}!`,
      good_afternoon: (name: string) => `Boa tarde, ${name}!`,
      good_night: (name: string) => `Boa noite, ${name}!`,
    } satisfies Record<Greeting, (name: string) => string>,
    /** "São 7h40", with "É" for 0h and 1h ("É 1h05"). */
    clock: (hour: number, time: string) => `${hour <= 1 ? 'É' : 'São'} ${time}`,
    loading: 'Carregando o seu dia…',
    loadError: 'Não deu para carregar o seu dia',
    now: 'Agora',
    at: (time: string) => `às ${time}`,
    postponedTo: (time: string) => `adiada para ${time}`,
    steps: (count: number) => (count === 1 ? '1 etapa' : `${count} etapas`),
    openTaskHint: 'Abre a tarefa',
    // What the "Agora" card says, by case.
    tone: {
      child: {
        pastTime: 'Ainda dá tempo. Quer escolher outro horário?',
        inReview: 'Vamos ajustar?',
        inProgress: 'Continue de onde parou.',
        paused: 'Quer retomar?',
        upcoming: 'É a próxima do dia.',
      },
      teen: {
        pastTime: 'Ainda dá tempo. Quer mudar o horário?',
        inReview: 'Ajuste pedido.',
        inProgress: 'Em andamento.',
        paused: 'Pausada. Retome quando quiser.',
        upcoming: 'Próxima do dia.',
      },
    },
    /** The guardians' note of a review, after the tone sentence. */
    reviewNote: (note: string) => `Recado: ${note}`,
    allDone: {
      child: { title: 'Tudo feito por hoje', description: 'Você cuidou de tudo o que tinha para hoje. Aproveite!' },
      teen: { title: 'Tudo feito por hoje', description: 'Nada pendente hoje.' },
    },
    nothingToday: {
      child: { title: 'Nada para hoje', description: 'Hoje não tem tarefas. Aproveite o seu dia!' },
      teen: { title: 'Nada para hoje', description: 'Nenhuma tarefa hoje.' },
    },
    restOfDay: 'O resto do dia',
    seeRestOfDay: 'Ver o resto do dia',
    hideRestOfDay: 'Esconder o resto do dia',
    periods: { morning: 'Manhã', afternoon: 'Tarde', evening: 'Fim do dia', night: 'Noite' } satisfies Record<DayPeriod, string>,
  },
  // The task screen comes in B3-7; for now it shows the task and the way back.
  task: {
    back: 'Voltar para o Meu dia',
    notFound: 'Não encontramos esta tarefa no seu dia.',
  },
  // Repository errors (src/lib/errors/error-message.ts picks the sentence and fills the detail).
  errors: {
    rule: {
      not_found: 'Não encontramos o que você procurava.',
      invalid_transition: 'Isso não pode ser feito agora. Tente de novo.',
      not_allowed_for_actor: 'Você não tem permissão para fazer isso.',
      postpone_limit_reached: 'Você já adiou o máximo de vezes hoje.',
      correction_window_closed: 'O prazo para corrigir esta tarefa já passou.',
      too_early_for_auto_approval: 'Ainda não chegou a hora da aprovação automática.',
      invalid_input: 'Algum dado não está certo. Confira e tente de novo.',
      already_approved: 'Esta tarefa já foi aprovada.',
      version_conflict: 'Esta tarefa mudou. Abra de novo para ver como ela está.',
      invalid_code: 'Código inválido. Confira os números ou peça um novo código.',
      too_many_attempts: 'Muitas tentativas com código errado.',
    } satisfies Record<RuleErrorCode, string>,
    infrastructure: 'Não foi possível falar com o servidor. Confira a internet e tente de novo.',
    retryIn: (minutes: number) => `Tente de novo em ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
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
