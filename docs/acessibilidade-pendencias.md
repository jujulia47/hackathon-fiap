# Acessibilidade · pendências conhecidas

O que a verificação automática encontrou e não foi corrigido, com a tela, a regra e o motivo. Cada item sai daqui quando for corrigido.

## Como as telas são verificadas

- **axe nas telas** (`apps/web/e2e/accessibility.spec.ts`): uma varredura com as regras WCAG 2.2 A e AA por tela, no estado principal de cada uma. Telas cobertas:
  - login, cadastro e /invite sem sessão (com e sem código);
  - os passos do onboarding;
  - painel, filhos, perfil do filho e novo filho;
  - família, também com o diálogo de convite aberto e o código à mostra;
  - tarefas;
  - nova tarefa no primeiro passo, no catálogo e no formulário;
  - edição de tarefa.

  Também há varreduras com erros: o login recusado, o cadastro com erros nos campos e o formulário de tarefa com o ErrorSummary.
- **axe nas histórias do Storybook**: cada componente, em todos os estados e nos 4 temas (ADR-013).
- **Só no teclado** (`apps/web/e2e/keyboard.spec.ts`): do login até uma tarefa criada pelo catálogo, sem clique. A cada tecla, o teste confere que o elemento focado está visível na tela. Ele também confere o "Pular para o conteúdo" e que o Esc fecha os diálogos e devolve o foco.

## Pendências abertas

Nenhuma. A varredura de 22/12/2026 encontrou três problemas, todos corrigidos:

| Tela | Regra | O que era | Correção |
|---|---|---|---|
| Cadastro e formulário de tarefa (ErrorSummary) | `target-size` (WCAG 2.5.8) | Os links do resumo de erros tinham menos de 24 px de altura | Cada link tem no mínimo a altura `control-sm` (32 px) |
| Nova tarefa e telas abertas por um link dentro do `<main>` | Foco visível (WCAG 2.4.3 e 2.4.7), visto no teste só no teclado | A tela anterior fica montada e escondida (Cache Components), e o foco ia junto com ela, para o vazio | O título da nova tela recebe o foco quando o foco fica num elemento escondido; no catálogo, o foco vai para a linha "Do catálogo: …" ou para o título |
| Login (depois de entrar) | Foco visível, visto no teste só no teclado | Depois do login, o foco ficava no `<body>` | O título do login usa o `PageTitle`, e o título do painel recebe o foco |

Uma quarta violação (`color-contrast` no botão "Concluir" do onboarding) não era um problema da tela. O axe mediu a cor no meio da transição do botão, que acabava de trocar de variante. A varredura agora espera as transições terminarem, e a cor final passa.

## O que a verificação automática não cobre

- **Leitores de tela reais** (NVDA, VoiceOver, TalkBack): não testados nesta fase. O axe e os testes confirmam nomes, papéis e foco, mas não como cada leitor anuncia.
- **Zoom de 400% e texto ampliado** (WCAG 1.4.4 e 1.4.10): o E2E confere 360 px sem rolagem lateral no onboarding e no painel; as outras telas ainda não.
- **O app do celular** (Expo): fora desta varredura, que é só da web. Os testes do jest conferem rótulos, papéis e estados; o TalkBack num celular de verdade segue a lista de conferência em [acessibilidade-talkback-bloco-3.md](acessibilidade-talkback-bloco-3.md).

## O que o bloco 3 deixou para depois (app do celular)

| O quê | Onde | Por que ficou | Como fica até lá |
|---|---|---|---|
| Leitura em voz alta e o botão "Ouvir" | Tarefa guiada (etapas) e Meu dia | Pedido para o bloco seguinte; precisa do expo-speech e de uma regra para não falar por cima do TalkBack | Quem precisa de leitura usa o TalkBack: cada etapa é lida inteira ("Etapa 2 de 3: …") |
| Sons (concluir, ajuda chegou, fim do tempo sugerido) | Tarefa guiada | Precisa da preferência de som (preferencias.md) e de arquivos de áudio curtos; nada de som sem a preferência ligada | Tudo é visual e anunciado pelo leitor de tela; o tempo sugerido não toca alarme por decisão de produto |
| Carimbo da Celebration | Tela da tarefa depois de concluir | A ilustração do carimbo ainda não existe no design | Variação simples: o círculo do cristal, o texto e o botão de voltar, anunciados como uma região |
| Ícone do app | Tela inicial do Android e o APK | O ícone final ainda não foi desenhado; o app usa o ícone e o splash provisórios | Nome "Hackathon FIAP" lido pelo TalkBack na tela inicial do celular |

