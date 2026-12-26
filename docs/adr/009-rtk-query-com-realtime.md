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
