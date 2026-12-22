# ADR-007 · Tokens de fonte única; StyleSheet no mobile

**Contexto:** 4 temas, escala de fonte e fonte para dislexia em duas plataformas. Na Fase 3 os tokens do mobile eram copiados à mão.
**Decisão:** `packages/tokens/tokens.json` (o mesmo do DS "Mapa antigo") gera `tokens.css` (variáveis por tema e `@theme` do Tailwind 4) e `tokens.ts` (objeto tipado para o `ThemeProvider`). Mobile em StyleSheet, sem NativeWind (v5 ainda em candidata; v4 usa Tailwind 3). Sem DaisyUI.
**Consequências:** mudar um token muda os dois apps; a CI confere os gerados. Classes utilitárias só na web.
**Complemento (21/12/2026):** os testes dos tokens calculam os contrastes (4,5:1 nos temas normais e 7:1 nos de alto contraste). Nos temas de alto contraste, onde a cor sozinha não distingue o hover nem separa o cartão do fundo, entram uma borda interna de 2px no hover (`hover-edge`) e uma borda de 1px nas superfícies (`surface-edge`). A paleta de avatares (8 cores) é uma lista do `core` conferida pelos tokens e pelo banco.
