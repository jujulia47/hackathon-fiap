# TalkBack · lista de conferência do bloco 3

Para percorrer o app do celular com o TalkBack ligado e marcar cada item. Vale para o APK 0.3.0 (perfil preview); no Expo Go o resultado é o mesmo, menos o que está marcado como "só no APK".

## Como percorrer

- Ligue o TalkBack em Configurações > Acessibilidade > TalkBack. Deslize para a direita para ir ao próximo item e para a esquerda para voltar. Toque duas vezes para ativar.
- A ordem esperada é a de cima para baixo da tela. Entre aspas está o texto que o app manda; o TalkBack acrescenta o papel ("Botão", "Título", "Caixa de seleção", "marcada") com as palavras da versão dele, e isso pode variar um pouco.
- Faça uma vez com o tema claro e uma vez com fonte grande (Configurações > Tela > Tamanho da fonte no máximo): nada pode sumir nem ficar cortado.
- Anote o problema ao lado do item, com a tela e o que foi lido.

## 1. Abrindo o app

- [ ] Enquanto confere a sessão: "Abrindo…", lido como "em andamento" ou "ocupado".
- [ ] Sem internet e com uma sessão salva: o título "Não deu para abrir o app", a descrição do erro e o botão "Tentar de novo".

## 2. Boas-vindas (/welcome)

Ordem:
1. "Que bom ter você aqui!" (título)
2. "Aqui você acompanha suas tarefas, um passo de cada vez."
3. "Tenho um código" (botão)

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

## 8. Fora das telas

- [ ] Instalação do APK: o Android pede só a câmera, e só quando a pessoa toca em "Ler QR code" (Configurações > Apps > Hackathon FIAP > Permissões mostra só "Câmera").
- [ ] Na tela inicial do celular, o ícone é lido como "Hackathon FIAP".
