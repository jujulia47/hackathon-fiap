# ADR-014 · TypeScript fixado na 6.0

**Status:** aceita em 17/12/2026.
**Contexto:** o TypeScript 7 (compilador nativo) saiu, mas ainda não tem API para ferramentas, e o typescript-eslint 8 não o aceita.
**Decisão:** `typescript ~6.0.3` em todo o monorepo. React com versão exata, igual nos dois apps, definida pelo Expo SDK.
**Consequências:** lint com tipos funciona em todos os pacotes. Rever quando o typescript-eslint suportar o TS 7.
