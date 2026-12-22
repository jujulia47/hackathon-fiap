# Fundamentação

Por que o produto funciona do jeito que funciona. Vai para o repositório em `docs/fundamentacao.md`. Rascunho de 07/12/2026: revisar no fim do desenvolvimento e ajustar o que mudar.

## O problema que escolhemos atacar

Os apps de rotina para crianças costumam medir esforço por quantidade: cada tarefa feita vale pontos, e quem acumula mais vai melhor. O briefing do hackathon pede o contrário: reconhecer conquistas sem criar uma dinâmica de cobrança, e diferenciar domínio de uma habilidade de repetição de tarefa (Cenário D).

A pergunta que guiou o produto foi: **o que muda na vida da criança quando ela "melhora" numa rotina?** A resposta não é fazer mais vezes. É precisar de menos apoio para fazer.

## Autonomia como medida de progresso

Cada habilidade (Organização, Cuidado comigo, Escola e estudos…) tem três níveis, medidos pelo apoio que a criança precisou nas últimas vezes:

- **com ajuda:** pediu ajuda durante a tarefa;
- **com lembrete:** fez depois de adiar, de um segundo lembrete ou de uma revisão;
- **sozinha:** fez no horário, sem ajuda e sem adiar.

O nível sobe quando 4 das últimas 5 marcas estão no degrau de cima e desce com 3 tarefas não realizadas em 5. Conta qualquer tarefa que treina aquela habilidade. Os pais não precisam saber que habilidade cada tarefa desenvolve: as tarefas do catálogo já vêm com elas. Fazer a mesma tarefa cem vezes com ajuda não sobe o nível; fazer cinco vezes sozinha, sobe.

Base: a ideia central do método Montessori, resumida na frase "ajude-me a fazer sozinho". O adulto prepara o ambiente e oferece apoio, e o objetivo é que esse apoio deixe de ser necessário. Atividades de vida prática (vestir-se, arrumar as próprias coisas, cuidar do espaço) são o centro do método e são exatamente as tarefas do app.

## Pontos separados do progresso

Os cristais (a moeda do app) servem para a loja de experiências. Eles não medem progresso:

- a tarefa rende o mesmo valor com ajuda, com lembrete ou sozinha;
- pedir ajuda nunca rende menos;
- só a tarefa não realizada não rende.

Se pedir ajuda custasse cristais, a criança aprenderia a esconder a dificuldade. Separar as duas coisas deixa o pedido de ajuda livre, e ele vira informação para os pais, não falha.

## Sem punição, com consequências lógicas

Nada do que foi ganho é retirado: cristais no saldo, carimbos no diário e trocas feitas ficam. Isso não significa ausência de consequência. As consequências existem, mas são ligadas ao próprio comportamento:

- não fez no horário → pode escolher outro horário (1 vez para a criança, 2 para o adolescente);
- não fez no dia → a tarefa fica como não realizada e não rende cristais;
- deixou de fazer com frequência → o nível da habilidade desce e a tarefa volta a pedir conferência dos pais.

Base: Disciplina Positiva (Jane Nelsen), que troca punição por consequência lógica, relacionada ao comportamento, respeitosa e combinada antes. A volta da conferência é o exemplo mais claro: a família não castiga, só volta a acompanhar mais de perto o que ainda não está firme.

O mesmo vale para o erro do adulto. Quando um responsável corrige uma aprovação feita por engano, o estorno nunca deixa o saldo negativo e a troca já feita não é desfeita. A diferença fica registrada como "ajuste absorvido pela família".

## Confiança progressiva

Quando a criança faz uma tarefa sozinha de forma consistente, o app sugere aos pais que ela deixe de precisar de conferência. Os pais decidem. A autonomia deixa de ser só um discurso e vira uma mudança real na rotina da família.

## Tom de voz

Nenhuma mensagem cobra, compara ou culpa. Exemplos usados no app:

- "Ainda dá tempo. Quer escolher outro horário?"
- "Pedi ajuda para a mamãe. Enquanto a ajuda não vem, que tal tentar o próximo passo?"
- "Faltam 15 cristais. Você está quase lá!"

O temporizador é "tempo sugerido": sem vermelho, sem alarme, e ao zerar mostra "continue no seu ritmo".

## Duas faixas etárias

O app tem um modo criança (6 a 11 anos) e um modo adolescente (12 a 18). O adolescente não é tratado como criança grande:

- propõe tarefas e metas aos pais;
- configura os próprios lembretes;
- pode dizer "hoje não vou fazer", com motivo opcional;
- quando deixa cair uma tarefa, propõe um novo combinado em vez de só perder o nível.

Liberdade com limites, outro princípio montessoriano: a criança menor recebe poucas escolhas claras (a ordem das tarefas ou 1 entre 3), e o adolescente recebe mais espaço de gestão.

## Acessibilidade como parte do público

- **Leitura em voz alta:** a BNCC coloca a alfabetização como foco dos dois primeiros anos do Ensino Fundamental, então crianças de 6 e 7 anos ainda estão aprendendo a ler. A voz também atende crianças com dislexia ou baixa visão.
- **Entrada sem leitura:** a criança não tem senha. Os pais conectam o celular uma vez, com um código ou QR, e ela abre o app direto no Meu dia. O adolescente pode criar um PIN só para as reflexões privadas do diário.
- **Preferências por criança:** tamanho de fonte, contraste, tema, fonte para dislexia, modo simples, movimento reduzido e sons. Ficam salvas no backend e valem em qualquer aparelho.
- **Nunca só cor:** as pegadas têm ícone (pé, sino, mão) além da cor.

## A metáfora do mapa

Cada habilidade é uma região de um mapa coberta de névoa. A névoa some conforme o nível sobe e volta bem leve se o nível desce, deixando a região visível. Mostra que é hora de praticar de novo, sem parecer que o caminho foi perdido. As conquistas viram carimbos num diário de viagem e ficam para sempre.

O mapa é um mundo próprio, sem personagens ou lugares de obras protegidas, desenhado para o projeto.

## Dados de crianças

O app guarda o mínimo:

- não guarda foto da criança, data de nascimento completa nem diagnóstico;
- a reflexão escrita do adolescente é privada, e os pais veem só o resumo;
- cada família só enxerga os próprios dados, e essa regra é aplicada no banco.

Detalhes em `docs/privacidade.md`, com base na LGPD e no ECA Digital (Lei 15.211/2025).
