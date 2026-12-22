# ADR-009 · RTK Query com Realtime

**Contexto:** várias pessoas mudam os mesmos dados (fila de confirmações, saldo, Meu dia). Fase 4 já usou RTK Query.
**Decisão:** RTK Query nos dois apps; assinaturas do Supabase Realtime dentro dos endpoints atualizam o cache. Os endpoints chamam os repositórios do `infrastructure` (`queryFn`), nunca o Supabase direto.
**Consequências:** padrão conhecido; menos estado manual. Assinaturas só nas telas que precisam.
