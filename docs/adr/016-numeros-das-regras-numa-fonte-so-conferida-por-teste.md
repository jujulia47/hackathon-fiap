# ADR-016 · Números das regras numa fonte só, conferida por teste

**Status:** aceita em 20/12/2026.
**Contexto:** limites de adiamento (1 e 2), janela do nível (peso 5, 80% para subir, 60% para descer), 24h da aprovação automática e da correção, 60 minutos da pausada, 280 caracteres da nota, limites de nome, faixa de idade do filho (5 a 18) e os números do convite (48h, 5 ativos, 5 tentativas em 15 minutos) existem no `core` e no banco.
**Decisão:** o `core` exporta `DEFAULT_RULES_CONFIG`; o banco tem `rules_config()`, com as mesmas chaves. Um teste do pacote do banco importa o core e compara os dois. Listas fechadas seguem o mesmo padrão (códigos de erro, cores de avatar).
**Consequências:** mudar um número exige mudar os dois lados, e a CI acusa se esquecer um. Os números continuam ajustáveis, como a doc de produto pede.
