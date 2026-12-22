# ADR-010 · Lembretes locais no celular; alertas no app para os pais

**Contexto:** a criança precisa de lembrete no horário mesmo sem internet; push exige configuração extra.
**Decisão:** lembretes da criança como notificações locais (Expo Notifications) agendadas a partir das ocorrências do dia. Pais recebem alertas na central do app com tempo real. Push para os pais é extra.
**Consequências:** lembretes funcionam offline; sem servidor de push no escopo principal.
