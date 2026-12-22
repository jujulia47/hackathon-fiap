# ADR-017 · Convite de responsável por função no banco

**Status:** aceita em 21/12/2026.
**Contexto:** o planejamento previa uma Edge Function para aceitar o convite. Edge Function só é necessária quando é preciso criar usuário no Supabase Auth (caso do pareamento do celular).
**Decisão:** o convidado se cadastra sozinho; no primeiro acesso, escolhe "Tenho um convite" e chama a função `accept_invite`. O código tem 8 caracteres de um alfabeto sem caracteres parecidos (cerca de 2^40 combinações), aparece uma vez só, é guardado em sha256 e vale 48h. Cinco tentativas erradas em 15 minutos bloqueiam o usuário por um tempo, e as tentativas são apagadas depois de 7 dias. No link, o código vai depois do `#`, que o navegador não envia ao servidor.
**Consequências:** uma peça a menos para manter; o limite de tentativas e o histórico ficam na mesma transação do aceite. Remover responsável (o último não pode sair) fica para o bloco de Família e histórico.
