# ADR-004 · Mudanças de estado por funções transacionais no banco

**Contexto:** cenários de aprovação simultânea, crédito duplicado, troca repetida e correção com estorno.
**Decisão:** toda mudança de estado sensível é uma função SQL (RPC) numa transação, com update condicional, índices únicos (crédito por ocorrência, carimbo, pegada), `request_key` única na troca e `version` na tarefa. Filhos nunca gravam direto nas tabelas.
**Consequências:** corretude garantida pelo banco, não pela tela; testes de integração cobrem os cenários. Parte da regra fica em SQL, espelhada no `core` para validação na tela.
**Complemento (20/12/2026, na implementação):**
- Toda função grava o `audit_log` (antes e depois, ator; nulo = sistema). Ninguém altera nem apaga o histórico, nem o service role.
- O crédito é único por ocorrência **e por ciclo** (`occurrence_cycle` = número de correções). A correção estorna e abre um ciclo novo, então a criança que refaz a tarefa recebe um crédito novo. A pegada é única entre as ativas; a corrigida fica com `removed_at`.
- O estorno grava o valor cheio e, se o saldo não cobre, um `family_adjustment` com a diferença, gravado antes do estorno. O saldo nunca fica negativo, nem por um instante. Leitura do saldo e lançamentos ficam sob uma trava por filho, que a loja também usa.
- Perfis também só mudam por funções (`update_my_profile`, `update_child`): o update direto em `profiles` foi revogado em 21/12/2026, para toda mudança passar pela validação e pelo histórico.
**Complemento do B4-3 (26/12/2026), a correção da aprovação:**
- `correct_occurrence` devolve `{occurrence, reversed, absorbed}`: quanto foi estornado e quanto a família absorveu porque a criança já tinha gasto. O crédito estornado é o do ciclo atual da ocorrência (`occurrence_cycle`), não o mais recente pelo relógio.
- A segunda correção simultânea recebe o resultado da primeira como erro de regra `already_corrected`, com quem corrigiu, quando e a nota. O core trata isso como resultado, não como falha, como no `already_approved`.
- `correction_preview` lê o crédito e o saldo para o diálogo explicar o que vai acontecer antes de confirmar. A conta da divisão (`correctionSplit` no core) é a mesma do banco; o número que vale é sempre o que a função devolve.

**Complemento do B4-4 (28/12/2026), os grupos de escolha:**
- Grupo e dia do grupo mudam só por funções: `save_choice_group` e `remove_choice_group` (responsável, com `version`), `choose_option` e `set_order` (a criança do próprio dia). As duas da criança são idempotentes: a mesma escolha ou a mesma ordem não grava nada de novo. Todas gravam o `audit_log`.
- Trocar a escolha só antes de começar: com a escolhida fora de `todo`, `choose_option` responde `choice_locked`. Começar uma opção antes de escolher responde `choice_required` (gatilho em `occurrences`). As opções não escolhidas ficam canceladas com `canceled_reason = 'not_chosen'` e voltam numa troca; não contam como não realizadas.
- O fechamento do dia trata o grupo sem escolha: a primeira opção (na ordem dos pais) vira `not_done` com `missed_choice`, conta só na habilidade principal dela, e as outras ficam `not_chosen`.
- O agrupamento de uma tarefa (`choice_group_id`, `choice_position`) só muda por `save_choice_group`: um gatilho desfaz a mudança vinda de outro caminho, como o `save_task` do formulário de tarefa. Remover o grupo o cancela (não apaga) e pausa as tarefas dele.

**Complemento do B4-5 (29/12/2026), o adiamento:**
- `postpone_occurrence` aceita só um horário de hoje, depois de agora e antes do fim do dia da família, para a criança e para os pais; fora disso, `postpone_time_invalid`. O novo horário também é de hoje para a tarefa sem recorrência: a ocorrência não muda de dia. (Corrigido no B4-7: ela segue o mesmo limite das recorrentes, por tarefa no dia; a dispensa antes da data de entrega saiu em `20261231100000_postpone_same_limit_for_one_off`.)
- Toque duplo: o mesmo horário, logo depois do adiamento da mesma pessoa, devolve a ocorrência como está, sem novo `audit_log` e sem gastar o limite de novo.
- O adiamento feito por um responsável aparece para os outros responsáveis em "O que mudou" (`list_system_notices`, com o novo horário em `scheduled_at`), como a correção do B4-3; nunca o próprio nem o da criança.
