# ADR-003 · Supabase como backend

**Contexto:** precisamos de banco relacional, login, regras de acesso, tempo real e rotinas agendadas, com deploy gratuito. Já usado na Fase 4.
**Decisão:** Supabase (Postgres, Auth, RLS, Realtime, pg_cron, Edge Functions).
**Consequências:** regras de acesso no próprio banco; ambiente local para testes. Plano gratuito pausa projetos parados, então a CI mantém o projeto ativo (ver arquitetura).
**Complemento (26/12/2026):** no fim, nenhuma Edge Function foi necessária. O convite de responsável (ADR-017) e o pareamento do celular (ADR-018) viraram funções no banco, na mesma transação dos limites de tentativa e da auditoria, como as outras mudanças de estado (ADR-004).
