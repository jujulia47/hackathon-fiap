# Fase 5 — Modelo de dados

Supabase (Postgres). 26 tabelas em 3 grupos. Diagramas em `docs/diagramas/er-*.png` (e a fonte Mermaid abaixo, que o GitHub desenha). Base: `fase5/inventario-de-dados.md`.

## Decisões do modelo

- **Um perfil para todos:** `profiles` guarda responsáveis e filhos (`kind`). Responsável tem `user_id` do Supabase Auth; filho tem `child_details` e entra por aparelho pareado. Assim "quem fez" (aprovou, criou, desfez) é sempre um `profile_id`, e o sistema é `null`.
- **Tarefa × ocorrência:** `tasks` é a rotina (o molde); `occurrences` é cada dia dela, com o próprio status (os 8 estados). Único por `(task_id, day)`.
- **Saldo é extrato:** `ledger_entries` nunca é editado nem apagado. Saldo = soma dos lançamentos (uma view). Correção é um lançamento novo apontando para o original (`reverses_id`).
- **Histórico e desfazer:** `audit_log` guarda antes e depois de cada mudança feita por pessoas ou pelo sistema; "desfazer" aplica o `before` e registra quem desfez.
- **Família tem fuso horário** (`timezone`): "fim do dia", "24h" e o tema automático usam a hora da família, não a do servidor.
- **Ocorrência guarda valor e confirmação:** `occurrences.crystals` e `needs_confirmation` são copiados da tarefa na geração; mudar a tarefa só afeta as próximas ainda não iniciadas.
- **Categorias e estados são enums;** habilidades são tabela, porque os pais criam novas.
- **Pegadas são o histórico da habilidade (B5-1):** toda ocorrência encerrada deixa pegadas em `footprints`, na mesma transação que a encerra. Concluída deixa a marca (`mark`) em cada habilidade da tarefa. Não realizada deixa `mark` nulo: no fechamento do dia, no "Hoje não vou fazer" e na escolha não feita (esta só na habilidade principal). O nível (`next_skill_level`) lê só as pegadas ativas, com peso 1 na principal e 0,5 na secundária. A correção marca `removed_at` e recalcula pelo que sobrou.
- **Nível, carimbo e sugestão vão para o `audit_log` pelo sistema (B5-1):**
  - `level_up` e `level_down` na entidade `skill`, com o nome da habilidade no momento;
  - `award_badge` na entidade `badge`;
  - `suggest_release_confirmation` e `suggest_restore_confirmation` na entidade `task`.

  A central dos pais (`list_system_notices`) mostra essas linhas, com `details` (habilidade, nível, carimbo) e `pending` (sugestão de liberar ainda sem resposta). Os pais respondem com `accept_confirmation_release` ou `decline_confirmation_release`; a resposta conta como lida para quem respondeu.
- **Leitura do progresso (B5-2):** `list_skill_progress(child_id, max_footprints)` devolve as habilidades ativas do filho com o nível, as últimas pegadas ativas de ocorrências encerradas (marca, peso, dia e tarefa, da mais nova para a mais antiga; 12 por padrão, de 1 a 30) e os dias praticados nos últimos 7 (para o resumo do adolescente). Lê quem pode ler os cristais do filho: ele mesmo e os responsáveis da família; os outros recebem `not_found`. `footprints` e `child_skills` estão na publicação `supabase_realtime`: o celular assina as do filho, a web as ouve pelo canal da família. O "quanto falta" é calculado no core (`skillProgress`), com as mesmas regras do nível.
- **Carimbos por tipo:** Caminho aberto e Por conta própria têm habilidade (um por habilidade); os outros não têm (um por filho). Uma restrição (`badges_skill_by_type`) garante isso, e o único `(child_id, type, skill_id)` impede repetição. Nada apaga um carimbo: nem a correção, nem a queda de nível, nem a virada para adolescente.

## Proteções no banco (cenários de ação repetida e concorrência)

| Risco | Proteção |
|---|---|
| Duas aprovações ao mesmo tempo | A aprovação é uma função (RPC) que faz `update occurrences set status = 'concluida' ... where id = $1 and status = 'aguardando_confirmacao' returning`. Só uma linha muda; a segunda recebe zero linhas e lê quem aprovou ("Já aprovada por Ana às 19h02") |
| Crédito duplicado | Índice único em `ledger_entries(occurrence_id) where kind = 'credito'`. Crédito, pegada e possível carimbo entram na mesma transação da aprovação |
| Toque duplo na troca | `redemptions.request_key` único (gerado no aparelho antes de enviar). Reenvio com a mesma chave devolve a troca já feita |
| Saldo negativo no estorno | A função de correção calcula o mínimo entre o valor e o saldo; o resto vira lançamento `ajuste_familia` |
| Edição simultânea da tarefa | `tasks.version` (concorrência otimista): salvar envia a versão lida; se mudou, a tela avisa "Bruno alterou esta tarefa agora" e mostra o que mudou |
| Remover o último responsável | A função de remoção trava a família (`select ... for update`) e conta os responsáveis restantes; com um só, recusa. Remoções simultâneas: uma passa, a outra recebe erro |
| Carimbo duplicado | Único em `badges(child_id, type, skill_id)` (nulos iguais); `award_badge` grava o aviso só quando o carimbo é novo |
| Pegada duplicada | Único em `footprints(occurrence_id, skill_id)` |

## Geração das ocorrências (proposta)

- **Job diário** (pg_cron no Supabase), logo após a meia-noite no fuso de cada família: cria as ocorrências do dia a partir das tarefas ativas. Também é ele que fecha o dia anterior (o que ficou "a fazer" ou "pausada" vira "não realizada") e recalcula os níveis.
- **Job de hora em hora:** aprova automaticamente o que está há 24h aguardando confirmação.
- **Ao criar ou editar uma tarefa** durante o dia, a ocorrência de hoje é criada ou atualizada na hora (se ainda estiver "a fazer").
- **Dias futuros** (calendário, Minha semana) são calculados a partir das tarefas, sem gravar ocorrências antecipadas. Assim, editar a rotina muda o futuro sem precisar apagar nada.
- Na demonstração, um botão escondido de "rodar o job agora" ajuda a mostrar a virada do dia no vídeo.

## Regras de acesso (resumo; a matriz completa vem a seguir)

- Toda tabela tem `family_id` direto ou por relação, e a RLS só libera linhas da família do perfil logado.
- Filho lê só as próprias tarefas, ocorrências, extrato, carimbos e diário; escreve só ações de execução (por funções, não por `update` livre).
- `diary_entries.private_reflection` não é lida pelos responsáveis (coluna fora da view dos pais).
- Mudanças de estado sensíveis (aprovar, corrigir, trocar, gerar ocorrência) passam só por funções do banco, que validam quem pode fazer cada transição.

## Diagramas

### 1. Família e acesso

```mermaid
erDiagram
  families ||--o{ profiles : "tem"
  profiles ||--o| child_details : "se for criança"
  profiles ||--o| preferences : "tem"
  profiles ||--o{ devices : "conecta (filho)"
  profiles ||--o{ pairing_codes : "código de conexão"
  families ||--o{ invites : "convida"
  families ||--o{ alerts : "avisa"
  families ||--o{ audit_log : "histórico"
  families {
    uuid id PK
    text name
    text timezone "ex.: America/Sao_Paulo"
  }
  profiles {
    uuid id PK
    uuid family_id FK
    enum kind "guardian ou child"
    uuid user_id FK "auth (só responsável)"
    text display_name
    text avatar_color
  }
  child_details {
    uuid profile_id PK
    date birth_month "mês e ano"
    enum mode "crianca ou adolescente"
    text pin_hash "PIN das reflexões (opcional)"
    int pin_version
    bool auto_release_confirmation "padrão: falso"
    int failed_attempts
    timestamptz locked_until
  }
  devices {
    uuid id PK
    uuid child_id FK
    text token_hash
    timestamptz last_seen_at "30 dias sem uso = desconecta"
    timestamptz revoked_at
  }
  pairing_codes {
    uuid id PK
    uuid child_id FK
    text code_hash
    timestamptz expires_at "10 minutos"
    timestamptz used_at
  }
  invites {
    uuid id PK
    uuid family_id FK
    text invited_name
    text code_hash
    timestamptz expires_at
    uuid accepted_by FK
  }
  preferences {
    uuid profile_id PK
    int font_scale "1 a 4"
    enum theme
    bool dyslexia_font
    bool simple_mode
    bool low_stimulus
    bool reduced_motion "nulo = segue o sistema"
    bool sounds
    bool read_aloud
    jsonb alert_delivery "na hora ou no resumo, por tipo"
  }
  alerts {
    uuid id PK
    uuid family_id FK
    enum kind
    jsonb payload
    uuid_array read_by
  }
  audit_log {
    uuid id PK
    uuid family_id FK
    uuid actor_id FK "nulo = sistema"
    uuid acting_guardian_id FK "Usar como: quem estava com o celular"
    text action
    text entity
    jsonb before
    jsonb after
    uuid undone_by FK
  }
```

### 2. Tarefas e progresso

```mermaid
erDiagram
  profiles ||--o{ child_skills : "pratica"
  skills ||--o{ child_skills : "nível"
  profiles ||--o{ tasks : "é atribuída a"
  tasks ||--o{ task_steps : "etapas"
  tasks ||--o{ task_skills : "treina"
  skills ||--o{ task_skills : ""
  choice_groups ||--o{ tasks : "agrupa"
  tasks ||--o{ occurrences : "gera"
  occurrences ||--o{ help_requests : "pedidos de ajuda"
  occurrences ||--o{ footprints : "deixa"
  profiles ||--o{ badges : "conquista"
  profiles {
    uuid id PK
    uuid family_id FK
    enum kind "guardian ou child"
    uuid user_id FK "auth (só responsável)"
    text display_name
    text avatar_color
  }
  skills {
    uuid id PK
    uuid family_id FK "nulo = padrão"
    text name
    text icon
    enum modes
  }
  child_skills {
    uuid child_id PK
    uuid skill_id PK
    bool active
    enum level "ajuda, lembrete, sozinho"
  }
  tasks {
    uuid id PK
    uuid family_id FK
    uuid child_id FK
    text title
    text icon
    enum category
    bool needs_confirmation
    enum confirmation_released_by "pais, sugestao, app"
    int crystals
    int timer_minutes
    int_array days_of_week
    time time_of_day
    date due_date "tarefa única"
    uuid choice_group_id FK
    enum status "ativa, pausada, cancelada"
    int version
  }
  task_steps {
    uuid id PK
    uuid task_id FK
    int position
    text text
  }
  task_skills {
    uuid task_id PK
    uuid skill_id PK
    bool is_primary
  }
  choice_groups {
    uuid id PK
    uuid child_id FK
    enum kind "ordem ou um_de_tres"
    text title
  }
  occurrences {
    uuid id PK
    uuid task_id FK
    uuid child_id FK
    date day "único com task_id"
    timestamptz scheduled_at
    enum status "8 estados"
    int postpone_count
    int crystals "valor guardado na geração"
    bool needs_confirmation "guardado na geração"
    enum mark "sozinho, lembrete, ajuda"
    uuid approved_by FK "nulo = sistema"
    timestamptz approved_at
    text revision_note
    int version
  }
  help_requests {
    uuid id PK
    uuid occurrence_id FK
    int step_position
    uuid attended_by FK
    timestamptz attended_at
  }
  footprints {
    uuid id PK
    uuid occurrence_id FK
    uuid skill_id FK
    enum mark "nulo: não realizada"
    numeric weight "1 ou 0,5"
    timestamptz removed_at
  }
  badges {
    uuid id PK
    uuid child_id FK
    enum type
    uuid skill_id FK "único com tipo"
    timestamptz earned_at
  }
```

### 3. Cristais, loja, agenda e adolescente

```mermaid
erDiagram
  families ||--o{ profiles : "tem"
  occurrences ||--o| ledger_entries : "crédito único"
  profiles ||--o{ ledger_entries : "saldo"
  families ||--o{ experiences : "loja"
  experiences ||--o{ redemptions : "trocas"
  redemptions ||--o| ledger_entries : "débito"
  families ||--o{ calendar_events : "agenda"
  profiles ||--o{ diary_entries : "diário"
  profiles ||--o{ proposals : "propõe (adolescente)"
  profiles ||--o{ reminders : "lembretes (adolescente)"
  families {
    uuid id PK
    text name
  }
  profiles {
    uuid id PK
    uuid family_id FK
    enum kind "guardian ou child"
    uuid user_id FK "auth (só responsável)"
    text display_name
    text avatar_color
  }
  occurrences {
    uuid id PK
    uuid task_id FK
    uuid child_id FK
    date day "único com task_id"
    timestamptz scheduled_at
    enum status "8 estados"
    int postpone_count
    int crystals "valor guardado na geração"
    bool needs_confirmation "guardado na geração"
    enum mark "sozinho, lembrete, ajuda"
    uuid approved_by FK "nulo = sistema"
    timestamptz approved_at
    text revision_note
    int version
  }
  ledger_entries {
    uuid id PK
    uuid child_id FK
    int amount
    enum kind "credito, troca, estorno, ajuste_familia"
    uuid occurrence_id FK "único quando crédito"
    uuid redemption_id FK
    uuid reverses_id FK
    uuid author_id FK "nulo = sistema"
    text idempotency_key UK
  }
  experiences {
    uuid id PK
    uuid family_id FK
    text name
    int cost
    enum limit_period
    int limit_count
    enum unlock_badge
    bool active
  }
  redemptions {
    uuid id PK
    uuid experience_id FK
    uuid child_id FK
    text request_key UK
    enum status "a_combinar, combinada, vivida"
    timestamptz scheduled_for
  }
  calendar_events {
    uuid id PK
    uuid family_id FK
    text title
    enum kind "escola, familia, experiencia"
    timestamptz starts_at
    uuid_array participants
  }
  diary_entries {
    uuid child_id PK
    date day PK
    enum mood
    text private_reflection "só o adolescente lê"
    int pin_version "só abre com o PIN desta versão"
  }
  proposals {
    uuid id PK
    uuid child_id FK
    enum kind "nova_tarefa ou novo_combinado"
    uuid task_id FK
    jsonb proposal
    enum status
    uuid decided_by FK
  }
  reminders {
    uuid id PK
    uuid child_id FK
    uuid task_id FK
    time at
    enum repeat
    bool active
  }
```
