# ADR-001 · Monorepo sem microfrontend

**Contexto:** web e mobile compartilham as mesmas regras (estados, nível, cristais). Microfrontend é opcional no briefing.
**Decisão:** monorepo Turborepo com `apps/web`, `apps/mobile` e `packages/core`, `infrastructure`, `tokens`. Sem microfrontend.
**Consequências:** uma fonte das regras para as duas plataformas; builds e testes por pacote com cache. Microfrontend traria deploy e roteamento separados sem ganho para um time de uma pessoa e um único domínio de produto. A modularização pedida fica nos pacotes e nos módulos por funcionalidade dentro de cada app.
