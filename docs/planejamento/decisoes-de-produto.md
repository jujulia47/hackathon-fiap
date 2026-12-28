# Fase 5 — Hackathon Parenting Tools: decisões de produto

Doc viva das decisões e dos motivos. Base para a apresentação, o README e as ADRs.
Projeto individual. Até 13/12/2026: decisões e protótipos. Código de 14/12/2026 a 29/12/2026 e de 04/01/2027 a 24/01/2027 (pausa de 30/12 a 03/01). Entrega em 24/01/2027.

## Conceito
- A habilidade evolui por **autonomia**, não por quantidade: com ajuda → com lembrete → sozinha. Os pontos servem à loja de trocas. Responde ao Cenário D da doc da aula.
- Inspiração: Montessori ("ajude-me a fazer sozinho", liberdade com limites, motivação interna, vida prática) e Disciplina Positiva (consequências lógicas).
- Sem punição: ganhos nunca são retirados. Consequências são lógicas (adiar, o nível da habilidade desce, a confiança volta a exigir confirmação).
- Tom de voz sem cobrança. Ex.: "Ainda dá tempo. Quer escolher outro horário?"

## Três camadas de progresso (o raciocínio central)
| Camada | O que é | Muda? |
|---|---|---|
| Habilidade (ex.: Organização) | Nível de autonomia atual: com ajuda → com lembrete → sozinho | Sobe e desce conforme a prática |
| Confiança (a tarefa não precisa de conferência) | O que a família libera por causa do nível da habilidade | Acompanha a habilidade: se o nível cai, a tarefa volta a pedir conferência |
| Conquista | Um marco que aconteceu e fica registrado no diário | Nunca é retirada |

Motivo: o briefing pede reconhecer conquistas sem criar uma dinâmica de cobrança. Tirar o que foi conquistado seria punição; o nível dinâmico mostra a situação atual sem apagar o passado. Analogia: um adolescente que já voltou sozinho da escola e depois vacilou volta a ter combinados mais próximos, mas ninguém apaga que um dia ele conseguiu.

### Exemplo completo
Marina (8 anos) tem a tarefa "Preparar a mochila" (habilidade principal: Organização), todas as noites, com confirmação dos pais.
1. Nas primeiras semanas ela pede ajuda com frequência. As pegadas mostram "com ajuda" e a região Organização está coberta de névoa. Ela ganha os cristais da tarefa normalmente.
2. Ela passa a concluir depois do lembrete. Quando 4 das últimas 5 pegadas são "com lembrete", o nível sobe, parte da névoa some e ela ganha o carimbo **Caminho aberto · Organização**.
3. Ela passa a fazer sozinha, no horário. Com 4 de 5 "sozinho", o nível chega a sozinho e ela ganha o carimbo **Por conta própria · Organização**. O app sugere aos pais: "A Marina arruma a mochila sozinha. Quer que essa tarefa não precise mais de conferência?" Os pais aceitam, e ela ganha o carimbo **Confiança**.
4. Nas férias ela deixa de fazer: 3 "não realizadas" nas últimas 5. O nível de Organização desce um degrau, uma névoa bem leve volta sobre a região e a tarefa volta a pedir conferência. Os carimbos continuam no diário. Os cristais já ganhos continuam no saldo.

## Estados da tarefa (por ocorrência)
Uma tarefa recorrente gera ocorrências; cada ocorrência tem o próprio estado. Um status só existe quando o comportamento muda.

| Status | O que significa |
|---|---|
| A fazer | Ainda não começou. Se foi adiada, mostra o selo "adiada para 19h" |
| Em andamento | Começou. Pode estar com um pedido de ajuda aberto |
| Pausada | Parou no meio |
| Aguardando confirmação | Terminou e espera os pais (ou a aprovação automática em 24h) |
| Em revisão | Os pais pediram um ajuste |
| Concluída | Final. Cristais no saldo |
| Não realizada | Final. Prazo encerrado, sem cristais; conta para a regressão |
| Cancelada | Final. Cancelada pelos pais |

```mermaid
stateDiagram-v2
    [*] --> AFazer
    AFazer --> AFazer: adiar (por tarefa no dia: criança 1x, adolescente 2x)
    AFazer --> EmAndamento: iniciar
    AFazer --> NaoRealizada: fim do dia / "hoje não vou fazer" (adolescente)
    AFazer --> Cancelada: responsável cancela
    EmAndamento --> Pausada: parar
    Pausada --> EmAndamento: retomar
    Pausada --> AFazer: sem decisão após lembrete (horário original)
    Pausada --> AFazer: adiar (conta no limite da tarefa no dia)
    Pausada --> NaoRealizada: fim do dia
    EmAndamento --> Concluida: concluir (sem confirmação)
    EmAndamento --> AguardandoConfirmacao: concluir (com confirmação)
    AguardandoConfirmacao --> Concluida: responsável aprova / automático em 24h
    AguardandoConfirmacao --> EmRevisao: responsável pede revisão
    EmRevisao --> EmAndamento: ajustar
    EmRevisao --> NaoRealizada: não ajustada até o fim do dia seguinte
    Concluida --> EmRevisao: correção em até 24h
    Concluida --> [*]
    NaoRealizada --> [*]
    Cancelada --> [*]
```

### Quem move cada transição (aplicado no backend, não só na tela)
| Transição | Quem |
|---|---|
| Iniciar, parar, retomar, concluir, ajustar após revisão | Criança ou adolescente |
| Adiar (dentro do limite) | Criança ou adolescente; os pais também (o adiamento dos pais não conta no limite do filho) |
| "Hoje não vou fazer" | Só o adolescente |
| Aprovar (individual ou em lote), pedir revisão, corrigir aprovação, cancelar | Qualquer responsável |
| Não realizada por prazo, aprovação automática em 24h, pausada → a fazer | Sistema |

### Regras de execução
- **Pedir ajuda é evento, não estado.** A tarefa continua em andamento e a criança pode seguir tentando: "Pedi ajuda para a mamãe. Enquanto a ajuda não vem, que tal tentar o próximo passo?". O timer pausa sozinho (a criança pode retomá-lo). Se preferir esperar, ela pausa a tarefa. Os pais marcam o pedido como atendido na central de alertas e a criança vê "A ajuda chegou!".
- **Timer zerar não muda estado.** Mostra "continue no seu ritmo".
- **Pausada:** lembrete "Essa tarefa está pausada há 30 minutos. Quer adiar para outro momento?". Adiar conta no limite. Sem decisão, volta para a fazer; se o dia acabar, vira não realizada.
- **Aguardando confirmação:** se os pais não respondem em 24h, a tarefa é aprovada automaticamente e os cristais entram. O histórico registra "Aprovada automaticamente (sem resposta em 24h)", com o sistema como autor. A criança não paga pelo atraso dos pais. A correção em até 24h continua valendo depois da aprovação automática.
- **Em revisão:** a criança tem até o fim do dia seguinte para ajustar. Depois disso, vira não realizada.
- **Valor e confirmação guardados na ocorrência:** cada ocorrência guarda o valor em cristais e se pede confirmação no momento em que é gerada. Mudar o valor da tarefa vale a partir da próxima ocorrência que ainda não começou; o formulário mostra essa frase. Uma ocorrência iniciada ou aguardando confirmação nunca muda de valor.
- **Pausada:** sem limite de tempo próprio. Depois de 30 minutos, lembrete "Quer retomar ou adiar?". Adiar leva para a fazer num horário novo e conta no limite. Sem resposta, volta para a fazer no horário original, com as etapas marcadas guardadas. No fim do dia vira não realizada.
- **Editar uma tarefa recorrente** afeta só as ocorrências futuras ainda "a fazer". O que está em andamento ou terminou não muda (Cenário A: o horário muda na quinta e a quarta fica como estava).
- **Precedência das marcas:** se houve ajuda e também adiamento/revisão, vale a marca de mais apoio ("com ajuda").

## Cenários documentados (1 feliz + exceções)
### Feliz — tarefa com confirmação
Marina tem "Preparar a mochila" (Organização, com confirmação, 20 cristais) às 20h.
1. Às 20h o Meu dia destaca a tarefa. Ela inicia e marca as 3 etapas.
2. Conclui → **Aguardando confirmação**. Ela vê "+20 cristais a caminho".
3. Ana aprova pela web → **Concluída**. +20 cristais no saldo; pegada "sozinho" em Organização.
4. Bruno abre a fila e vê "Aprovada por Ana às 20h12".
**Resultado esperado:** um crédito de 20; histórico com Ana como aprovadora; a tarefa aparece concluída na web e no celular.

### Exceção 1 — ajuda e revisão (Cenário B)
João tem "Organizar o material" (Escola, com confirmação, 15 cristais).
1. Inicia; na etapa 2 pede ajuda. A tarefa segue em andamento, o timer pausa e Bruno recebe o alerta.
2. João continua tentando. Bruno marca a ajuda como atendida.
3. João conclui → Aguardando confirmação.
4. Bruno pede revisão: "faltou o estojo" → **Em revisão**. João vê "Vamos ajustar?".
5. João ajusta e reenvia → Bruno aprova → **Concluída**.
**Resultado esperado:** 15 cristais (sem desconto pela ajuda); pegada "com ajuda"; histórico com o pedido de ajuda, a revisão com a nota e a aprovação.

### Exceção 2 — aprovação simultânea e correção (Cenários C e E)
Pedro conclui "Arrumar o quarto" (25 cristais, com confirmação).
1. Ana e Bruno aprovam quase ao mesmo tempo. A de Ana vale; Bruno vê "Já aprovada por Ana às 19h02". **Um único crédito** de 25.
2. Pedro troca 30 cristais por "Escolher o filme"; o saldo fica em 10.
3. Uma hora depois, Ana percebe que aprovou a tarefa errada e corrige (dentro de 24h). A tarefa volta para **Em revisão** e a pegada sai da trilha.
4. Estorno de 25: o saldo tem 10, então desconta 10 e registra 15 como "ajuste absorvido pela família".
**Resultado esperado:** saldo 0, nunca negativo; a troca não é desfeita; o extrato mostra crédito, troca, estorno e ajuste, cada um com autor e horário.

### Exceção 3 — adiamento, não realizada e mudança de horário (Cenário A)
Marina tem "Preparar a mochila" todas as noites às 20h.
1. Quarta: às 20h ela adia para 21h (1 adiamento usado). Não faz; à meia-noite a ocorrência vira **Não realizada**, sem cristais.
2. Quinta: Ana muda o horário da rotina para 19h30.
**Resultado esperado:** a ocorrência de quarta continua não realizada às 20h no histórico; as ocorrências a partir de quinta são às 19h30; a não realizada conta para a regra de regressão (3 em 5).

## Jornada principal (web → celular → web)
Diagrama em raias: `docs/diagramas/jornada.svg` (vai para o repositório). Três atores: responsável na web, sistema no backend e criança no celular.

1. O responsável cria a tarefa recorrente com confirmação (web).
2. O sistema gera a ocorrência do dia e lembra no horário.
3. A criança vê a tarefa no Meu dia. Se não faz agora, adia (1x criança, 2x adolescente) e o sistema lembra no novo horário. Passou do limite ou o dia acabou: não realizada.
4. A criança começa a tarefa guiada. Se precisa de ajuda, pede e segue tentando; o sistema registra e avisa; o responsável marca como atendida e ela vê "A ajuda chegou!".
5. A criança conclui. O sistema muda para aguardando confirmação (cristais a caminho).
6. O responsável confere: aprova (individual ou em lote) ou pede revisão com nota. Na revisão, a criança vê "Vamos ajustar?", ajusta e reenvia. Sem resposta em 24h, o sistema aprova sozinho.
7. O sistema credita os cristais uma única vez e registra pegada e histórico. Se o nível subiu, concede o carimbo e revela parte da névoa.
8. A criança vê os cristais e o carimbo; o responsável vê painel, extrato e histórico atualizados.

**Pontos em que a informação troca de plataforma** (precisam de regra no backend, atualização em tempo real e teste de ponta a ponta): ocorrência gerada → Meu dia; pedido de ajuda → alerta; "atendida" → criança; conclusão → fila de confirmações; aprovação ou revisão → celular; crédito → painel e extrato.

## Habilidades
- Mesmas regiões nos dois modos, com tarefas mais difíceis no modo adolescente. Aos 12 anos o mapa continua; não é zerado.

| Habilidade | Criança (6–11) | Adolescente (12–18) |
|---|---|---|
| Cuidado comigo | Escovar os dentes, tomar banho, se vestir | Rotina de sono, cuidar das próprias coisas de higiene |
| Organização | Preparar a mochila, guardar os brinquedos, arrumar a cama | Arrumar o quarto, separar e lavar a própria roupa |
| Casa e família | Pôr a mesa, regar a planta, dar comida ao pet | Cozinhar algo simples, ajudar nas compras, cuidar de um irmão |
| Escola e estudos | Fazer a lição, ler 10 minutos, levar o material | Planejar o estudo para a prova, organizar as entregas |
| Tempo e rotina | Acordar e dormir no horário, seguir a ordem do dia | Montar a própria semana, cumprir os combinados |
| Dinheiro (só adolescente) | — | Juntar para um objetivo, controlar a mesada |

- **As habilidades vêm da doc da aula** (Cenário D: ligar tarefa a habilidade e separar domínio de repetição).
- **Os pais não precisam escolher habilidades:** as tarefas do catálogo (por idade) já vêm com elas, como "Preparar a mochila" com Organização (principal) e Escola (secundária). Em tarefa com título próprio, a categoria preenche a habilidade principal (Casa → Casa e família, Escola → Escola e estudos, Cuidado pessoal → Cuidado comigo, Família → Casa e família, Lazer → Tempo e rotina). O campo fica recolhido em "Ajustar habilidades", com a opção "Criar habilidade".
- **Tarefa com várias habilidades:** cada tarefa tem de 1 a 3 habilidades, uma principal. A principal recebe uma pegada inteira; cada secundária recebe meia pegada (peso 0,5). Ex.: "Preparar o lanche da escola" — Casa (principal) e Escola (secundária).
- **Categoria separada da habilidade:** a categoria é agrupamento visual (cor, ícone, filtro): Casa, Escola, Cuidado pessoal, Família, Lazer. Diz "onde" a tarefa está; as habilidades dizem "o que ela treina". Atende o campo obrigatório do CRUD.
- **Habilidades criadas pelos pais:** nome, ícone, descrição e para quais filhos vale. Vira uma região nova no mapa daquele filho. Não exige criar categoria nem conquistas.
- **Limite de 8 regiões por mapa:** sobram 3 vagas no modo criança (5 padrão) e 2 no adolescente (6 padrão). Os pais podem desativar uma habilidade padrão para liberar vaga. Mensagem neutra: "O mapa de Marina já tem 8 regiões. Para criar uma nova, desative uma que não esteja em uso."
- Cada filho tem a própria lista de habilidades ativas: as padrão do modo mais as personalizadas.

## Como o nível é medido
| Marca | Ícone | Quando acontece |
|---|---|---|
| Sozinho | Pé | Concluiu no horário, sem pedir ajuda e sem adiar |
| Com lembrete | Sino | Concluiu depois de adiar, depois do segundo lembrete ou depois de uma revisão |
| Com ajuda | Mão | Pediu ajuda durante a tarefa |

- **Histórico da habilidade:** toda ocorrência terminada (feita ou não realizada) de qualquer tarefa que treina a habilidade entra no histórico dela, com o peso daquela tarefa (1 na principal, 0,5 na secundária). Canceladas não entram.
- O nível olha o equivalente às últimas 5 ocorrências (peso 5). Sobe quando 80% desse peso está no degrau de cima (4 de 5). Desce quando 60% do peso é de não realizadas (3 de 5). Números ajustáveis.
- **"Hoje não vou fazer"** do adolescente conta como não realizada. **"Escolha 1 de 3" sem escolha** conta como não realizada na habilidade principal do grupo.
- **Sem pontuação por marca:** somar valores faria a quantidade voltar a mandar, o que o briefing critica.
- **Visual — trilha de pegadas:** pegadas coloridas e com ícone (nunca só cor), meias pegadas menores, com "4 de 5 sozinho para revelar a próxima parte do mapa". A névoa da região mostra o nível.
- **Névoa segue o nível, com volta leve:** a névoa some quando o nível sobe (junto com o carimbo). Se o nível desce, volta uma névoa bem leve, que deixa a região visível. Mostra que é hora de praticar de novo, sem parecer que o caminho foi perdido; o carimbo continua no diário.

## Conquistas
- Marcos permanentes, cada um com um **selo** em forma de carimbo no diário de viagem.
- **Por tipo:** uma regra vale para qualquer habilidade, inclusive as criadas pelos pais. Cada habilidade gera o próprio carimbo de cada tipo, uma vez só. Ex.: "Por conta própria · Lidar com a frustração".
- **Sem sequências que zeram:** as consequências existem (sem cristais na não realizada, o nível desce, a confiança volta); o que se evita é tirar o que já foi conquistado. Constância aparece de forma neutra no resumo semanal ("praticou Organização em 5 dos 7 dias").

| Grupo | Conquista | Gatilho |
|---|---|---|
| Primeiros passos | Começo da jornada | Primeira tarefa concluída |
| | Passo a passo | Primeira tarefa guiada com todas as etapas |
| | Concentração | Primeiro modo foco até o fim do tempo |
| Autonomia (por habilidade) | Caminho aberto | A habilidade chega a "com lembrete" |
| | Por conta própria | A habilidade chega a "sozinho" |
| Autonomia | Confiança | Primeira tarefa liberada sem conferência |
| | Mapa revelado | Todas as regiões chegam a "sozinho" |
| Aprender | Não desisti | Pediu ajuda e concluiu (premia terminar, não pedir) |
| | Eu decido | Primeira vez usando o "Eu escolho" |
| Escola | Preparado | Concluiu todas as tarefas de estudo antes de uma prova do calendário |
| Família | Momento em família | Primeira experiência da loja vivida |
| Adolescente | Minha proposta | Primeira tarefa proposta e aceita |
| | Novo combinado | Renegociou uma tarefa em vez de deixá-la cair |
| | Minha semana | Montou a própria semana |

- A conquista sempre vai para o diário. As de Autonomia podem desbloquear uma experiência especial, se os pais tiverem cadastrado uma. Conquistas não dão cristais extras.

## Cristais (moeda) — Cenários C e E
- Moeda única (cristais, nome a confirmar). O valor de cada tarefa é definido pelos pais no CRUD (ou na aprovação de uma tarefa proposta pelo adolescente).
- **Independem da marca:** a tarefa rende o valor cheio em qualquer marca; pedir ajuda não rende menos. Só a "não realizada" não rende.

| Tipo de tarefa | O que a criança vê ao concluir | Quando entram no saldo |
|---|---|---|
| Sem confirmação | "+15 cristais!" | Na hora |
| Com confirmação | "+15 cristais a caminho" (visíveis, não gastáveis) | Quando um responsável confirma, ou automaticamente após 24h sem resposta |

- **Pedir revisão** em vez de reprovar, com nota. Sem penalidade; refeita, a pegada fica "com lembrete".
- **Saldo como extrato:** soma de lançamentos (valor, motivo, autor, horário), nunca editados ou apagados. Correção é um lançamento novo que aponta para o original.
- **Corrigir aprovação:** até 24h depois da aprovação (manual ou automática) ou da conclusão de uma tarefa sem confirmação. Serve para o erro do adulto ou para a tarefa que não foi feita de verdade. A tarefa volta para em revisão, a marca errada sai do histórico da habilidade e entra um estorno com autor e motivo. Quando a criança refaz, ganha a marca "com lembrete", como em qualquer revisão, e o nível é recalculado só com ela. A correção, sozinha, não muda a confiança: o app avisa os pais e pode sugerir voltar a conferência (ver Automações).
- **Saldo nunca negativo:** o estorno desconta até o saldo disponível; o restante fica como "ajuste absorvido pela família". Trocas já feitas nunca são desfeitas. O erro foi do adulto.
- Conquista gerada por aprovação errada permanece (exceção consciente).
- **Ações repetidas:** um único crédito por ocorrência garantido no banco; aprovação simultânea mostra "Já aprovada por Ana às 19h02"; cada pedido de troca tem identificação única (toque duplo ou reenvio não desconta duas vezes).
- **Saldo insuficiente:** a troca não acontece. "Faltam 15 cristais. Você está quase lá!"

### Loja de trocas
- **Sem aprovação:** com saldo, a troca é feita na hora. Os pais recebem um aviso para combinar o dia. Limite por experiência definido pelo responsável (ex.: 1x por semana).
- Experiências especiais são desbloqueadas por conquista.

## Faixas etárias
- Dois modos: **Criança (6–11)** e **Adolescente (12–18)**. O responsável escolhe no cadastro, sugerido pela idade, e o app abre no modo do perfil.

| Situação | Criança (6–11) | Adolescente (12–18) |
|---|---|---|
| Quem cria as tarefas | Os pais. A criança escolhe a ordem ou 1 de 3 | Os pais, e ele propõe tarefas e metas. Proposta aceita gera o carimbo Minha proposta (sem cristais); na aprovação os pais marcam se querem conferir |
| Lembretes | O app lembra no horário | O app lembra, e ele também configura os próprios |
| Confirmação | Definida na criação; a maioria pede confirmação | Definida na criação ou aprovação; a maioria conclui sozinha |
| Não feita no horário | "Quer escolher outro horário?" — 1 adiamento por tarefa no dia | Adia ou marca "hoje não vou fazer" (motivo opcional) — até 2 adiamentos por tarefa no dia |
| Passou do limite | Ocorrência vira "não realizada", sem cristais | Igual |
| Repetidas não realizadas | Nível desce; a conferência liberada pelo app volta (a tirada pelos pais vira sugestão); app sugere aos pais rever a tarefa | Ele propõe um novo combinado aos pais; se não renegociar, igual à criança |
| Pedido de ajuda | Avisa os pais, sem penalidade | Pode ver dica/etapas antes ou chamar os pais, sem penalidade |
| Progresso | Mapa com névoa e voz | Atlas com resumo da semana |

- **Por que 1 × 2 adiamentos:** na criança, a noção de tempo e o planejamento ainda estão se formando, e poucas escolhas claras ajudam (liberdade com limites). O adolescente tem agenda mais cheia e mais autonomia de gestão. Números padrão e ajustáveis.
- O limite de adiamento é por tarefa no dia (por ocorrência), não pelo dia inteiro: a criança adia cada tarefa 1 vez, o adolescente 2. Adiamento feito pelos pais não conta.
- Tarefa sem recorrência: o adiamento também é só para hoje, com o mesmo limite das recorrentes (criança 1, adolescente 2 por tarefa no dia); não há dispensa antes da data de entrega. Passar para outro dia é editar a tarefa, o que é dos pais.

## Responsáveis e permissões
- Todos os responsáveis têm as **mesmas permissões** (requisito dos dois documentos): podem editar, cancelar e aprovar tudo.
- Cada item mostra quem criou e quando. Toda alteração fica no histórico (quem, quando, o quê). O criador é avisado quando outra pessoa altera e pode desfazer.
- Notas/comentários em itens, sem alterá-los.
- **Remover responsável:** qualquer responsável pode remover outro, mas o último da família não pode ser removido. A trava fica no banco, na mesma transação: se dois removerem um ao outro ao mesmo tempo, um passa e o outro recebe erro.
- Motivo: restringir a edição ao criador contrariaria "mesmas permissões" e contornaria o Cenário C em vez de resolvê-lo.

## Experiência
- **Meu dia:** banner de saudação com a hora ("Bom dia, Luna! São 7h40") que traz a atividade de agora em destaque e acompanha o período do dia. A lista do dia vem abaixo.
- **Tema por período:** fundo e ilustrações mudam com manhã, tarde, fim do dia e noite, em segundo plano. Não muda as cores de texto. Alto contraste, tema escolhido e movimento reduzido têm prioridade.
- **Modo foco:** tela cheia, relógio visual e botão de parar. Parar só pausa.
- **Timer:** obrigatório existir na tarefa guiada. O pai escolhe por tarefa se aparece. "Tempo sugerido", sem vermelho nem alarme; ao zerar mostra "continue no seu ritmo".
- **Calendário da família:** lista e mês, com alertas de compromisso chegando. Compartilhado entre todos os responsáveis. Aviso de conflito de horário. O Meu dia da criança é a visão do dia desse calendário.
- **Confiança progressiva:** quando a criança faz uma tarefa sozinha de forma consistente, o app sugere aos pais tirar a conferência. Os pais decidem, a menos que tenham ligado "Liberar a conferência automaticamente" (por filho, desligada por padrão); ligada, o app libera sozinho e avisa.
- **Quando o nível cai:** a conferência liberada pelo app ou por sugestão aceita volta sozinha, com alerta. A conferência que os pais tiraram por conta própria não volta sozinha: o app avisa e sugere voltar (ex.: os pais tiraram a conferência da lição de casa e ela começou a ficar sem fazer).

## Automações e alertas
Tudo o que o sistema faz sozinho fica no histórico, com o sistema como autor.

| O que o sistema faz | Como os pais ficam sabendo | Configurável |
|---|---|---|
| Libera a conferência (se ligado) ou sugere liberar | Alerta na hora | Sim: "Liberar a conferência automaticamente", desligada por padrão |
| Volta a conferência liberada pelo app ou por sugestão | Alerta na hora | — |
| Sugere voltar a conferência tirada pelos pais | Alerta na hora | — |
| Aprova em 24h sem resposta | Alerta na hora | Não: protege a criança do esquecimento dos pais |
| Nível de habilidade sobe ou desce | Alerta na hora | Pode ir para o resumo |
| Conclusão de tarefa sem confirmação | Resumo do dia | Pode vir na hora |
| Não realizada no fim do dia; pausada que voltou para a fazer | Resumo do dia | Pode vir na hora |

Os pais escolhem, por tipo, o que chega na hora e o que vai para o resumo do dia; a tabela mostra o padrão. Alertar tudo na hora vira barulho e faz os pais pararem de ler.
- **Diário de viagem:** uma página por dia (o que foi feito, conquistas, pedidos de ajuda sem tom negativo, carinha de como foi o dia). Retrospectiva semanal e mensal; anual fica de fora. A reflexão escrita do adolescente é privada; os pais veem só o resumo.

## Identidade
- Uma identidade só, sem distinção por gênero. A personalização é da criança (avatar, cor de destaque).
- Metáfora: jornada num mapa de fantasia, num mundo próprio, sem nomes, lugares ou personagens de obras protegidas. No modo criança, as habilidades são regiões com névoa que some conforme a autonomia cresce. No modo adolescente, vira um atlas de expedição.
- Design System "Mapa antigo": temas Pergaminho (claro), Noite (escuro) e dois de alto contraste; Fraunces nos títulos, Atkinson Hyperlegible no texto, OpenDyslexic como opção.
- **Ilustrações em estilo plano, como imagem, com o código por cima:** o mapa (criança e adolescente) e os selos são desenhos próprios em SVG, exportados como imagem. Por cima, o código cuida de texto, névoa, nomes das regiões e botões das paradas. Motivo: dá o ar lúdico sem usar arte de terceiros (direito autoral) e mantém texto e interação acessíveis (leitor de tela, zoom, tema). Estilo simples, com poucos detalhes que fazem diferença.
- Nome do produto: fica para o final.

## Acesso da criança
- **Um código por filho.** Na web, no perfil do filho, o responsável gera um código de conexão de uso único (6 dígitos e QR code), válido por 10 minutos. Não existe código da família nem tela "Quem é você?": o código já diz de quem é o celular e qual é o modo.
- **Criança:** digita o código ou o responsável lê o QR. O celular fica conectado a ela e abre direto no Meu dia, sem senha. O código de uso único e o aparelho conectado fazem o papel da senha.
- **Adolescente:** conecta o celular da mesma forma e abre o app direto, sem senha. Pode criar um PIN só para as reflexões (abaixo).
- **Segurança:** códigos e PIN guardados só em hash; bloqueio temporário depois de tentativas erradas de PIN. A conexão cai se o app ficar 30 dias sem ser aberto ou se um responsável desconectar o aparelho pela web; aí basta gerar um código novo.
- **PIN do adolescente só nas reflexões:** o adolescente abre o app direto, como a criança. Na primeira vez que abre a aba de reflexões do diário, o app oferece criar um PIN para protegê-las; ele pode pular. O resto (tarefas, cristais, mapa) os pais já veem.
- **Um aparelho por vez:** conectar um celular novo desconecta o anterior, e o filho é avisado de cada conexão nova.
  - Celular novo com o antigo em mãos: o antigo mostra "Conectar no celular novo? Este aqui será desconectado". Tudo aparece no novo; as reflexões abrem com o mesmo PIN.
  - Celular perdido: os pais geram um código; tudo volta, e as reflexões abrem com o PIN que o adolescente já tem. Os pais não sabem o PIN, então não conseguem ler.
  - Esqueceu o PIN: cria outro. As reflexões escritas antes ficam guardadas, mas ocultas; se o PIN novo as liberasse, os pais poderiam usar esse caminho para lê-las.
- Não há irmãos dividindo o mesmo celular: um aparelho, um filho.
- **Criança usando o celular dos pais:** no celular do responsável, logado como ele, a opção "Usar como [Luísa]" abre o modo da criança; tudo o que ela fizer fica registrado como dela. Para sair, o app pede a senha do login do responsável (ou a biometria do celular) e volta direto para a área dele. Uma senha só. Esse modo não conta como o aparelho da criança.
- **Virada para adolescente (12 anos):** os pais confirmam a mudança de modo; as regras novas (2 adiamentos, "hoje não vou fazer", lembretes próprios, reflexões) valem a partir do dia seguinte. O mapa continua.

## Acessibilidade — justificativas
- **Leitura em voz alta das tarefas:** a BNCC coloca a alfabetização como foco dos dois primeiros anos do Ensino Fundamental, então crianças de 6–7 anos ainda estão aprendendo a ler. A voz também apoia crianças com dislexia ou deficiência visual em qualquer idade.
- **Pegadas com ícone além da cor:** a informação não pode depender só de cor (daltonismo, alto contraste).

## Inspiração visual
- Telas de referência ("florescer") usadas só como inspiração, não como cópia. Pontos a fazer diferente: tarefa de agora em destaque, foco em tela cheia, habilidade por autonomia e não por XP, agenda escolar na mesma linha do tempo, barreira entre as áreas de criança e de pais, contraste e tamanho de texto.
- Protótipos: "Protótipos — Meu dia (mobile)" (Meu dia nos 4 períodos e nos 2 modos, tarefa guiada, foco, ajuda, mapa e carimbos) e "Protótipos — Web dos pais" (todas as telas da web, entrada e primeiro acesso). O mobile também tem entrada da criança, loja, diário, eu escolho, revisão, adiar, preferências, telas do adolescente e o responsável no celular.
