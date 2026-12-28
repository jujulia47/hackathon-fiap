import type { CompletionMessageKey, DayPeriod, Greeting, PostponeSuggestionKind, RuleErrorCode, TaskCategory } from '@hackathon/core';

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
    // A build without the two public settings (EAS profile or .env.local): it opens on this, without crashing.
    configError: 'Esta versão do app está sem configuração',
    configErrorDescription:
      'Faltam EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Gere o app de novo com o perfil do eas.json ou preencha o .env.local.',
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
    /** The tag of a postponed task (B4-5): "Adiada para 16h30". */
    postponedTag: (time: string) => `Adiada para ${time}`,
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
    // The progress ring: done and awaiting confirmation count (dayProgress in the core).
    progress: {
      child: { title: 'Um passo de cada vez', count: (done: number, total: number) => `${done} de ${total} feitas hoje` },
      teen: { title: 'Progresso de hoje', count: (done: number, total: number) => `${done} de ${total} feitas` },
    },
    dayTitle: { child: 'Seu dia, no seu ritmo', teen: 'Seu dia' },
    activities: (count: number) => (count === 1 ? '1 atividade' : `${count} atividades`),
    /** The details line of the "Agora" card: "Escola · 3 etapas · às 15h". */
    nowDetails: (parts: string[]) => parts.join(' · '),
    /** The "Agora" card's button, by the occurrence's case. */
    nowAction: { todo: 'Começar', in_progress: 'Continuar', paused: 'Retomar', in_review: 'Ajustar' },
    nowActionBusy: { todo: 'Começando…', paused: 'Retomando…' },
    seeRestOfDay: 'Ver o resto do dia',
    hideRestOfDay: 'Esconder o resto do dia',
    periods: { morning: 'Manhã', afternoon: 'Tarde', evening: 'Fim do dia', night: 'Noite' } satisfies Record<DayPeriod, string>,
    // Choice groups (B4-4): "Escolha 1 de 3" and "Escolha a ordem". No pressure in the tone.
    choice: {
      title: 'Você escolhe',
      tone: { child: 'Escolha a que quiser fazer hoje.', teen: 'Escolha uma para hoje.' },
      /** The option's spoken name: "Arrumar a cama, 10 cristais". */
      optionLabel: (title: string, crystals: string) => `${title}, ${crystals}`,
      optionHint: 'Escolhe esta tarefa para hoje',
      chosen: 'Escolhida',
      choosing: 'Escolhendo…',
      change: 'Trocar',
      changeHint: 'Mostra as opções de novo. Dá para trocar até começar.',
      keep: 'Manter esta',
      /** The line under a chosen task: "Você escolheu · Ajudar em casa". */
      chosenFrom: (group: string) => `Você escolheu · ${group}`,
    },
    order: {
      title: 'Escolha a ordem',
      tone: { child: 'Escolha a que quiser fazer primeiro.', teen: 'Escolha a ordem que preferir.' },
      position: (index: number, count: number) => `${index} de ${count}`,
      up: (title: string) => `Subir ${title}`,
      down: (title: string) => `Descer ${title}`,
      /** Announced after a move, for whoever does not see the list change. */
      moved: (title: string, index: number, count: number) => `${title} agora é a ${index} de ${count}`,
      done: 'Pronto',
      saving: 'Salvando…',
      edit: 'Mudar a ordem',
      saved: (group: string) => `${group}: na sua ordem`,
    },
  },
  // Postponing (B4-5): the sheet of "Adiar", from the "Agora" card and the task. No pressure.
  postpone: {
    action: 'Adiar',
    actionHint: 'Mostra outros horários para hoje',
    title: 'Ainda dá tempo. Quer escolher outro horário?',
    suggestions: {
      in_15: 'Daqui a 15 min',
      in_30: 'Daqui a 30 min',
      in_60: 'Daqui a 1 hora',
      after_lunch: 'Depois do almoço',
      after_dinner: 'Depois do jantar',
    } satisfies Record<PostponeSuggestionKind, string>,
    /** An option, spoken and shown: "Daqui a 15 min, às 10h20". */
    option: (label: string, time: string) => `${label}, às ${time}`,
    other: 'Outro horário',
    otherHint: 'Escolhe a hora e os minutos',
    picker: 'Novo horário',
    hour: 'Hora',
    minutes: 'Minutos',
    later: { hour: 'Uma hora mais tarde', minutes: 'Cinco minutos mais tarde' },
    earlier: { hour: 'Uma hora mais cedo', minutes: 'Cinco minutos mais cedo' },
    backToSuggestions: 'Voltar às sugestões',
    confirm: (time: string) => `Adiar para ${time}`,
    busy: 'Adiando…',
    cancel: 'Cancelar',
    /** Said after the postpone, for whoever does not see the card change. */
    done: (time: string) => `Combinado. A tarefa ficou para ${time}.`,
    limitReached: {
      child: 'Hoje você já trocou o horário. Dá para fazer agora ou conversar com quem cuida de você.',
      teen: 'Você já trocou o horário hoje. Dá para fazer agora ou combinar com seus responsáveis.',
    },
    noTimeLeft: 'Hoje não tem mais horário para escolher. Dá para fazer agora.',
  },
  // Reminders (B4-6, ADR-010): local notifications. They show only the first name and the task's
  // title, never more about the child. No pressure.
  reminders: {
    due: {
      title: (task: string) => `Agora: ${task}`,
      body: (name: string) => `Oi, ${name}! Quando quiser, é só tocar para abrir.`,
    },
    paused: {
      title: (task: string) => `${task} está pausada`,
      body: () => 'Quer retomar ou adiar?',
    },
    choice: {
      title: (group: string) => `Você escolhe: ${group}`,
      body: () => 'Escolha a que quiser fazer hoje.',
    },
    own: {
      title: (title: string) => title,
      body: () => 'Seu lembrete.',
    },
    channel: 'Lembretes das tarefas',
    channelDescription: 'Um aviso na hora de cada tarefa do dia.',
    intro: {
      title: 'Posso te avisar na hora das tarefas?',
      body: 'Um aviso no celular na hora de cada tarefa, mesmo sem internet. Ele mostra só o seu primeiro nome e o nome da tarefa.',
      allow: 'Ativar avisos',
      later: 'Agora não',
    },
    activating: 'Ativando…',
    off: {
      denied: 'Os avisos das tarefas estão desligados. Dá para ligar nas configurações do celular.',
      openSettings: 'Abrir configurações',
      notAsked: 'Quer um aviso na hora de cada tarefa?',
      allow: 'Ativar avisos',
    },
  },
  // "Meus cristais" (B4-7): the balance, on the way and the statement, in the child's words.
  crystals: {
    title: 'Meus cristais',
    back: 'Voltar para o Meu dia',
    /** The chip in "Meu dia": the balance, and where it leads. */
    open: (amount: number) => `Seus cristais: ${amount}. Abrir Meus cristais`,
    balance: 'Seu saldo',
    onTheWayHint: 'Chegam quando quem cuida de você confirmar a tarefa.',
    history: 'O que aconteceu',
    loading: 'Carregando seus cristais…',
    loadError: 'Não deu para abrir seus cristais',
    empty: {
      title: 'Seus cristais vão aparecer aqui',
      description: 'Cada tarefa feita traz cristais. Eles aparecem nesta lista.',
    },
    more: 'Ver mais',
    loadingMore: 'Carregando mais…',
    lines: {
      correction: 'Ajuste da revisão',
      redemption: 'Troca na loja',
      adjustment: 'Ajuste da família',
    },
    familyCovered: (amount: number) => `Sua família cobriu ${amount}`,
    when: {
      today: (hour: string) => `hoje, ${hour}`,
      yesterday: (hour: string) => `ontem, ${hour}`,
      other: (date: string, hour: string) => `${date}, ${hour}`,
    },
    /** What a screen reader says for the amount: the sign in words. */
    amountLabel: (amount: number) => {
      const crystals = Math.abs(amount) === 1 ? '1 cristal' : `${Math.abs(amount)} cristais`;
      return amount < 0 ? `menos ${crystals}` : `mais ${crystals}`;
    },
  },
  // The guided task (/task/[id]): steps, suggested time, help, focus mode and the read-only states.
  task: {
    back: 'Voltar para o Meu dia',
    notFound: 'Não encontramos esta tarefa no seu dia.',
    loading: 'Carregando a tarefa…',
    loadError: 'Não deu para abrir a tarefa',
    start: 'Começar',
    starting: 'Começando…',
    pause: 'Pausar',
    pausing: 'Pausando…',
    resume: 'Retomar',
    resuming: 'Retomando…',
    complete: 'Concluir',
    completing: 'Concluindo…',
    adjust: 'Ajustar',
    adjusting: 'Ajustando…',
    askHelp: 'Pedir ajuda',
    askingHelp: 'Pedindo ajuda…',
    focus: 'Modo foco',
    stop: 'Parar',
    stopping: 'Parando…',
    steps: 'Etapas',
    /** The checkbox of a step, read as one: "Etapa 2 de 3: Guardar o estojo". */
    stepLabel: (number: number, total: number, text: string) => `Etapa ${number} de ${total}: ${text}`,
    currentStep: 'Etapa de agora',
    allStepsDone: 'Todas as etapas feitas.',
    /** Completing with steps left: asked kindly, never blocked. */
    stepsLeft: (count: number) =>
      count === 1 ? 'Falta 1 etapa. Quer concluir assim mesmo?' : `Faltam ${count} etapas. Quer concluir assim mesmo?`,
    completeAnyway: 'Concluir assim mesmo',
    keepGoing: 'Continuar as etapas',
    helpRequested: 'Pedi ajuda para quem cuida de você. Enquanto a ajuda não vem, que tal tentar o próximo passo?',
    helpArrived: 'A ajuda chegou!',
    pastTime: 'Ainda dá tempo.',
    pausedNote: 'As etapas feitas ficam guardadas.',
    // What each read-only status says (docs/design-system README, tom de voz).
    readOnly: {
      child: {
        awaiting_confirmation: 'Você terminou! Agora quem cuida de você vai conferir.',
        done: 'Tarefa feita. Os cristais já estão no seu saldo.',
        not_done: 'Esta ficou para outro dia. Amanhã tem mais.',
        canceled: 'Quem cuida de você cancelou esta tarefa. Não precisa fazer.',
      },
      teen: {
        awaiting_confirmation: 'Concluída. Falta a conferência.',
        done: 'Concluída. Cristais no saldo.',
        not_done: 'Não realizada.',
        canceled: 'Cancelada pelos responsáveis.',
      },
    },
    review: {
      child: 'Vamos ajustar?',
      teen: 'Ajuste pedido.',
    },
    /** After completing: the crystals (the key comes from completionMessage in the core). */
    completion: {
      crystals_earned: (crystals: number) => (crystals === 1 ? '+1 cristal!' : `+${crystals} cristais!`),
      crystals_on_the_way: (crystals: number) => (crystals === 1 ? '+1 cristal a caminho' : `+${crystals} cristais a caminho`),
    } satisfies Record<CompletionMessageKey, (crystals: number) => string>,
    completionNote: {
      crystals_earned: 'Os cristais já estão no seu saldo.',
      crystals_on_the_way: 'Um responsável vai conferir a tarefa. Depois, os cristais entram no seu saldo.',
    } satisfies Record<CompletionMessageKey, string>,
    timer: {
      label: 'Tempo sugerido',
      /** Read by screen readers, once a minute: "Faltam 5 minutos". */
      remaining: (minutes: number) => (minutes === 1 ? 'Falta 1 minuto' : `Faltam ${minutes} minutos`),
      finished: 'Continue no seu ritmo.',
      paused: 'Pausado',
      pause: 'Pausar o tempo',
      resume: 'Retomar o tempo',
    },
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
      already_corrected: 'Outro responsável já corrigiu esta aprovação.',
      choice_locked: 'Você já começou essa tarefa, então ela fica sendo a de hoje.',
      choice_required: 'Primeiro escolha qual tarefa você quer fazer.',
      postpone_time_invalid: 'Esse horário já passou ou fica para outro dia. Escolha um horário de hoje.',
    } satisfies Record<RuleErrorCode, string>,
    infrastructure: 'Não foi possível falar com o servidor. Confira a internet e tente de novo.',
    retryIn: (minutes: number) => `Tente de novo em ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
  },
  ui: {
    loading: 'Carregando…',
    retry: 'Tentar de novo',
    close: 'Fechar',
    cancel: 'Cancelar',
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
  // The same names as the web (apps/web/src/messages/pt-BR.ts, tasks.categories).
  categories: {
    home: 'Casa',
    school: 'Escola',
    self_care: 'Cuidado pessoal',
    family: 'Família',
    leisure: 'Lazer',
  } satisfies Record<TaskCategory, string>,
  // The TaskCard's mark at the right, read with the card.
  statusMark: {
    done: 'Feita',
    awaiting_confirmation: 'Esperando conferência',
    todo: 'A fazer',
  },
  taskCard: {
    /** The line under the title: "16h30 · 10 cristais · com conferência" (the crystal is an icon on screen). */
    withConfirmation: 'com conferência',
  },
  // The bottom menu of the child's app (blocks 4 and 5 bring Mapa, Loja and Diário).
  tabBar: {
    label: 'Menu',
    tabs: { today: 'Hoje', map: 'Mapa', shop: 'Loja', journal: 'Diário' },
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
