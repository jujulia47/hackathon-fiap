# ADR-011 · Performance medida, com orçamento

**Contexto:** na Fase 4 adiamos gráficos e modais e medimos a queda da carga inicial do dashboard de 279 KB para 185 KB; o feedback sugeriu medir no celular com cache frio e testar trocas rápidas.
**Decisão:** carregar sob demanda o que é pesado (mapa e ilustrações, calendário, gráficos, Storybook fora do bundle). Medir com Lighthouse em perfil de celular e cache frio, e o tamanho dos bundles, registrando os números em `docs/qualidade.md`. Testar troca rápida de semana no painel e de período no mapa (sem resposta atrasada sobrescrevendo a mais nova).
**Consequências:** números para mostrar no vídeo e na documentação; um pouco de código de carregamento sob demanda.
