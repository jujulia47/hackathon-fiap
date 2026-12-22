# Fase 5 — Convenções do repositório

Mesma linha das fases anteriores (`system-rules.md`, `design-system.md`), adaptada ao monorepo com web e mobile.

## Idioma

| O quê | Idioma |
|---|---|
| Código: nomes de arquivos, pastas, variáveis, funções, componentes, tipos, tabelas e colunas do banco, enums, testes | Inglês |
| Comentários no código e mensagens de commit | Inglês |
| Texto que aparece na tela (rótulos, mensagens, `aria-label`, `accessibilityLabel`, notificações) | Português |
| O que o avaliador lê: README, docs em `docs/`, ADRs, guia do avaliador, relatório de acessibilidade, privacidade | Português |
| Dados do seed (família demo Souza) | Português |

Os textos da tela ficam num arquivo de mensagens por app (`messages/pt-BR.ts`), não espalhados nos componentes. Isso facilita revisar o tom de voz e testar.

## Nomes

- Componentes em PascalCase com padrão de variante: `<Button variant="primary" />`, nunca `<ButtonPrimary />`.
- Hooks em kebab-case no arquivo (`use-occurrences.ts`) e camelCase no nome (`useOccurrences`).
- Tabelas e colunas em snake_case, no plural (`occurrences`, `ledger_entries`).
- Sem abreviações (`occurrence`, não `occ`).

## Estrutura

- Por funcionalidade primeiro: cada tela tem sua pasta com `components/` e `hooks/`. Algo usado por duas ou mais funcionalidades sobe para o nível global.
- `components/ui` só com componentes do Design System, sem regra de negócio.
- Imports por alias (`@/components/ui`, `@core/...`), sem `../../` entre pastas.
- Camadas respeitadas por lint: `core` não importa nada de fora; apps não importam o Supabase direto.

## Design System

- Só tokens: nada de hex, px solto ou valor arbitrário do Tailwind (`p-[24px]`).
- Web: sem `style={{}}`. Mobile: estilos em `StyleSheet.create`, lendo o tema; sem cor ou tamanho escrito à mão.
- Exceções documentadas com justificativa (como na Fase 3).

## Git

- Commits agrupados por funcionalidade, direto na `main`.
- Mensagens em inglês, curtas, no imperativo, no padrão das fases anteriores.
- Nenhum `.env` com segredo no repositório nem dentro de `.zip`; só `.env.example`.
- `AGENTS.md`, `CLAUDE.md` e `.claude/` ficam só na máquina, listados no `.gitignore`: guiam o trabalho com IA, mas não vão para o repositório.
- Repositório: https://github.com/jujulia47/hackathon-fiap
- Versão entregue marcada com tag (release) e citada no README.

## Documentação

- Doc viva de decisões no Projeto do Claude durante o planejamento; o que o avaliador precisa ler vai para o repositório.
- ADRs em `docs/adr/`, uma por arquivo, numeradas.
- Escrita direta, sem cara de texto gerado.
- O link do vídeo vai junto com o link do repositório na entrega, não no README.
