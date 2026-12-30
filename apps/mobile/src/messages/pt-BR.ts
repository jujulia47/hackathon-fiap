import type {
  BadgeType,
  ChildMode,
  CompletionMessageKey,
  DayPeriod,
  Greeting,
  Mark,
  PostponeSuggestionKind,
  RegionFog,
  RuleErrorCode,
  SkillLevel,
  SkillResult,
  SystemNoticeKind,
  TaskCategory,
} from '@hackathon/core';

/** The words of a notice of "O que mudou", already said (guardian-labels: noticeLine). The same as the web's. */
export interface NoticeWords {
  child: string;
  title: string;
  guardian: string;
  /** The new time of a guardian's postpone, in the family's time zone. */
  time: string | null;
  /** The skill's name (a level change, a skill's badge, a confidence suggestion). */
  skill: string;
  /** The level reached, in a sentence ("com lembrete"). */
  level: string;
  /** The badge's name, with its skill when it has one ("Por conta própria · Organização"). */
  badge: string;
}

export const messages = {
  welcome: {
    title: 'Que bom ter você aqui!',
    description: 'Aqui você acompanha suas tarefas, um passo de cada vez.',
    haveCode: 'Tenho um código',
    /** "Quem vai usar este celular?" (mapa de telas): the child's code, or the guardian's login. */
    who: 'Quem vai usar este celular?',
    child: 'Sou criança',
    guardian: 'Sou responsável',
  },
  /** "Sou responsável" (B4-8): the same account as the web, the same messages as its login. */
  guardianLogin: {
    title: 'Entrar como responsável',
    description: 'Use o e-mail e a senha da sua conta. No celular você vê os alertas e as confirmações; as tarefas são criadas na web.',
    email: 'E-mail',
    password: 'Senha',
    showPassword: 'Mostrar senha',
    hidePassword: 'Esconder senha',
    submit: 'Entrar',
    submitting: 'Entrando…',
    back: 'Voltar',
    errorTitle: 'Não deu para entrar',
    fields: { email_required: 'Informe o e-mail.', password_required: 'Informe a senha.' },
    failures: {
      invalid_credentials: 'E-mail ou senha não conferem.',
      rate_limited: 'Foram muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
      unknown: 'Não foi possível concluir agora. Tente de novo em instantes.',
      no_family: 'Esta conta ainda não tem uma família. Termine o cadastro na web e entre de novo.',
    },
  },
  /** The guardian's area on the phone (B4-8): alerts, confirmations and children. */
  guardian: {
    tabsLabel: 'Área do responsável',
    tabs: { alerts: 'Alertas', confirmations: 'Confirmações', children: 'Filhos' },
    /** Read with the tab: "Alertas, 3 novos". */
    tabCount: (count: number) => (count === 1 ? '1 novo' : `${count} novos`),
    hello: (name: string) => `Olá, ${name}`,
    signOut: 'Sair',
    signOutConfirm: 'Sair deste celular?',
    signOutDescription: 'Para entrar de novo, use o seu e-mail e a sua senha.',
    signingOut: 'Saindo…',
    actionErrorTitle: 'Não deu para concluir',
    alerts: {
      title: 'Alertas',
      loading: 'Carregando os alertas…',
      loadError: 'Não deu para carregar os alertas',
      emptyTitle: 'Tudo tranquilo por aqui',
      emptyDescription: 'Quando uma criança pedir ajuda ou o sistema mudar algo sozinho, aparece aqui.',
      help: {
        title: 'Pedidos de ajuda',
        empty: 'Nenhum pedido de ajuda aberto.',
        line: (child: string, title: string) => `${child} pediu ajuda em ${title}`,
        step: (position: number) => `No passo ${position + 1}`,
        attend: 'Marcar como atendido',
        attendLabel: (child: string, title: string) => `Marcar como atendido o pedido de ${child} em ${title}`,
        attending: 'Marcando…',
        attended: (child: string) => `Pronto: ${child} vai ver "A ajuda chegou!".`,
      },
      system: {
        title: 'O que mudou',
        empty: 'Nada mudou sem você por enquanto.',
        unread: 'Não lida',
        markRead: 'Marcar como lida',
        markReadLabel: (line: string) => `Marcar como lida: ${line}`,
        markAllRead: 'Marcar todas como lidas',
        marking: 'Marcando…',
        someone: 'uma criança',
        someTask: 'Uma tarefa',
        someGuardian: 'Outro responsável',
        /** One sentence per kind, the same as the web's (SYSTEM_NOTICE_KINDS). */
        kinds: {
          auto_approved: ({ child, title }: NoticeWords) => `${title} de ${child} foi confirmada automaticamente depois de 24 horas.`,
          expired: ({ child, title }: NoticeWords) => `${title} de ${child} ficou como não realizada no fim do dia.`,
          returned_to_todo: ({ child, title }: NoticeWords) => `${title} de ${child} estava pausada e voltou para a lista.`,
          canceled_by_routine: ({ child, title }: NoticeWords) => `${title} de ${child} saiu do dia porque a rotina mudou.`,
          reactivated: ({ child, title }: NoticeWords) => `${title} de ${child} voltou para o dia porque a rotina mudou.`,
          confirmation_released: ({ child, title }: NoticeWords) => `${title} de ${child} deixou de pedir confirmação.`,
          confirmation_restored: ({ child, title }: NoticeWords) => `${title} de ${child} voltou a pedir confirmação.`,
          device_disconnected: ({ child }: NoticeWords) => `O celular de ${child} foi desconectado por falta de uso.`,
          approval_corrected: ({ child, title, guardian }: NoticeWords) =>
            `${guardian} corrigiu a aprovação de ${title} de ${child}. A tarefa voltou para refazer.`,
          time_changed: ({ child, title, guardian, time }: NoticeWords) =>
            time
              ? `${guardian} mudou o horário de hoje de ${title} de ${child} para ${time}.`
              : `${guardian} mudou o horário de hoje de ${title} de ${child}.`,
          level_up: ({ child, skill, level }: NoticeWords) => `${skill} de ${child} subiu para ${level}.`,
          level_down: ({ child, skill, level }: NoticeWords) => `${skill} de ${child} voltou para ${level}. É hora de praticar de novo.`,
          badge_earned: ({ child, badge }: NoticeWords) => `${child} ganhou o carimbo ${badge}.`,
          confirmation_release_suggested: ({ child, title }: NoticeWords) =>
            `${child} já faz ${title} por conta própria. Quer que essa tarefa não precise mais de conferência? Responda na web, em Alertas.`,
          confirmation_restore_suggested: ({ child, title, skill }: NoticeWords) =>
            `${skill} de ${child} voltou um degrau e ${title} está sem conferência. Quer pedir a conferência de novo? Dá para mudar na tarefa.`,
        } satisfies Record<SystemNoticeKind, (words: NoticeWords) => string>,
        levels: { with_help: 'com ajuda', with_reminder: 'com lembrete', independent: 'sozinho' } satisfies Record<SkillLevel, string>,
        badges: {
          first_task: 'Começo da jornada',
          step_by_step: 'Passo a passo',
          focus: 'Concentração',
          path_opened: 'Caminho aberto',
          on_my_own: 'Por conta própria',
          trust: 'Confiança',
          map_revealed: 'Mapa revelado',
          did_not_give_up: 'Não desisti',
          i_decide: 'Eu decido',
          prepared: 'Preparado',
          family_moment: 'Momento em família',
          my_proposal: 'Minha proposta',
          new_agreement: 'Novo combinado',
          my_week: 'Minha semana',
        } satisfies Record<BadgeType, string>,
        badgeOfSkill: (badge: string, skill: string) => `${badge} · ${skill}`,
        someSkill: 'Uma habilidade',
        someLevel: 'outro nível',
        someBadge: 'novo',
      },
      elapsed: {
        now: 'agora',
        minute: (count: number) => (count === 1 ? 'há 1 minuto' : `há ${count} minutos`),
        hour: (count: number) => (count === 1 ? 'há 1 hora' : `há ${count} horas`),
        day: (count: number) => (count === 1 ? 'há 1 dia' : `há ${count} dias`),
      },
    },
    confirmations: {
      title: 'Confirmações',
      loading: 'Carregando as confirmações…',
      loadError: 'Não deu para carregar as confirmações',
      emptyTitle: 'Nada esperando por você',
      emptyDescription: 'Quando uma criança terminar uma tarefa que pede confirmação, ela aparece aqui.',
      childCount: (count: number) => (count === 1 ? '1 tarefa' : `${count} tarefas`),
      select: (title: string) => `Selecionar ${title}`,
      selectAll: 'Selecionar todas',
      selectedCount: (count: number) =>
        count === 0 ? 'Nenhuma selecionada' : count === 1 ? '1 selecionada' : `${count} selecionadas`,
      confirmSelected: 'Confirmar selecionadas',
      confirm: 'Confirmar',
      confirmLabel: (title: string, child: string) => `Confirmar ${title} de ${child}`,
      confirming: 'Confirmando…',
      requestRevision: 'Pedir revisão',
      requestRevisionLabel: (title: string, child: string) => `Pedir revisão de ${title} de ${child}`,
      completedToday: (time: string) => `Concluída hoje às ${time}`,
      completedYesterday: (time: string) => `Concluída ontem às ${time}`,
      completedOn: (date: string, time: string) => `Concluída em ${date} às ${time}`,
      marks: { independent: 'Sozinho', reminded: 'Com lembrete', helped: 'Com ajuda' } satisfies Record<Mark, string>,
      result: {
        approvedOne: (title: string) => `Confirmada: ${title}.`,
        approved: (count: number) => (count === 1 ? '1 confirmada.' : `${count} confirmadas.`),
        alreadyBy: (name: string, time: string) => `1 já tinha sido confirmada por ${name} às ${time}.`,
        alreadyAutomatically: (time: string) => `1 já tinha sido confirmada automaticamente às ${time}.`,
        alreadyOne: '1 já tinha sido confirmada.',
        alreadyMany: (count: number) => `${count} já tinham sido confirmadas por outra pessoa.`,
        notFound: (count: number) =>
          count === 1 ? '1 não foi encontrada: pode ter sido removida.' : `${count} não foram encontradas: podem ter sido removidas.`,
        failed: (count: number) =>
          count === 1 ? '1 mudou de estado e não foi confirmada.' : `${count} mudaram de estado e não foram confirmadas.`,
      },
      revision: {
        title: 'Pedir revisão',
        description: (title: string, child: string) => `"${title}" volta para ${child} como "Vamos ajustar?", com a sua nota.`,
        noteLabel: 'O que precisa ajustar?',
        noteHint: (max: number) => `A criança lê esta nota. Diga o que falta, com carinho. Até ${max} caracteres.`,
        submit: 'Pedir revisão',
        sending: 'Enviando…',
        noteRequired: 'Escreva o que precisa ajustar.',
        noteTooLong: (max: number) => `Use até ${max} caracteres.`,
        counter: (used: number, max: number) => `${used} de ${max}`,
        sent: (title: string, child: string) => `Revisão pedida: "${title}" voltou para ${child}.`,
      },
    },
    children: {
      title: 'Filhos',
      loading: 'Carregando os filhos…',
      loadError: 'Não deu para carregar os filhos',
      emptyTitle: 'Nenhum filho cadastrado',
      emptyDescription: 'Cadastre os filhos na web; eles aparecem aqui.',
      balanceLabel: (name: string, amount: number) => `${name} tem ${amount === 1 ? '1 cristal' : `${amount} cristais`}`,
      paired: 'Celular conectado',
      notPaired: 'Sem celular conectado',
      useAs: (name: string) => `Usar como ${name}`,
      useAsHint: 'Abre o app da criança neste celular. O que ela fizer fica registrado como dela. Para voltar, use a sua biometria ou senha.',
    },
  },
  /** "Usar como [filho]" (B4-8, ADR-019): the child's area on the guardian's phone and the way back. */
  childMode: {
    exitButton: 'Sair do modo criança',
    exitTitle: 'Voltar para a área do responsável',
    exitDescription: (guardian: string) => `Só ${guardian} pode sair. Confirme com a biometria ou com a senha da conta.`,
    exitDescriptionPassword: (guardian: string) => `Só ${guardian} pode sair. Confirme com a senha da conta.`,
    biometrics: 'Usar biometria',
    biometricsPrompt: 'Confirme para sair do modo criança',
    biometricsFailed: 'A biometria não confirmou. Tente de novo ou use a senha.',
    password: 'Senha da conta',
    submit: 'Sair do modo criança',
    checking: 'Conferindo…',
    stay: 'Continuar no modo criança',
    failures: {
      invalid_credentials: 'A senha não confere.',
      rate_limited: 'Foram muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
      unknown: 'Não foi possível conferir agora. Tente de novo em instantes.',
      password_required: 'Informe a senha.',
    },
  },
  /**
   * "Área dos pais" on the child's paired phone (B5-0, ADR-019): a guardian of the family enters with
   * the password for a while; the phone stays the child's. Back to the child asks for nothing.
   */
  parentsArea: {
    open: 'Área dos pais',
    openHint: 'Pede o e-mail e a senha de um responsável',
    title: 'Área dos pais',
    description: (child: string) =>
      `Para quem cuida de ${child}: entre com o seu e-mail e a sua senha. O celular continua conectado a ${child}.`,
    otherFamily: (child: string) => `Esta conta não é de um responsável de ${child}. O celular continua de ${child}.`,
    back: (child: string) => `Voltar para ${child}`,
    backHint: 'Fecha a área dos pais neste celular',
    /** Said on "Meu dia" when the guardian's session ended by itself. */
    ended: {
      idle: (minutes: number) => `A área dos pais fechou depois de ${minutes} minutos sem uso.`,
      background: 'A área dos pais fechou porque o app ficou em segundo plano.',
    },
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
    guardianPhone: 'Este celular está com a conta de um responsável. Para conectar o celular de uma criança, saia da conta antes.',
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
  // "Meu progresso" (B5-2): the skills, the footprint trail and the level. The first screen of the
  // future Mapa tab. The teen mode says the same, more directly, with the week's summary.
  progress: {
    /** The button beside the CrystalChip in "Meu dia". */
    open: { child: 'Meu progresso', teen: 'Progresso' } satisfies Record<ChildMode, string>,
    openHint: 'Mostra suas habilidades e suas pegadas',
    title: { child: 'Meu progresso', teen: 'Progresso' } satisfies Record<ChildMode, string>,
    intro: {
      child: 'Cada tarefa feita deixa uma pegada. Quanto mais você faz sozinho, mais o mapa se revela.',
      teen: 'Cada tarefa deixa uma pegada. O nível sobe com o que você faz sozinho.',
    } satisfies Record<ChildMode, string>,
    back: 'Voltar',
    backToList: { child: 'Voltar para Meu progresso', teen: 'Voltar para Progresso' } satisfies Record<ChildMode, string>,
    loading: 'Carregando suas habilidades…',
    loadError: 'Não deu para abrir suas habilidades',
    notFound: 'Não encontramos esta habilidade.',
    empty: {
      title: 'Suas habilidades vão aparecer aqui',
      description: 'Quando você fizer as tarefas, as pegadas de cada habilidade aparecem nesta tela.',
    },
    /** The level in words, as a heading of the card. */
    levels: { with_help: 'Com ajuda', with_reminder: 'Com lembrete', independent: 'Sozinho' } satisfies Record<SkillLevel, string>,
    /** The 3 steps, read as one: "Nível 2 de 3: com lembrete". */
    steps: (step: number, level: string) => `Nível ${step} de 3: ${level.toLowerCase()}`,
    /** Toward which level the footprints count: with_reminder counts reminded and alone. */
    towards: { with_reminder: 'com lembrete ou sozinho', independent: 'sozinho' } satisfies Record<Exclude<SkillLevel, 'with_help'>, string>,
    /** "4 de 5 sozinho para revelar a próxima parte do mapa". */
    goal: {
      child: (have: string, of: number, towards: string) => `${have} de ${of} ${towards} para revelar a próxima parte do mapa`,
      teen: (have: string, of: number, towards: string) => `${have} de ${of} ${towards} para o próximo nível`,
    },
    /** "Faltam 2 pegadas sozinho para subir". */
    missing: {
      child: (missing: number, towards: string) =>
        missing === 1 ? `Falta 1 pegada ${towards} para subir` : `Faltam ${missing} pegadas ${towards} para subir`,
      teen: (missing: number, towards: string) =>
        missing === 1 ? `Falta 1 ${towards} para subir de nível` : `Faltam ${missing} ${towards} para subir de nível`,
    },
    top: {
      child: 'Você já faz sozinho. Continue praticando!',
      teen: 'Nível máximo: você já faz sozinho. Siga praticando.',
    } satisfies Record<ChildMode, string>,
    /** The teen's week: "Praticou Organização em 5 dos 7 dias". */
    week: (skill: string, days: number) => (days === 1 ? `Praticou ${skill} em 1 dos 7 dias` : `Praticou ${skill} em ${days} dos 7 dias`),
    /** Each footprint's mark, in words (lower case, inside sentences). */
    results: {
      independent: 'sozinho',
      reminded: 'com lembrete',
      helped: 'com ajuda',
      not_done: 'não feita',
    } satisfies Record<SkillResult, string>,
    half: 'meia pegada',
    /** The trail read as one: "Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita". */
    trail: (total: number, parts: string[]) => (total === 1 ? `Última 1: ${parts.join(', ')}` : `Últimas ${total}: ${parts.join(', ')}`),
    trailPart: (count: number, result: string) => `${count} ${result}`,
    noFootprints: { child: 'Ainda sem pegadas. A primeira vem com a próxima tarefa.', teen: 'Sem pegadas ainda.' } satisfies Record<ChildMode, string>,
    noFootprintsLabel: 'Ainda sem pegadas',
    /** One footprint for TalkBack: "Sozinho, Preparar a mochila, ontem". */
    footprintLabel: (result: string, task: string, day: string, half: boolean) =>
      [result.charAt(0).toUpperCase() + result.slice(1), task, day, half ? 'meia pegada' : null].filter(Boolean).join(', '),
    /** A footprint in the detail: "Preparar a mochila · ontem · sozinho". */
    footprintLine: (task: string, day: string, result: string) => `${task} · ${day} · ${result}`,
    day: {
      today: 'hoje',
      yesterday: 'ontem',
      other: (date: string) => date,
    },
    /** The card's button: opens the skill's detail. */
    openSkill: (skill: string) => `Ver as pegadas de ${skill}`,
    footprintsTitle: { child: 'Suas pegadas', teen: 'Pegadas' } satisfies Record<ChildMode, string>,
    footprintsHint: 'Da mais nova para a mais antiga.',
  },
  // The Mapa tab (B5-3): each skill a region of the map, covered by fog by its level; the atlas in
  // the teen mode, with level markers instead of the fog.
  map: {
    title: { child: 'Mapa', teen: 'Atlas' } satisfies Record<ChildMode, string>,
    intro: {
      child: 'Cada região é uma habilidade. Quanto mais você faz sozinho, mais a névoa some.',
      teen: 'Cada região é uma habilidade, com o seu nível marcado.',
    } satisfies Record<ChildMode, string>,
    seeList: 'Ver em lista',
    loading: 'Carregando o mapa…',
    loadError: 'Não deu para abrir o mapa',
    empty: {
      title: 'O mapa aparece com as suas habilidades',
      description: 'Quando você tiver tarefas que treinam uma habilidade, a região dela aparece aqui.',
    },
    /** The regions, for TalkBack: "Mapa, 5 regiões". */
    regionsLabel: (mode: ChildMode, count: number) =>
      `${mode === 'teen' ? 'Atlas' : 'Mapa'}, ${count === 1 ? '1 região' : `${count} regiões`}`,
    fog: {
      dense: 'névoa densa',
      partial: 'névoa parcial',
      light: 'névoa leve',
      none: 'região revelada',
    } satisfies Record<RegionFog, string>,
    /** "Organização, com lembrete, névoa parcial". */
    regionLabel: (name: string, level: string, fog: string) => `${name}, ${level.toLowerCase()}, ${fog}`,
    /** The atlas: "Organização, com lembrete, nível 2 de 3", and ", voltou um nível" after a drop. */
    atlasLabel: (name: string, level: string, step: number, dropped: boolean) =>
      `${name}, ${level.toLowerCase()}, nível ${step} de 3${dropped ? ', voltou um nível' : ''}`,
    regionHint: 'Toque para ver as pegadas',
    /** More than 8 skills: the rest is only in the list. */
    moreInList: (count: number) => (count === 1 ? 'Mais 1 habilidade na lista' : `Mais ${count} habilidades na lista`),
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
