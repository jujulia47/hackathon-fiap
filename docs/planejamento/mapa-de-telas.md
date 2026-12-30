# Fase 5 — Mapa de telas

Complementa `fase5/decisoes-de-produto.md`. Entre parênteses, o requisito que a tela atende.

## Web — área dos responsáveis

### Acesso (antes do login)
- Página inicial: o que é o app, entrada para login e cadastro.
- Cadastro do responsável e login com e-mail e senha (autenticação).
- Recuperar senha.
- Aceitar convite: pelo link ou pelo código, com aceite (vários responsáveis).

### Primeiro acesso (onboarding)
1. Criar a família.
2. Cadastrar o primeiro filho: nome, avatar, data de nascimento (sugere o modo), e preferências.
3. Gerar o código de conexão (6 dígitos e QR, válido por 10 minutos) para o celular do filho.
4. Tour guiado de 4 a 5 passos pelas áreas principais, terminando na criação da primeira tarefa.

### Menu principal
| Tela | O que tem |
|---|---|
| Painel da semana (inicial) | Uma coluna por filho: feito, a fazer, aguardando. Resumo dos alertas. Contador da fila |
| Confirmações | Fila: aprovar individual ou em lote, pedir revisão, corrigir em até 24h, quem aprovou e quando |
| Tarefas | Lista por filho; criar e editar (título, ícone, categoria, habilidades, etapas, recorrência, horário, confirmação, cristais, timer, atribuição, grupo de escolha). Propostas do adolescente para aceitar ou recusar |
| Calendário | Mês e lista. Eventos da escola e da família, aviso de conflito, quem criou e quando |
| Filhos | Lista. Perfil: dados, modo, código de conexão do celular e desconectar aparelho, preferências de acessibilidade, habilidades ativas (criar e desativar), mapa e progresso, resumo do diário, extrato de cristais e trocas |
| Experiências | Cadastro da loja: nome, custo, limite por semana, desbloqueio por conquista |
| Alertas | Central: pendências, pedidos de ajuda, trocas feitas, aprovações automáticas |
| Família | Responsáveis, convidar, histórico de ações (rastro) |
| Minha conta | Dados do responsável e as preferências de acessibilidade dele |

## Mobile

### Entrada
- "Quem vai usar este celular?" — Sou responsável / Sou criança.
- Responsável: login com e-mail e senha.
- Filho: código de conexão ou QR. Entra direto no Meu dia, sem senha. Sessão salva no aparelho; conectar um celular novo desconecta o anterior.
- No celular do responsável: "Usar como [filho]" abre o modo criança; sair pede a senha do responsável ou a biometria.
- No celular pareado da criança: "Área dos pais", no fim do Meu dia, pede o e-mail e a senha de um responsável da família (nunca a biometria) e abre as abas do responsável sem desfazer o pareamento. "Voltar para [nome]" não pede nada. A área fecha sozinha depois de 1 minuto em segundo plano, de 10 minutos sem toque, ao fechar o app ou ao sair das rotas dela por qualquer caminho, como o toque num lembrete (ADR-019, adendos B5-0 e B5-0b). O lembrete abre a tarefa sobre o Meu dia; o voltar leva ao Meu dia, nunca à área.
- Reflexões do adolescente: na primeira vez, o app oferece criar um PIN só para elas.
- Primeiro acesso da criança: tour lúdico com voz, dentro da metáfora ("Esse é o seu mapa…").

### Área da criança (abas)
| Aba | O que tem |
|---|---|
| Meu dia | Banner com a hora e a atividade de agora; lista por manhã, tarde e noite com os eventos da escola na mesma linha do tempo |
| Mapa | Regiões das habilidades com névoa e trilha de pegadas; atlas no modo adolescente |
| Loja | Saldo e cristais a caminho, experiências, "faltam X", extrato de ganhos e gastos |
| Diário | Página de cada dia, carimbos, retrospectiva semanal e mensal |

Hoje (B5-3), as abas **Hoje** e **Mapa** (o TabBar do B3-9; Loja e Diário entram quando existirem). A aba **Mapa** (/map) mostra a ilustração do período (manhã, tarde, fim do dia, noite) e, por cima, uma região por habilidade ativa (até 8): névoa densa com ajuda, parcial com lembrete, nenhuma quando faz sozinho e uma névoa leve depois de um nível que desceu. Cada região tem o nome e um botão que abre o detalhe da habilidade (/progress/[id]); "Ver em lista" abre **Meu progresso** (/progress), que continua também no atalho de pegada ao lado dos cristais no Meu dia. No adolescente, a mesma tela é o **Atlas**, com marcadores de nível no lugar da névoa. **Meu progresso** lista as habilidades ativas (ícone, nome, nível em palavras e em 3 degraus, trilha das últimas pegadas com pé/sino/mão e meia pegada menor, "4 de 5 sozinho para revelar a próxima parte do mapa" e "Faltam 2 pegadas sozinho para subir"); o detalhe mostra cada pegada e a tarefa ("Preparar a mochila · ontem · sozinho"). O adolescente vê o mesmo, mais direto, com "Praticou Organização em 5 dos 7 dias". Na web, o perfil do filho tem a seção **Habilidades** com o mesmo conteúdo, ao vivo.

Telas que abrem a partir das abas: tarefa guiada (etapas, timer, voz, preciso de ajuda, concluir), modo foco (tela cheia), Eu escolho, feedback de conclusão ("+20 cristais a caminho", carimbo novo), "Vamos ajustar?" (revisão com a nota dos pais), adiar. Só no adolescente: propor tarefa, meus lembretes, "hoje não vou fazer", minha semana.

### Área do responsável no mobile (mínimo exigido pela aula)
- Alertas e pedidos de ajuda, com "marcar como atendido".
- Confirmações: aprovar individual ou em lote, pedir revisão.
- Filhos: o saldo de cada um e "Usar como [nome]" (ADR-019). Tarefas não são criadas no celular, só na web.
- Abas com contadores em tempo real (o canal da família, o mesmo da web) e "Sair".
- Na área dos pais do celular da criança (/parent): as mesmas abas, com "Voltar para [nome]" no lugar de "Sair" e sem "Usar como".

## Prioridade dos protótipos
1. Meu dia (mobile)
2. Tarefa guiada e modo foco (mobile)
3. Mapa com pegadas (mobile)
4. Painel da semana (web)
5. Confirmações (web)
6. Formulário de tarefa (web)

## Tour guiado
- Web (pais) e mobile (criança, com voz), no primeiro acesso.
- Pode ser pulado e reaberto pelo menu de ajuda.
- Acessível: teclado, leitor de tela, respeita movimento reduzido.
- Na apresentação: conta de demonstração com semanas de histórico + conta nova criada na hora para mostrar o tour (60 a 90 segundos no vídeo).

## Eu escolho — os dois tipos
| Tipo | O que é | Criança | Adolescente |
|---|---|---|---|
| Escolha a ordem | Grupo em que todas as tarefas precisam ser feitas; a criança decide a sequência | "Depois da escola": lição, guardar a mochila, tomar banho | "Noite de domingo": separar a roupa da semana, revisar a agenda, carregar o notebook |
| Escolha 1 de 3 | Três opções; só uma precisa ser feita | "Ajudar em casa no sábado": regar as plantas, pôr a mesa ou dobrar as toalhas | "Atividade física": correr, bicicleta ou alongar 20 minutos |

- Os pais montam pelo formulário de tarefas, na opção "Grupo de escolha".
- Ordem: cada tarefa continua independente (cristais, confirmação, habilidades). Sem escolha, vale a ordem dos pais.
- 1 de 3: pode trocar de opção até começar; escolhida, as outras somem naquele dia; só a escolhida rende cristais e alimenta habilidades; fim do dia sem escolha → o grupo vira uma única "não realizada".
- A primeira escolha gera o carimbo "Eu decido".

## Preferências
- Os pais configuram as preferências de cada filho. A criança ajusta só o conforto: tamanho da fonte, som e tema. Modo simples e baixo estímulo ficam com os pais (decisões de apoio).
- Os responsáveis têm as mesmas preferências na própria conta (ex.: um pai com baixa visão). Mesmo sistema, sem custo extra.
