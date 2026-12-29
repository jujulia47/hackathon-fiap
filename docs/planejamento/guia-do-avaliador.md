# Guia do avaliador

Onde encontrar cada requisito do hackathon. Vai para o repositório em `docs/guia-do-avaliador.md`.

Esqueleto de 07/12/2026. As colunas "Onde ver" e "Como comprovar" trazem o planejado. Links, contas demo e o roteiro de 5 minutos são preenchidos na entrega, e cada linha é conferida contra o que foi de fato entregue.

## Links

| O quê | Link |
|---|---|
| Repositório e versão entregue (tag) | _na entrega_ |
| Web publicada (Vercel) | _na entrega_ |
| APK do Android (EAS) | _na entrega_ |
| Execução da CI na versão entregue | _na entrega_ |
| Vídeo | enviado junto com o link do repositório |

## Contas de demonstração

Família demo Souza, com dados fictícios do seed.

| Perfil | Acesso | Onde |
|---|---|---|
| Ana (responsável) | _na entrega_ | Web e celular |
| Bruno (responsável) | _na entrega_ | Web e celular |
| Luísa (modo criança) | código de conexão gerado na web pela Ana | Celular |
| João (modo adolescente) | código de conexão gerado na web (PIN das reflexões: _na entrega_) | Celular |

## Teste rápido (5 minutos)

_Na entrega._ Roteiro previsto: Ana cria uma tarefa com confirmação na web → Marina executa no celular com ajuda → Ana aprova → cristais e pegada aparecem nas duas pontas.

## Requisitos → onde ver

### Responsáveis (web)

| Requisito | Onde ver | Como comprovar |
|---|---|---|
| Cadastro e login | Web: Entrada | Criar conta nova |
| Vários filhos | Web: Filhos | Família demo tem 2 |
| Convite de outro responsável com aceite | Web: Família | Gerar código e aceitar em outra conta |
| CRUD de tarefas com etapas, recorrência, confirmação, cristais e atribuição | Web: Tarefas, Nova tarefa | E2E `apps/web/e2e` |
| Painel semanal por filho | Web: Painel da semana | — |
| Histórico (quem fez e aprovou) | Web: Família, Painel | — |
| Confirmação individual e em lote | Web: Confirmações | Teste de integração de aprovação |
| Agenda escolar na linha do tempo | Web: Calendário; celular: Meu dia | — |
| Experiências da loja | Web: Experiências | — |
| Central de alertas | Web: Alertas | — |
| Preferências por criança | Web: Filhos → Preferências | Reabrir o app e ver mantidas |

### Criança e adolescente (celular)

| Requisito | Onde ver | Como comprovar |
|---|---|---|
| Acesso do filho (código de conexão ou QR; PIN opcional nas reflexões) | Celular: Entrada | — |
| Meu dia com a atividade de agora em destaque | Celular: Meu dia | — |
| Tarefa guiada com etapas e temporizador | Celular: Tarefa guiada | — |
| Eu escolho (ordem ou 1 de 3) | Celular: Eu escolho | — |
| Modo foco | Celular: Tarefa guiada → Modo foco | — |
| Preciso de ajuda | Celular: Tarefa guiada | Alerta aparece na web |
| Progresso por autonomia | Celular: Mapa, Diário | Testes de nível no `core` |
| Loja de trocas | Celular: Loja | Teste de troca repetida e saldo insuficiente |
| Responsável no celular (alertas e confirmações) | Celular: Alertas, Confirmações | — |

### Regras de negócio

| Regra | Documento | Teste |
|---|---|---|
| Estados da tarefa e quem move cada transição | `docs/regras-de-tarefas.md` | `packages/core`, `supabase/tests` |
| Recorrência e edição da rotina (Cenário A) | `docs/regras-de-tarefas.md` | `packages/core` |
| Ajuda e revisão (Cenário B) | `docs/regras-de-tarefas.md` | `supabase/tests` |
| Aprovação simultânea e correção (Cenários C e E) | `docs/regras-de-tarefas.md` | `supabase/tests` |
| Habilidade por autonomia, não por quantidade (Cenário D) | `docs/gamificacao.md` | `packages/core` |
| Crédito único, estorno e saldo nunca negativo | `docs/gamificacao.md` | `supabase/tests` |

### Cenários de aceite → testes (até o bloco 4)

Os cenários estão descritos em `docs/planejamento/decisoes-de-produto.md` ("Cenários documentados"). Os E2E rodam a web de verdade (Playwright) com o celular fazendo o papel do filho: um usuário anônimo pareado por código, com os mesmos repositórios e a mesma RLS do app. Os testes de integração rodam contra o Supabase local (`npx supabase start`). A jornada inteira do bloco 4, num teste só, está em `apps/web/e2e/aceite-bloco-4.spec.ts`.

| Cenário | E2E (web + celular) | Integração (banco e `packages/infrastructure`) | Telas do celular (repositórios falsos) |
|---|---|---|---|
| Confirmação individual e em lote, com histórico entre plataformas | `apps/web/e2e/aceite-bloco-4.spec.ts` (Bruno confirma em lote; o extrato da web e o do celular dizem "Aprovada por Bruno Teste"); `apps/web/e2e/confirmations.spec.ts` (uma, uma confirmada em outra aba sai sozinha, seleção, revisão); `apps/web/e2e/alerts.spec.ts` (a fila chega sem recarregar, outra aba confirma) | `supabase/tests/guardian-actions.test.ts` ("happy path (Marina)", "batch approval", "batch approval, for the confirmation queue (B4-1)"); `packages/infrastructure/src/supabase/tasks/confirmations.test.ts`; `supabase/tests/crystal-statement.test.ts` ("the author: … the guardian who approved …") | `apps/mobile/src/features/guardian/guardian.test.tsx` ("Confirmar" uma; "Confirmar selecionadas"; "Pedir revisão") |
| Repetir a confirmação não duplica o efeito | `apps/web/e2e/aceite-bloco-4.spec.ts` (a aba da Ana sem Realtime confirma o que o Bruno já confirmou: "1 já tinha sido confirmada por Bruno Teste às …", e o crédito aparece uma vez só no extrato da web e do celular) | `supabase/tests/guardian-actions.test.ts` ("a repeated batch (and an id twice in one) never credits twice", "one already approved by another guardian comes back with who approved it and when", exceção 2 "parallel approval"); `supabase/tests/occurrence-actions.test.ts` ("two complete calls at the same time: … one credit"); `packages/infrastructure/src/supabase/tasks/confirmations.test.ts` ("approves one, then a batch where one was already approved") | — |
| Exceção 1: ajuda e revisão (Cenário B) | `apps/web/e2e/aceite-bloco-4.spec.ts` (pede ajuda, a web vê o alerta e marca como atendida, pede revisão com nota, o filho ajusta e reenvia); `apps/web/e2e/alerts.spec.ts` | `supabase/tests/guardian-actions.test.ts` ("exception 1 (João): help, revision, approval"); `supabase/tests/occurrence-actions.test.ts` ("help requests"); `packages/infrastructure/src/supabase/alerts/alerts.test.ts`; `packages/infrastructure/src/supabase/tasks/confirmations.test.ts` ("asks for a revision with the note") | `apps/mobile/src/features/guardian/guardian.test.tsx` ("Marcar como atendido", "Pedir revisão") |
| Exceção 2: aprovação simultânea e correção com estorno (Cenários C e E) | `apps/web/e2e/aceite-bloco-4.spec.ts` (dois responsáveis; correção em até 24h com estorno e "Ajuste absorvido pela família"); `apps/web/e2e/correction.spec.ts` (só dentro da janela); `apps/web/e2e/crystals.spec.ts` (estorno que o saldo não cobre) | `supabase/tests/guardian-actions.test.ts` ("exception 2 (Pedro)", "correction window", "correction (B4-3)"); `supabase/tests/crystal-statement.test.ts` ("a correction the balance does not cover …"); `packages/infrastructure/src/supabase/tasks/confirmations.test.ts` ("correcting an approval (B4-3)") | `apps/mobile/src/features/crystals/crystals.test.tsx` (sinal e ícone num valor negativo) |
| Exceção 3 (parte do bloco 4): adiamento com limite | `apps/web/e2e/aceite-bloco-4.spec.ts` e `apps/web/e2e/postpone.spec.ts` (o segundo adiamento do filho é recusado) | `supabase/tests/occurrence-actions.test.ts` ("postpone"); `packages/infrastructure/src/supabase/tasks/postpone.test.ts`; `supabase/tests/act-as-child.test.ts` (o adiamento feito "como o filho" conta no limite dele) | — |

### Segurança e dados

| Requisito | Onde ver | Teste |
|---|---|---|
| Permissões aplicadas no banco (RLS) | `docs/permissoes.md` | `supabase/tests` |
| Isolamento entre famílias | `docs/permissoes.md` | `supabase/tests` |
| Minimização de dados e LGPD | `docs/privacidade.md` | — |
| Nenhuma credencial no repositório | `.env.example` | — |

### Arquitetura, design e qualidade

| Requisito | Onde ver |
|---|---|
| Clean Architecture e mesmo `core` nas duas plataformas | `docs/arquitetura.md`, `docs/adr/` |
| Design System com tokens únicos para web e mobile | `packages/tokens`, Storybook, `docs/design-system.md` |
| Performance medida (celular, cache frio) e segurança do login | `docs/qualidade.md`, ADR-011 e ADR-012 |
| Acessibilidade (WCAG 2.2 AA) com evidências | `docs/acessibilidade.md` |
| Testes unitários, de integração e E2E | `docs/qualidade.md` |
| CI/CD (lint, testes, build, deploy web, APK) | `.github/workflows`, `docs/qualidade.md` |
| Como rodar web, mobile e backend | `README.md` |

## Limitações conhecidas

_Na entrega._
