# ADR-009 · RTK Query com Realtime

**Contexto:** várias pessoas mudam os mesmos dados (fila de confirmações, saldo, Meu dia). Fase 4 já usou RTK Query.
**Decisão:** RTK Query nos dois apps; assinaturas do Supabase Realtime dentro dos endpoints atualizam o cache. Os endpoints chamam os repositórios do `infrastructure` (`queryFn`), nunca o Supabase direto.
**Consequências:** padrão conhecido; menos estado manual. Assinaturas só nas telas que precisam.
**Complemento (26/12/2026):**
- **O canal só avisa:** o Realtime diz que algo mudou, o hook invalida a tag do RTK Query e a tela relê pelo repositório (as regras de leitura continuam todas na RLS). O canal fecha quando o app vai para o segundo plano e reabre na volta com uma releitura, porque o que mudou no meio não é reenviado.
- **Publicação:** a `supabase_realtime` tem `occurrences`, `tasks` e `help_requests`, cada tabela entrando por migração.
- **Celular:** o Meu dia e a tarefa guiada estão em tempo real.
- **CI:** sobe o Realtime com o resto do Supabase e espera o ping dele antes dos testes. Logo depois de um `db reset` o Realtime perde as primeiras mudanças, então os testes de integração chamam `warmUpRealtime` antes.
- **Web:** o tempo real entra no bloco 4.
**Complemento do B4-2 (26/12/2026), a web:**
- **Um canal por família:** o endpoint `familyLive` do RTK Query abre um canal com `occurrences`, `tasks`, `help_requests`, `audit_log` e `devices`. Quem assina é o shell da área dos responsáveis (`LiveAppShell`); o canal fecha quando o shell sai (`keepUnusedDataFor: 0`). Cada tabela invalida as suas tags (`TAGS_BY_SOURCE`), e cada (re)conexão invalida todas, porque o que mudou com o canal caído não é reenviado.
- **Publicação:** entram `audit_log` (o que o sistema fez, para a central de alertas) e `devices` (o pareamento deixa de consultar a cada 3 s; a consulta fica como reserva enquanto o canal não está vivo). A RLS e os privilégios de coluna valem para quem assina: `devices.auth_user_id` não chega à web (teste de integração).
- **Só INSERT e UPDATE:** o Realtime não consegue conferir uma linha apagada contra a RLS nem contra o filtro, então uma exclusão em qualquer família chegaria a todos os assinantes. O app não apaga essas linhas.
- **Token antes de entrar:** no navegador a sessão vem dos cookies de forma assíncrona. O canal só entra depois de `realtime.setAuth()`; se entrasse antes, entraria como anônimo e a RLS não deixaria passar nada.
- **E2E:** os testes que dependem do tempo real chamam `warmUpRealtime` da sessão do responsável antes.
**Complemento do B4-3 (26/12/2026), o celular e a correção:**
- **Celular com só INSERT e UPDATE:** `subscribeToChildDay` e `subscribeToOccurrence` deixam de ouvir `*`, pelo mesmo motivo da web: a exclusão de outra família chegaria ao celular (teste de isolamento no `infrastructure`). Os canais do celular também só entram depois de `setAuth()`, pelo mesmo helper da web (`openAuthorizedChannel`). Na reconexão e na volta ao primeiro plano o celular invalida todas as tags vivas (`LIVE_TAGS`), e não só a do dia.
- **Correção da aprovação em tempo real:** a tarefa corrigida volta ao celular por um UPDATE de `occurrences` (`in_review` com a nota, "Vamos ajustar?"). Para os outros responsáveis, a correção chega pelo `audit_log`, que já está no canal da família: `list_system_notices` passa a incluir as correções feitas por outro responsável, com o nome dele, e nunca as do próprio.

**Complemento do B4-4 (28/12/2026), os grupos de escolha:**
- `choice_group_days` entra na publicação `supabase_realtime` (RLS de leitura: responsáveis da família e a própria criança). Na web, o canal da família inclui a tabela e invalida `ChoiceGroups` e `Occurrences`; o painel mostra "Escolheu …" sozinho. No celular, o canal do dia também ouve a tabela e invalida `Occurrences`, a tag de que o dia do grupo depende.

**Complemento do B4-7 (31/12/2026), os cristais:**
- `ledger_entries` entra na publicação `supabase_realtime`, só com inserção (a tabela não aceita outra mudança). As políticas de leitura dela decidem quem ouve: o responsável ouve a família, a criança só os próprios.
- Na web, o canal da família ganha a fonte `ledger_entries`, que invalida a tag `Crystals`. Uma mudança em `occurrences` também invalida `Crystals`, porque a tarefa esperando confirmação é o "a caminho". No celular, `subscribeToCrystals` abre um canal da criança para `ledger_entries` e `occurrences`, com as mesmas regras do canal do dia: só em primeiro plano, e relê ao reconectar e ao voltar.
- O extrato é uma `infiniteQuery` do RTK Query (`build.infiniteQuery`, página por cursor). Quando a tag fica velha, todas as páginas já lidas são relidas, então "Ver mais" nunca deixa buraco nem linha repetida.
