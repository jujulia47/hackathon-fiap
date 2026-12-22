# Fase 5 — Preferências: o que cada uma muda

Cada preferência tem um efeito definido uma vez só, igual na web e no mobile. As telas não decidem nada sozinhas: leem o resultado de um único provedor de preferências (`PreferencesProvider`, com a lógica em `packages/core`).

## Tabela

| Preferência | Valores | O que muda | Como (token ou comportamento) | Quem muda | Padrão |
|---|---|---|---|---|---|
| Tamanho da leitura | Nível 1 a 4 | Todos os textos e a área dos ícones de tarefa | Multiplica os estilos de texto por `font-scale-1` (0,875), `-2` (1), `-3` (1,25) ou `-4` (1,5). Soma com a escala do sistema (Dynamic Type, fonte do Android, zoom do navegador). No nível 4 os cartões vão para uma coluna e os rótulos quebram linha, sem cortar texto | Criança e responsáveis | Nível 2 |
| Tema | Automático, Pergaminho, Noite, Alto contraste claro, Alto contraste escuro | Cores de toda a interface | Troca o conjunto de tokens de cor (`light`, `dark`, `contrast-light`, `contrast-dark`). Automático: Pergaminho de manhã, à tarde e no fim do dia; Noite à noite | Criança e responsáveis | Automático |
| Período do dia | (automático, sem escolha) | Banner do Meu dia, mapa e tom do fundo | Escolhe a imagem do período (manhã, tarde, fim do dia, noite). Com tema fixo, a ilustração continua mudando, mas o tema não. No alto contraste o fundo não recebe tom de período | — | — |
| Fonte para dislexia | Ligada ou desligada | Títulos e textos | Troca as famílias `display` e `body` por `dyslexia` (OpenDyslexic) | Responsáveis | Desligada |
| Modo simples | Ligado ou desligado | Quantidade de coisas por tela | Uma ação por tela: o Meu dia mostra só o cartão "Agora" e o botão "Ver o resto do dia"; listas recolhidas; espaço `space-6` entre blocos; ilustração reduzida (banner sem elementos decorativos) | Só responsáveis | Desligado |
| Baixo estímulo | Ligado ou desligado | Movimento, som e ilustração | Liga movimento reduzido e desliga os sons. As ilustrações ficam paradas | Só responsáveis | Desligado |
| Movimento reduzido | Ligado ou desligado | Animações | Para o movimento ambiente (sol, nuvens, pássaros, estrelas, névoa) e troca as transições por mudanças imediatas (`duration-*` = 0) | Criança e responsáveis | Segue o sistema |
| Sons do app | Ligados ou desligados | Efeitos sonoros curtos (concluir, carimbo novo) | Toca ou não os efeitos. Nunca afeta a leitura em voz alta | Criança e responsáveis | Ligados |
| Leitura em voz alta | Ligada ou desligada | Áudio das tarefas | Mostra o botão Ouvir no cartão da tarefa, em cada etapa, nos recados e no tour. Lê título, etapas e retornos ("+20 cristais a caminho"). Não lê sozinha ao abrir a tela; a criança toca em Ouvir | Criança e responsáveis | Ligada no modo criança, desligada no adolescente |

## Configurações dos responsáveis (não são preferências de acessibilidade)

- **Liberar a conferência automaticamente** (por filho): desligada por padrão. Detalhes em `fase5/decisoes-de-produto.md`, seção Automações e alertas.
- **Como chegam os alertas** (por responsável): para cada tipo, na hora ou no resumo do dia.

## Regras de prioridade

- **Movimento reduzido vale se qualquer fonte pedir:** a preferência do app, o baixo estímulo ou a configuração do sistema (`prefers-reduced-motion` na web, `AccessibilityInfo.isReduceMotionEnabled` no mobile).
- **Tamanho da leitura multiplica, não substitui,** a escala do sistema. Nível 4 com fonte grande do sistema continua sem cortar texto.
- **Tema fixo desliga o automático.** Alto contraste vence o tom de período.
- **Baixo estímulo prevalece sobre o que a criança escolheu:** se os responsáveis ligaram, ela não consegue ativar sons nem animações.
- **Responsáveis têm as mesmas preferências** na própria conta, menos modo simples e baixo estímulo, que são de apoio à criança.

## Como é aplicado

- **Web:** atributos no `<html>`: `data-theme`, `data-font-scale`, `data-font`, `data-simple`, `data-motion`. As variáveis CSS e as classes do Tailwind leem esses atributos.
- **Mobile:** um `ThemeProvider` expõe cores, escala, família e flags. O componente `Text` do Design System aplica escala e família. As animações consultam `useReducedMotion`.
- **Persistência:** tabela de preferências por perfil (criança ou responsável) no Supabase. Salva a cada mudança, com cópia local no aparelho. É aplicada antes da primeira tela, para não piscar o tema errado. Ao reabrir o app, tudo volta como estava (cenário de aceite da aula).

## Como testar

| Caso | Resultado esperado |
|---|---|
| Ativar nível 4 de leitura e abrir o Meu dia | Textos 1,5×, cartões em coluna, nada cortado |
| Ativar baixo estímulo pelo responsável e abrir o celular da criança | Sem animações e sem sons; alternadores de som e movimento bloqueados para ela |
| Sistema com movimento reduzido e preferência do app desligada | Sem animações |
| Tema automático às 19h | Tema Noite e mapa da noite |
| Tema fixo Pergaminho às 21h | Tema claro, mapa da noite |
| Alto contraste | Texto e controles passam no contraste; fundo sem tom de período |
| Fonte para dislexia | Títulos e textos em OpenDyslexic na web e no mobile |
| Fechar e reabrir o app | Todas as preferências reaplicadas antes da primeira tela |
| Leitura em voz alta ligada | Botão Ouvir visível na tarefa e nas etapas; desligada, o botão some |
