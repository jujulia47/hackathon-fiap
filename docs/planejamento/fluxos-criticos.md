# Fase 5 — Fluxos críticos (diagramas de sequência)

Os três cenários de ação repetida e correção que a aula cobra, passo a passo entre telas, Supabase, Postgres e Realtime. Imagens em `docs/diagramas/seq-*.png`. Base: `fase5/modelo-de-dados.md` e `fase5/permissoes.md`.

## 1. Aprovação simultânea (Cenário C)

Dois responsáveis aprovam quase ao mesmo tempo. O `update` condicional deixa passar só o primeiro; crédito, pegada, nível e carimbo entram na mesma transação. O segundo recebe "Já aprovada por Ana às 19h02". Resultado: um único crédito.

```mermaid
sequenceDiagram
  autonumber
  actor Ana as Ana (web)
  actor Bruno as Bruno (celular)
  participant API as Supabase (RPC aprovar)
  participant DB as Postgres
  participant RT as Realtime
  actor Pedro as Pedro (celular)
  Note over Ana,Bruno: "Arrumar o quarto" está aguardando confirmação
  par quase ao mesmo tempo
    Ana->>API: aprovar(ocorrência)
  and
    Bruno->>API: aprovar(ocorrência)
  end
  API->>DB: BEGIN · UPDATE occurrences SET status='concluida', approved_by=Ana WHERE id=$1 AND status='aguardando' RETURNING
  DB-->>API: 1 linha (a de Ana chegou primeiro)
  API->>DB: INSERT ledger_entries (crédito +25, único por ocorrência)
  API->>DB: INSERT footprints e audit_log · recalcula nível · carimbo se subiu
  API->>DB: COMMIT
  API-->>Ana: Aprovada. Pedro recebeu 25 cristais.
  API->>DB: UPDATE ... WHERE status='aguardando' (pedido de Bruno)
  DB-->>API: 0 linhas
  API->>DB: SELECT approved_by, approved_at
  API-->>Bruno: Já aprovada por Ana às 19h02
  DB-->>RT: mudança em occurrences e ledger_entries
  RT-->>Pedro: +25 cristais e pegada nova
  RT-->>Bruno: fila de confirmações atualizada
```

## 2. Correção de aprovação com estorno (Cenário E)

Dentro de 24h, a tarefa volta para revisão, a pegada sai e entra o estorno, limitado ao saldo. O que faltar vira "ajuste absorvido pela família". A troca já feita não é desfeita. Saldo nunca negativo.

```mermaid
sequenceDiagram
  autonumber
  actor Ana as Ana (web)
  participant API as Supabase (RPC corrigir_aprovacao)
  participant DB as Postgres
  participant RT as Realtime
  actor Pedro as Pedro (celular)
  Note over Ana,Pedro: Saldo de Pedro: 10 (ele já trocou 30 por "Escolher o filme")
  Ana->>API: corrigir_aprovacao(ocorrência, motivo)
  API->>DB: BEGIN · confere aprovada há menos de 24h
  alt passou de 24h
    API-->>Ana: Não dá mais para corrigir (prazo de 24h)
  else dentro do prazo
    API->>DB: UPDATE occurrences SET status='em_revisao'
    API->>DB: UPDATE footprints SET removed_at = agora
    API->>DB: SELECT saldo (soma do extrato) = 10
    API->>DB: INSERT estorno −10 (reverses_id = crédito original)
    API->>DB: INSERT ajuste_familia 15 (o que faltou para os 25)
    API->>DB: INSERT audit_log (antes, depois, autor Ana) · COMMIT
    API-->>Ana: Corrigida. 10 saíram do saldo, 15 absorvidos pela família.
    DB-->>RT: mudanças
    RT-->>Pedro: "Vamos ajustar?" e saldo 0 (a troca continua valendo)
  end
```

## 3. Troca repetida na loja

O celular gera uma `request_key` antes de enviar. Se a conexão cai e a criança toca de novo, a mesma chave devolve a troca já feita, sem descontar duas vezes.

```mermaid
sequenceDiagram
  autonumber
  actor Marina as Marina (celular)
  participant App as App (celular)
  participant API as Supabase (RPC trocar_experiencia)
  participant DB as Postgres
  participant RT as Realtime
  actor Ana as Ana (web)
  Marina->>App: toca em Trocar (Noite de cinema, 30)
  App->>App: gera request_key único e guarda até ter resposta
  App->>API: trocar(experiência, request_key)
  API->>DB: BEGIN · INSERT redemptions (request_key UNIQUE)
  API->>DB: confere saldo (45 ≥ 30) e limite da semana
  API->>DB: INSERT ledger_entries −30 · COMMIT
  Note over App,API: a conexão cai antes da resposta chegar
  Marina->>App: toca em Trocar de novo
  App->>API: trocar(experiência, mesma request_key)
  API->>DB: INSERT redemptions → conflito na request_key
  API->>DB: SELECT troca existente
  API-->>App: troca já feita (mesmo resultado, nada novo)
  App-->>Marina: Troca feita! Combine o dia com a família. Saldo 15
  DB-->>RT: nova troca
  RT-->>Ana: alerta "Marina trocou 30 cristais por Noite de cinema"
  opt saldo insuficiente (outro caso)
    API-->>App: Faltam 15 cristais. Você está quase lá!
  end
```

