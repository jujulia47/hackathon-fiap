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
