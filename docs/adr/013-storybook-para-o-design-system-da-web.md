# ADR-013 · Storybook para o Design System da web

**Contexto:** na Fase 1 o Design System foi documentado no Storybook; a aula cobra componentes com estados.
**Decisão:** Storybook em `apps/web` com os componentes do DS e todos os estados (normal, foco, desabilitado, carregando, erro, sucesso) nos 4 temas, publicado junto com a web. O mobile usa os mesmos tokens.
**Consequências:** estados documentados para o avaliador; cerca de 2 dias a mais no cronograma.
**Complemento (20/12/2026):** Storybook 11 com o framework `nextjs-vite`, porque o addon de testes com Vitest só funciona com Vite. As histórias rodam como testes na CI, com o axe reprovando falhas de acessibilidade, e as histórias "Todos os estados" mostram os 4 temas lado a lado para o axe conferir o contraste em todos.
