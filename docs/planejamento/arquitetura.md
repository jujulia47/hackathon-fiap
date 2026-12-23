# Fase 5 — Arquitetura

Monorepo com Clean Architecture: as regras de negócio ficam num pacote sem React e sem Supabase, usado igual pela web e pelo mobile. O backend é o Supabase, com as regras críticas dentro do banco. Diagramas em `docs/diagramas/arq-1-contexto.png` e `arq-2-containers.png`. Decisões em `fase5/adrs.md`.

## Nível 1 — Contexto

Responsáveis usam a web e o celular; filhos usam o celular. O sistema guarda tudo no Supabase, a web é publicada na Vercel e o app Android sai pelo EAS (APK).

## Nível 2 — Partes do sistema

```
apps/
  web/            Next.js · área dos responsáveis
  mobile/         Expo · criança, adolescente e responsável no celular
packages/
  core/           entidades, regras e casos de uso (sem React, sem Supabase)
  infrastructure/ repositórios Supabase que implementam as portas do core
  tokens/         tokens.json → tokens.css (web) e tokens.ts (mobile)
supabase/
  migrations/     tabelas, enums, índices, RLS
  seed.sql        família demo (Souza)
  tests/          testes de RLS e das funções
docs/
  diagramas/  adr/
```

| Parte | Responsabilidade | Depende de |
|---|---|---|
| `core` | Estados da tarefa e transições válidas, cálculo de nível (4 de 5, peso das meias pegadas, 3 não realizadas), regras de adiamento por modo, ocorrências futuras a partir da recorrência, prioridade das preferências. Portas (interfaces) dos repositórios | Nada |
| `infrastructure` | Implementa as portas com `supabase-js`: leituras com RLS, chamadas das funções (RPC), assinaturas do Realtime | `core`, Supabase |
| `tokens` | Gera os arquivos de tema dos dois apps a partir de uma fonte única | Nada |
| `apps/web` | Telas, rotas, estado de tela, componentes do DS em React + Tailwind 4 | `core`, `infrastructure`, `tokens` |
| `apps/mobile` | Telas, navegação (Expo Router), componentes do DS em React Native + StyleSheet, notificações locais, leitura em voz alta | `core`, `infrastructure`, `tokens` |
| `supabase/` | Tabelas, RLS, funções que mudam estado (transacionais) e rotinas agendadas. O pareamento do celular e o convite também são funções no banco (ADR-017 e ADR-018), sem Edge Function | — |

**Regra de dependência:** `core` não importa nada de fora. Apps não falam com o Supabase direto, só por `infrastructure`. Uma regra de lint por camada barra importações erradas (como na Fase 4).

**Mesma regra nas duas pontas:** o `core` valida na tela (feedback rápido) e o banco valida de novo nas funções (segurança). As duas usam os mesmos nomes de estados e transições.

## Fluxo de uma ação (exemplo: aprovar)

1. Tela chama o caso de uso `aprovarTarefa` do `core`.
2. O caso de uso confere se a transição é válida e chama a porta `OccurrenceRepository.approve`.
3. `infrastructure` chama a função `aprovar` no Supabase.
4. A função faz tudo numa transação (status, crédito único, pegada, nível, carimbo, histórico).
5. O Realtime avisa a fila dos outros responsáveis e o celular da criança.

## Estado no cliente

RTK Query nos dois apps (como na Fase 4): cache por tela, invalidação depois das mutações e assinaturas do Realtime dentro dos endpoints, que atualizam o cache quando o banco muda.

## Tempo real

Supabase Realtime nas telas em que outra pessoa muda o que você está vendo: fila de confirmações, alertas, Meu dia, saldo e extrato, loja. O resto atualiza ao abrir a tela.

## Notificações

- **Celular da criança:** lembretes no horário da tarefa como notificações locais (Expo Notifications), agendadas a partir das ocorrências do dia. Funcionam sem internet.
- **Responsáveis:** central de alertas no app com tempo real. Push para os pais fica como extra, se sobrar tempo.

## Testes

| Camada | Ferramenta | O que cobre |
|---|---|---|
| `core` | Vitest | Estados, nível, adiamento, ocorrências futuras, preferências |
| `supabase/` | Vitest contra o Supabase local | RLS (isolamento, papéis), funções (duplicidade, estorno, 24h) |
| `apps/web` | Vitest + Testing Library; Playwright (E2E) | Componentes; criar tarefa → executar → confirmar → ver resultado |
| `apps/mobile` | Jest + Testing Library RN | Componentes e telas principais |
| Acessibilidade | axe (Playwright), Lighthouse, TalkBack manual | Evidências da aula |
| Performance | Lighthouse (celular, cache frio), tamanho dos bundles | Números antes e depois, troca rápida de semana e período (ADR-011) |
| Design System | Storybook | Componentes e estados nos 4 temas (ADR-013) |

## CI/CD

- **GitHub Actions** em push e PR: lint, typecheck, testes (com Supabase local) e build da web. Falha quando algo quebra.
- **Web:** deploy automático na Vercel a partir da `main`.
- **Mobile:** build do APK pelo EAS (perfil de preview) quando há tag de versão; link do APK na entrega.
- **Banco:** migrações aplicadas no projeto do Supabase pela CI, nunca à mão.
- **Supabase gratuito:** projetos sem uso são pausados. Uma Action agendada faz uma consulta leve a cada 3 dias para manter o projeto ativo durante a avaliação.
- **Tokens:** a CI confere que `tokens.css` e `tokens.ts` estão em dia com o `tokens.json`.

## Segurança

Ver ADR-012: política de senha da Fase 4, limite de tentativas (login, código de conexão, PIN), cabeçalhos de segurança na web, segredos só em variáveis de ambiente, hash em códigos e tokens, dados pessoais mínimos e fora de logs.

## Versões

Mesma linha das fases anteriores (Next.js 16, Expo SDK 57, React 19, TypeScript, Turborepo, Tailwind 4). Conferir as versões estáveis no dia 14/12 e fixar no `package.json`.
