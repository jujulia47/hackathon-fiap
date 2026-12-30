# TalkBack · lista de conferência dos blocos 3 e 4

Para percorrer o app do celular com o TalkBack ligado e marcar cada item. Vale para o APK 0.4.0 (perfil preview); no Expo Go o resultado é o mesmo, menos o que está marcado como "só no APK". As seções 1 a 7 são do bloco 3 (a 2 mudou no bloco 4); as seções 8 a 13 são as telas novas do bloco 4; a 14 vale para os dois.

## Como percorrer

- Ligue o TalkBack em Configurações > Acessibilidade > TalkBack. Deslize para a direita para ir ao próximo item e para a esquerda para voltar. Toque duas vezes para ativar.
- A ordem esperada é a de cima para baixo da tela. Entre aspas está o texto que o app manda; o TalkBack acrescenta o papel ("Botão", "Título", "Caixa de seleção", "marcada") com as palavras da versão dele, e isso pode variar um pouco.
- Faça uma vez com o tema claro e uma vez com fonte grande (Configurações > Tela > Tamanho da fonte no máximo): nada pode sumir nem ficar cortado.
- Anote o problema ao lado do item, com a tela e o que foi lido.

## 1. Abrindo o app

- [ ] Enquanto confere a sessão: "Abrindo…", lido como "em andamento" ou "ocupado".
- [ ] Sem internet e com uma sessão salva: o título "Não deu para abrir o app", a descrição do erro e o botão "Tentar de novo".

## 2. Boas-vindas (/welcome)

Ordem (bloco 4: a tela pergunta quem vai usar o celular):
1. "Que bom ter você aqui!" (título)
2. "Aqui você acompanha suas tarefas, um passo de cada vez."
3. "Quem vai usar este celular?"
4. "Sou criança" (botão), que abre a tela de conectar
5. "Sou responsável" (botão), que abre o login do responsável (seção 11)

- [ ] Só no APK: não existe o link "Catálogo de componentes" depois do botão.

## 3. Conectar (/pair)

Ordem:
1. "Conectar este celular" (título)
2. "Peça a quem cuida de você para abrir o seu perfil no site e tocar em "Conectar celular"."
3. "Código de conexão", caixa de edição, com a dica "6 dígitos"
4. "Conectar" (botão)
5. "Ler QR code" (botão)

- [ ] O código é **um campo só**: as 6 caixinhas não são lidas uma a uma. Ao digitar, o TalkBack fala cada dígito; ao voltar ao campo, lê o que já foi digitado.
- [ ] Com o teclado aberto, o teclado é numérico.
- [ ] "Conectar" com menos de 6 dígitos: o aviso "Erro: Digite os 6 dígitos do código." é **anunciado na hora**, e o foco vai para ele.
- [ ] Código errado ou vencido: o aviso de erro é anunciado e recebe o foco. Depois de corrigir e tentar de novo, um novo erro é anunciado outra vez.
- [ ] Enquanto conecta: o botão é lido como "Conectando…" e "ocupado", e um segundo toque não faz nada.
- [ ] "Ler QR code": antes do pedido do sistema aparece a explicação ("Para ler o QR code, o app precisa da câmera…") e o botão "Continuar".
- [ ] Com a câmera aberta: "Câmera lendo o QR code" e o botão "Digitar o código".
- [ ] Câmera negada: o texto "A câmera não foi liberada…" e o botão "Abrir os Ajustes".
- [ ] QR de outro site: "Este QR code não é um código de conexão…" é anunciado.

## 4. Desconectado (/disconnected)

Para chegar aqui: na web, desconecte o celular no perfil do filho e abra o app de novo.

Ordem:
1. "Este celular foi desconectado" (título)
2. "Peça um novo código para quem cuida de você."
3. "Tenho um novo código" (botão), que abre a tela de conectar

- [ ] A tela abre sozinha, sem passar pelo Meu dia.

## 5. Meu dia (/home)

Revisto na camada colorida (B3-9).

Ordem:
1. A saudação: "Bom dia, Luísa!", "Boa tarde, Luísa!" ou "Boa noite, Luísa!" (título)
2. A hora: "São 19h40" (ou "É 1h05")
3. O progresso: "Um passo de cada vez" (título; no modo adolescente "Progresso de hoje") e o anel, lido como barra de progresso com o valor "2 de 6 feitas hoje"
4. O cartão "Agora", que não é mais um botão só:
   - "Agora", lido como palavra e não letra por letra, embora a tela mostre "AGORA";
   - o título da tarefa (título);
   - "Escola · 3 etapas · às 19h";
   - a frase do momento ("Ainda dá tempo. Quer escolher outro horário?", "Continue de onde parou.", "Vamos ajustar?" e "Recado: …");
   - o botão "Começar", "Continuar", "Retomar" ou "Ajustar";
   - os cristais ("15 cristais" ou "15 cristais a caminho").
5. "Seu dia, no seu ritmo" (título; "Seu dia" no adolescente) e "6 atividades"
6. Cada período ("Manhã", "Tarde", "Fim do dia", "Noite") como título, e as tarefas dele, **cada uma um botão** lido na ordem da tela: "Preparar a mochila. 19h. 20 cristais. com conferência. A fazer". Dica: "Abre a tarefa".

- [ ] O céu, o ícone do período e o quadrado da categoria não são lidos.
- [ ] A tarefa do "Agora" não aparece de novo na lista.
- [ ] A marca de estado no fim de cada tarefa é lida: "Feita", "Esperando conferência", "A fazer", "Em andamento", "Não realizada" ou "Cancelada".
- [ ] "Começar" leva para a tarefa já em andamento; enquanto começa, lê "Começando…" e "ocupado".
- [ ] Tarefa adiada: "adiada para 20h" no lugar do horário.
- [ ] Sem tarefas: "Nada para hoje" e a descrição, sem o progresso. Tudo feito: "Tudo feito por hoje".
- [ ] Modo simples: o botão "Ver o resto do dia" diz se está "recolhido" ou "expandido" e troca para "Esconder o resto do dia".
- [ ] Puxar para baixo atualiza (gesto de dois dedos com o TalkBack).
- [ ] Uma tarefa criada ou mudada na web aparece sem recarregar. O TalkBack não precisa anunciar a mudança, mas o foco não pode pular para outro lugar.
- [ ] Só no APK: não existem o link "Catálogo de componentes" nem o botão "Sair (teste)" no fim da tela.

## 6. Tarefa guiada (/task/[id])

### Cabeçalho (em todos os estados)

Ordem:
1. "Voltar para o Meu dia" (botão)
2. O título da tarefa (título)
3. "às 19h" ou "adiada para 20h"
4. O estado: "A fazer", "Em andamento", "Pausada", "Em revisão", "Aguardando confirmação", "Concluída", "Não realizada" ou "Cancelada"
5. Os cristais: "15 cristais", ou "15 cristais a caminho" quando aguardando

- [ ] O quadrado da categoria (com o ícone da tarefa) não é lido.

### A fazer

- [ ] Depois do horário: "Ainda dá tempo." antes do botão.
- [ ] "Começar" (botão). Enquanto começa: "Começando…" e "ocupado".

### Em andamento

Ordem depois do cabeçalho:
1. "Etapas" (título)
2. Cada etapa, **uma caixa de seleção** com o texto inteiro: "Etapa 1 de 3: Separar os cadernos", "marcada" ou "não marcada". A etapa de agora termina com "Etapa de agora": "Etapa 2 de 3: Guardar o estojo. Etapa de agora".
3. O tempo sugerido (quando a tarefa tem): "Tempo sugerido", com o valor "Faltam 2 minutos"
4. "Pausar o tempo" (botão)
5. "Pedir ajuda" (botão)
6. "Modo foco" (botão)
7. "Pausar" (botão)
8. "Concluir" (botão)

- [ ] Marcar uma etapa: o TalkBack diz "marcada" logo depois do toque; desmarcar diz "não marcada". O estado não depende só da cor.
- [ ] Enquanto grava a etapa: lida como "ocupado"; tocar de novo não troca duas vezes.
- [ ] **O tempo é lido a cada minuto, nunca a cada segundo**: parado no relógio por 2 minutos, o TalkBack não fala sozinho a cada segundo. Ao voltar ao relógio, ele lê "Faltam 1 minuto"/"Falta 1 minuto" com o minuto certo.
- [ ] "Pausar o tempo": o relógio passa a ser lido como "Faltam 2 minutos. Pausado", e o botão vira "Retomar o tempo".
- [ ] Tempo zerado: "Continue no seu ritmo." Sem som, e o estado da tarefa não muda.
- [ ] "Pedir ajuda": o aviso "Pedido de ajuda: Pedi ajuda para quem cuida de você. Enquanto a ajuda não vem, que tal tentar o próximo passo?" é **anunciado sem tocar nele**, e o relógio fica "Pausado".
- [ ] Atendido na web: "Sucesso: A ajuda chegou!" é anunciado sem recarregar. O botão "Fechar" ao lado dele tira o aviso.
- [ ] "Concluir" com etapas faltando: "Faltam 2 etapas. Quer concluir assim mesmo?" é anunciado, seguido de "Concluir assim mesmo" e "Continuar as etapas".
- [ ] Concluído com conferência: a comemoração recebe o foco e é lida inteira: "+15 cristais a caminho Um responsável vai conferir a tarefa. Depois, os cristais entram no seu saldo." Depois, o botão "Voltar para o Meu dia".
- [ ] Concluído sem conferência: "+15 cristais! Os cristais já estão no seu saldo."
- [ ] Com a animação desligada (Configurações > Acessibilidade > Remover animações), a comemoração aparece parada.

### Pausada

Ordem: "As etapas feitas ficam guardadas.", as etapas (caixas de seleção desativadas, com "marcada" nas feitas), o relógio "… Pausado", e "Retomar" (botão).

- [ ] As caixas são lidas como desativadas: tocar não muda nada.

### Em revisão

Ordem: "Vamos ajustar?" (título) ou, no modo adolescente, "Ajuste pedido."; "Recado: …" com a nota dos pais; "Ajustar" (botão).

- [ ] "Ajustar" leva de volta para em andamento, com as etapas.

### Só leitura

- [ ] Aguardando confirmação: "Você terminou! Agora quem cuida de você vai conferir."
- [ ] Concluída: "Tarefa feita. Os cristais já estão no seu saldo."
- [ ] Não realizada: "Esta ficou para outro dia. Amanhã tem mais."
- [ ] Cancelada: "Quem cuida de você cancelou esta tarefa. Não precisa fazer."
- [ ] Nenhum botão de ação, só o de voltar.

### Mudanças feitas pelos pais com a tela aberta

- [ ] Aprovada, mandada para revisão ou cancelada na web: o estado do cabeçalho muda sem recarregar.
- [ ] Uma ação que os pais já tinham tornado impossível (por exemplo, "Concluir" numa tarefa cancelada): o aviso "Erro: …" é anunciado, recebe o foco e tem o botão "Fechar"; a tela mostra o estado novo.

## 7. Modo foco

Ordem:
1. "Parar" (botão), **o primeiro item da tela**
2. O título da tarefa
3. "Etapa de agora: Guardar o estojo" (ou "Todas as etapas feitas.")
4. O relógio: "Tempo sugerido", "Faltam 2 minutos"

- [ ] Ao entrar, o primeiro deslize chega em "Parar".
- [ ] Nada além disso na tela: sem cabeçalho, sem lista de etapas, sem avisos.
- [ ] A tela não apaga sozinha. Deixe parado mais tempo do que o bloqueio de tela do celular.
- [ ] O tempo é lido por minuto, como na tarefa.
- [ ] "Parar": lido como "Parando…" enquanto pausa; depois a tela volta para a tarefa "Pausada", e "Retomar" continua.

## 8. Eu escolho, no Meu dia (bloco 4)

Para chegar aqui: na web, crie um grupo "Escolha 1 de 3" (e outro "Escolha a ordem") para a criança, para hoje.

### Escolha 1 de 3, antes de escolher

Ordem, no lugar do grupo dentro do Meu dia:
1. "Você escolhe" (título)
2. "Escolha a que quiser fazer hoje." (no adolescente, "Escolha uma para hoje.")
3. Cada opção, **um botão**: "Arrumar a cama, 10 cristais", com a dica "Escolhe esta tarefa para hoje"

- [ ] O ícone da opção não é lido; só o nome e os cristais.
- [ ] Enquanto grava: a opção tocada é lida como "Escolhendo…" e "ocupado"; um segundo toque não escolhe duas vezes.
- [ ] Depois de escolher: as outras opções saem, e a escolhida aparece como uma tarefa comum, com a linha "Você escolheu · Ajudar em casa" e o botão "Trocar" (dica "Mostra as opções de novo. Dá para trocar até começar.").
- [ ] "Trocar" mostra as opções de novo, com "Escolhida" na atual e o botão "Manter esta".
- [ ] Depois de começar a escolhida, "Trocar" não aparece mais.
- [ ] Nenhuma palavra de pressão ("obrigatório", "você precisa").

### Escolha a ordem

Ordem: "Escolha a ordem" (título), a frase ("Escolha a que quiser fazer primeiro."), e cada tarefa com a posição ("1 de 3") e os botões "Subir Arrumar a cama" e "Descer Arrumar a cama"; no fim, "Pronto".

- [ ] Depois de subir ou descer, o TalkBack anuncia "Arrumar a cama agora é a 1 de 3" sem a pessoa tocar.
- [ ] O primeiro não tem "Subir" ativo e o último não tem "Descer" ativo (lidos como desativados).
- [ ] "Pronto": lido como "Salvando…" enquanto grava; depois, "Ajudar em casa: na sua ordem" e o botão "Mudar a ordem".

## 9. Folha de adiar (bloco 4)

Para chegar aqui: no cartão "Agora" (ou na tarefa guiada, "A fazer" ou "Pausada"), toque em "Adiar".

- [ ] O botão é lido como "Adiar", com a dica "Mostra outros horários para hoje".
- [ ] Com a folha aberta, o TalkBack fica dentro dela: o Meu dia atrás não é lido.

Ordem dentro da folha:
1. "Ainda dá tempo. Quer escolher outro horário?" (título)
2. Cada sugestão, **um botão** com o nome e a hora juntos: "Daqui a 15 min, às 10h20", "Daqui a 30 min, às 10h35", "Daqui a 1 hora, às 11h05", "Depois do almoço, às 13h30" ou "Depois do jantar, às 20h30" (só as que ainda cabem no dia)
3. "Outro horário" (botão), com a dica "Escolhe a hora e os minutos"
4. "Cancelar" (botão), ou o fechar da folha

- [ ] "Outro horário": "Novo horário" lido como **ajustável**, com o valor ("16h30"); deslizar para cima e para baixo com um dedo (gesto de ajuste do TalkBack) muda o valor e lê o novo.
- [ ] Ao lado, "Hora" com "Uma hora mais cedo" e "Uma hora mais tarde", e "Minutos" com "Cinco minutos mais cedo" e "Cinco minutos mais tarde" (botões). No limite do dia, o botão é lido como desativado.
- [ ] "Adiar para 16h30" (botão) e "Voltar às sugestões" (botão).
- [ ] Enquanto adia: "Adiando…" e "ocupado".
- [ ] Depois de adiar: "Combinado. A tarefa ficou para 16h30." é **anunciado sem tocar**, a folha fecha e o cartão mostra "Adiada para 16h30".
- [ ] No modo criança, depois do primeiro adiamento do dia: no lugar do botão "Adiar", a frase "Hoje você já trocou o horário. Dá para fazer agora ou conversar com quem cuida de você." (adolescente: depois do segundo).
- [ ] Fim do dia sem horário possível: "Hoje não tem mais horário para escolher. Dá para fazer agora."
- [ ] Gesto de voltar do Android com a folha aberta: a folha fecha sem adiar.

## 10. Meus cristais (bloco 4)

Para chegar aqui: no Meu dia, o botão dos cristais ao lado da saudação.

- [ ] No Meu dia, o botão é lido como "Seus cristais: 15. Abrir Meus cristais" e o número muda sozinho quando uma tarefa é confirmada na web.

Ordem:
1. "Voltar para o Meu dia" (botão)
2. "Meus cristais" (título)
3. "Seu saldo" e o valor ("15 cristais")
4. Quando tem: "20 cristais a caminho" e "Chegam quando quem cuida de você confirmar a tarefa."
5. "O que aconteceu" (título)
6. Cada linha, da mais nova para a mais antiga: o nome da tarefa (ou "Ajuste da revisão", "Troca na loja", "Ajuste da família"), quando ("hoje, 19h40", "ontem, 8h05" ou a data) e o valor **com o sinal em palavras**: "mais 20 cristais" ou "menos 10 cristais"
7. Mais de 20 linhas: "Ver mais" (botão), lido como "Carregando mais…" enquanto busca

- [ ] O valor negativo não depende da cor: o TalkBack diz "menos".
- [ ] Uma correção que o saldo não cobria: a linha "Ajuste da revisão" lê a tarefa e "Sua família cobriu 7" junto.
- [ ] Sem nada ainda: "Seus cristais vão aparecer aqui" (título) e "Cada tarefa feita traz cristais. Eles aparecem nesta lista.", com o saldo 0.
- [ ] Uma tarefa confirmada na web com a tela aberta: a linha nova aparece em cima e o saldo muda, sem o foco pular.
- [ ] Erro de leitura: "Não deu para abrir seus cristais" e um botão para tentar de novo.

## 11. Área do responsável no celular (bloco 4)

### Entrar como responsável (/guardian-login)

Ordem:
1. "Entrar como responsável" (título)
2. "Use o e-mail e a senha da sua conta. No celular você vê os alertas e as confirmações; as tarefas são criadas na web."
3. "E-mail", caixa de edição (teclado de e-mail)
4. "Senha", caixa de edição de senha, e "Mostrar senha" (botão), que vira "Esconder senha"
5. "Entrar" (botão)
6. "Voltar" (botão)

- [ ] "Entrar" com os campos vazios: "Informe o e-mail." e "Informe a senha." são lidos com cada campo, e o foco vai para o primeiro com erro.
- [ ] Senha errada: "Não deu para entrar" e "E-mail ou senha não conferem." são anunciados e recebem o foco.
- [ ] Conta sem família: "Esta conta ainda não tem uma família. Termine o cadastro na web e entre de novo."
- [ ] Enquanto entra: "Entrando…" e "ocupado".
- [ ] A senha nunca é lida em voz alta letra por letra fora do campo (o TalkBack diz "ponto" ou fica em silêncio, conforme a configuração de "Falar senhas").

### As abas

- [ ] A barra de baixo é lida como "Área do responsável", com as abas "Alertas", "Confirmações" e "Filhos"; a aba com novidades diz o número: "Alertas, 3 novos".
- [ ] A aba aberta é lida como "selecionada".
- [ ] No topo: "Olá, Ana" e "Sair" (botão). "Sair" pergunta antes: "Sair deste celular?", "Para entrar de novo, use o seu e-mail e a sua senha." e os botões; enquanto sai, "Saindo…".

### Alertas

Ordem: "Alertas" (título); "Pedidos de ajuda" (título) e cada pedido ("Luísa pediu ajuda em Arrumar a mochila", "No passo 2", o tempo, "há 3 minutos") com o botão "Marcar como atendido" (lido inteiro: "Marcar como atendido o pedido de Luísa em Arrumar a mochila"); "O que mudou" (título), cada aviso com "Não lida" e "Marcar como lida", e "Marcar todas como lidas".

- [ ] "Marcar como atendido": "Pronto: Luísa vai ver "A ajuda chegou!"." é anunciado sem tocar, e o pedido sai da lista.
- [ ] Um pedido de ajuda novo, com a aba aberta: aparece sozinho e o número da aba muda.
- [ ] Vazio: "Tudo tranquilo por aqui" e a descrição.

### Confirmações

Ordem: "Confirmações" (título); "Selecionar todas" (caixa de seleção, "marcada", "não marcada" ou parcialmente marcada), "Nenhuma selecionada" / "2 selecionadas", "Confirmar selecionadas" (botão); por criança, o nome (título) e "2 tarefas"; cada tarefa com "Selecionar Arrumar a mochila" (caixa de seleção), "Concluída hoje às 19h40", a marca ("Sozinho", "Com lembrete" ou "Com ajuda"), "Confirmar" (lido "Confirmar Arrumar a mochila de Luísa") e "Pedir revisão" (lido "Pedir revisão de Arrumar a mochila de Luísa").

- [ ] Confirmar uma: "Confirmada: Arrumar a mochila." é anunciado e o item sai.
- [ ] Já confirmada por outra pessoa: "1 já tinha sido confirmada por Bruno às 19h02." é anunciado.
- [ ] "Pedir revisão" abre a folha: "Pedir revisão" (título), a descrição, "O que precisa ajustar?" (caixa de edição) com a dica e o contador "12 de 280"; enviar vazio anuncia "Escreva o que precisa ajustar."; enviado: "Revisão pedida: "Arrumar a mochila" voltou para Luísa.".
- [ ] Vazio: "Nada esperando por você" e a descrição.

### Filhos

Ordem, para cada filho: o nome (título), "Luísa tem 15 cristais", "Celular conectado" ou "Sem celular conectado", e "Usar como Luísa" (botão) com a dica "Abre o app da criança neste celular. O que ela fizer fica registrado como dela. Para voltar, use a sua biometria ou senha."

- [ ] "Usar como Luísa" abre o Meu dia da Luísa (seção 5) neste celular.

## 12. Modo criança e sair dele (bloco 4)

No modo criança (o celular do responsável usado como a Luísa):

- [ ] No Meu dia, ao lado dos cristais, o botão com o cadeado é lido como "Sair do modo criança".
- [ ] O gesto de voltar do Android no Meu dia **não** sai do modo criança nem fecha o app para a área do responsável.

Tela de sair (/child-mode-exit), ordem:
1. "Voltar para a área do responsável" (título)
2. "Só Ana pode sair. Confirme com a biometria ou com a senha da conta." (sem biometria cadastrada: "Só Ana pode sair. Confirme com a senha da conta.")
3. "Usar biometria" (botão), só quando o celular tem biometria
4. "Senha da conta", caixa de edição de senha
5. "Sair do modo criança" (botão)
6. "Continuar no modo criança" (botão)

- [ ] "Usar biometria": o pedido do sistema diz "Confirme para sair do modo criança", com "Cancelar". Biometria que não confere: "A biometria não confirmou. Tente de novo ou use a senha." é anunciado.
- [ ] Senha vazia: "Informe a senha."; senha errada: "A senha não confere."; os dois anunciados e com o foco no aviso.
- [ ] Enquanto confere: "Conferindo…" e "ocupado".
- [ ] Certo: volta para a área do responsável, na aba "Alertas".
- [ ] "Continuar no modo criança" volta para o Meu dia, sem pedir nada.

### Área dos pais no celular da criança (B5-0)

No celular pareado da própria criança (não no modo "Usar como"):

- [ ] No fim do Meu dia, depois de tudo: "Área dos pais" (botão), com a dica "Pede o e-mail e a senha de um responsável".
- [ ] A tela de login lê "Área dos pais" (título) e "Para quem cuida de Luísa: entre com o seu e-mail e a sua senha. O celular continua conectado a Luísa.", depois os mesmos campos e botões do login do responsável (seção 11).
- [ ] Conta de outra família: "Esta conta não é de um responsável de Luísa. O celular continua de Luísa." é anunciado e recebe o foco.
- [ ] Dentro: as abas da seção 11. No topo, "Olá, Ana" e "Voltar para Luísa" (botão), com a dica "Fecha a área dos pais neste celular". Não existe "Sair" nem "Usar como".
- [ ] "Voltar para Luísa" volta ao Meu dia sem pedir nada. O gesto de voltar do Android faz o mesmo.
- [ ] Depois de 10 minutos sem tocar: volta ao Meu dia e anuncia "A área dos pais fechou depois de 10 minutos sem uso.". Depois de mais de 1 minuto em segundo plano, ao voltar: "A área dos pais fechou porque o app ficou em segundo plano.".
- [ ] Com a área aberta, tocar num lembrete: abre a tarefa. O gesto de voltar leva ao Meu dia, não à área dos pais. Abrir "Área dos pais" de novo pede a senha.

## 13. Lembretes (bloco 4)

- [ ] Antes do pedido do sistema: "Posso te avisar na hora das tarefas?", a explicação e os botões "Ativar avisos" e "Agora não".
- [ ] Avisos negados: "Os avisos das tarefas estão desligados. Dá para ligar nas configurações do celular." e "Abrir configurações".
- [ ] A notificação é lida como "Agora: Arrumar a mochila. Oi, Luísa! Quando quiser, é só tocar para abrir." (só o primeiro nome e a tarefa).

## 13b. Meu progresso (bloco 5)

Para chegar aqui: no Meu dia, o botão de pegada ao lado dos cristais. Vira a primeira tela da aba Mapa (B5-3).

- [ ] No Meu dia, o botão é lido como "Meu progresso" (adolescente: "Progresso"), com a dica "Mostra suas habilidades e suas pegadas".

Ordem:
1. "Voltar para o Meu dia" (botão)
2. "Meu progresso" (título) e a frase de abertura
3. Cada habilidade, **um botão** lido inteiro: o nome, o nível ("Nível 2 de 3: com lembrete"), a trilha como resumo ("Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita"), a meta ("3 de 5 sozinho para revelar a próxima parte do mapa") e o quanto falta ("Falta 1 pegada sozinho para subir"). Dica: "Ver as pegadas de Organização".

- [ ] Os degraus e as pegadas sozinhas não são lidas na lista: o resumo da trilha diz tudo.
- [ ] Já no nível mais alto: "Você já faz sozinho. Continue praticando!", sem meta.
- [ ] Habilidade sem pegada: "Ainda sem pegadas. A primeira vem com a próxima tarefa."
- [ ] Uma tarefa concluída com a tela aberta: a trilha e a frase mudam sozinhas, sem o foco pular.
- [ ] Adolescente: "Progresso", "3 de 5 sozinho para o próximo nível", "Falta 1 sozinho para subir de nível" e o resumo da semana, "Praticou Organização em 5 dos 7 dias".

### Detalhe da habilidade (/progress/[id])

1. "Voltar para Meu progresso" (botão)
2. O nome da habilidade (título)
3. O nível, a meta, o quanto falta (e a semana, no adolescente), lidos juntos
4. "Suas pegadas" (título) e "Da mais nova para a mais antiga."
5. Cada pegada lida com a marca, a tarefa e o dia: "Sozinho, Preparar a mochila, ontem"; a de habilidade secundária termina com "meia pegada"; a não feita diz "Não feita", sem tom de erro.

## 13c. As abas e o Mapa (bloco 5)

- [ ] Embaixo do Meu dia: a barra lida como "Menu", com as abas "Hoje" e "Mapa"; a aberta é lida como "selecionada". Na tarefa, nos cristais e em Meu progresso a barra não aparece.
- [ ] O botão voltar do Android no Mapa leva para o Hoje.

Ordem no Mapa (/map):
1. "Mapa" (título; adolescente: "Atlas") e "Ver em lista" (botão)
2. A frase de abertura
3. A lista "Mapa, 5 regiões" e, de cima para baixo, cada região **um botão**: "Organização, com lembrete, névoa parcial", com a dica "Toque para ver as pegadas". A região revelada diz "região revelada"; a que desceu de nível, "névoa leve".
4. Com mais de 8 habilidades: "Mais 1 habilidade na lista"

- [ ] A ilustração não é lida; só as regiões.
- [ ] Adolescente: "Organização, com lembrete, nível 2 de 3", e ", voltou um nível" depois de uma queda.
- [ ] Movimento reduzido ligado (no app ou no Android): a região que acabou de ser revelada aparece já sem névoa, sem animação.
- [ ] Uma tarefa concluída com o mapa aberto: a névoa muda sozinha, sem o foco pular.

## 14. Fora das telas

- [ ] Instalação do APK: o Android pede a câmera só quando a pessoa toca em "Ler QR code", e as notificações (Android 13 ou mais novo) só depois de "Ativar avisos". A biometria não pede permissão na hora: é usada só em "Usar biometria". Configurações > Apps > Hackathon FIAP > Permissões mostra "Câmera" e "Notificações".
- [ ] Na tela inicial do celular, o ícone é lido como "Hackathon FIAP".
