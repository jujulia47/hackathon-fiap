# ADR-010 · Lembretes locais no celular; alertas no app para os pais

**Contexto:** a criança precisa de lembrete no horário mesmo sem internet; push exige configuração extra.
**Decisão:** lembretes da criança como notificações locais (Expo Notifications) agendadas a partir das ocorrências do dia. Pais recebem alertas na central do app com tempo real. Push para os pais é extra.
**Consequências:** lembretes funcionam offline; sem servidor de push no escopo principal.

**Complemento do B4-6 (30/12/2026), os lembretes da criança:**
- O core decide o que agendar (`planReminders`, em `packages/core/src/reminders`) a partir das ocorrências de hoje, dos dias de grupo e do agora; o celular só aplica a diferença (`diffReminders`) ao que o sistema já tem. Cada lembrete tem um identificador estável (`reminder:occurrence:<id>:due`, `:paused`, `reminder:choice:<id>`, `reminder:own:<id>`), então agendar de novo substitui, nunca duplica. O app só mexe nos identificadores com o prefixo `reminder:`.
- O que vira lembrete: a ocorrência a fazer de hoje no horário dela (no novo horário depois de adiada); a pausada `pausedReminderMinutes` (30, em `rules_config`) depois da pausa, com "Quer retomar ou adiar?"; um "Escolha 1 de 3" ainda sem escolha, um só lembrete no horário da primeira opção, que abre o Meu dia. Horário que já passou e o que não é de hoje ficam de fora. No máximo 50 agendados (o iOS guarda 64).
- O celular agenda de novo quando o Meu dia muda (tempo real, adiamento, escolha, conclusão, cancelamento: tudo relê o dia), quando o dia vira, quando a permissão chega, quando o modo foco termina e ao voltar ao primeiro plano. Sem internet, o que já está agendado continua valendo.
- O texto mostra só o primeiro nome e o título da tarefa. O toque abre a tarefa (`/task/<id>`) com o app aberto ou fechado.
- Modo foco: os lembretes continuam agendados, e o handler de primeiro plano não mostra os do app enquanto o foco está ligado. Quando o foco termina, o que caiu dentro dele volta uma vez, 5 s depois, se a tarefa ainda está a fazer (ou pausada, ou o grupo sem escolha); o resto é descartado. Com o app em segundo plano o sistema mostra normalmente: o foco só existe com a tela da tarefa aberta.
- Canal Android próprio, "Lembretes das tarefas", importância alta, som padrão do sistema (`reminderSound()` é o gancho dos sons do bloco 6). Entrega `bestEffort`, sem `SCHEDULE_EXACT_ALARM`: com o celular em economia de bateria o aviso pode atrasar alguns minutos. O app não vibra por conta própria (VIBRATE segue bloqueada no app.json).
- A permissão é pedida no momento certo: a primeira vez que o Meu dia tem uma tarefa com horário ainda por vir, uma folha curta explica o porquê antes do diálogo do sistema. "Agora não" fica guardado no celular; uma linha discreta no Meu dia oferece ativar depois ou abre as configurações do celular quando o sistema não pergunta mais.
- Os lembretes do adolescente (bloco 7) já têm lugar no modelo (`ownReminders`, tipo `own`); a lista ainda é vazia.
- Verificação manual no celular: docs/verificacao-lembretes-no-celular.md.
