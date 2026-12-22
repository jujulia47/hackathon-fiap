# ADR-002 · Clean Architecture com core puro

**Contexto:** a aula cobra domínio isolado, casos de uso sem UI e adaptadores.
**Decisão:** `core` tem entidades, regras, casos de uso e portas, sem React e sem Supabase. `infrastructure` implementa as portas. Apps só consomem casos de uso. Lint por camada barra importações erradas.
**Consequências:** regras testáveis sem banco e sem tela; trocar o backend não mexe no core. Um pouco mais de código de ligação.
