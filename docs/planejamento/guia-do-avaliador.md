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
