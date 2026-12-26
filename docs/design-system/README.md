# Mapa antigo

Design System do app de rotina familiar do Hackathon da Fase 5 (FIAP POSTECH). O nome do produto ainda será definido; "Mapa antigo" é o nome da direção visual escolhida.

A rotina da criança é uma jornada num mapa desenhado à mão: cada tarefa é um passo no caminho, cada habilidade é uma região coberta de névoa que se revela conforme a autonomia cresce, e cada conquista vira um carimbo no diário de viagem. A atmosfera é de livro de aventura antigo — pergaminho, tinta, terracota, floresta e ouro — acolhedora, nunca infantilizada demais, para servir de 6 a 18 anos.

## Princípios

1. **Menos cobrança, mais autonomia.** A interface convida, não pressiona. Nada pisca, nada fica vermelho porque o tempo acabou.
2. **Uma coisa importante por vez.** A tarefa de agora sempre em destaque; o resto pode esperar abaixo.
3. **Acessível de verdade.** Todo texto passa de 4,5:1 nos quatro temas; nada depende só de cor; toda área tocável tem pelo menos 48px.
4. **O mundo é nosso.** Fantasia de mapa e expedição sem nomes, lugares ou personagens de obras existentes.
5. **Bordas, não sombras.** Superfícies separadas por linhas finas de tinta (`line`), como num mapa impresso.

## Tom de voz

A interface fala com a criança como um guia de expedição gentil: frases curtas, verbo primeiro, sem julgamento.

| Situação | Assim | Não assim |
|---|---|---|
| Tarefa no horário | "Agora: preparar a mochila" | "Você precisa preparar a mochila!" |
| Passou do horário | "Ainda dá tempo. Quer escolher outro horário?" | "Você atrasou a tarefa." |
| Pedido de ajuda | "Pedi ajuda para a mamãe. Enquanto a ajuda não vem, que tal tentar o próximo passo?" | "Tarefa travada." |
| Revisão dos pais | "Vamos ajustar? Faltou o travesseiro." | "Tarefa reprovada." |
| Saldo insuficiente | "Faltam 15 cristais. Você está quase lá!" | "Saldo insuficiente." |
| Timer zerou | "Continue no seu ritmo." | "Tempo esgotado!" |
| Nível desceu | "Essa precisa de um pouco mais de prática." | "Você perdeu o nível." |

- Sentença em caixa normal, sem caixa alta em rótulos.
- Sem "por favor", "simplesmente", "fácil".
- Botões com verbo: "Começar", "Concluir", "Pedir ajuda", "Trocar".
- Modo adolescente: mesmo tom, menos diminutivos, mais direto ("Sua semana", "Novo combinado").

## Cores

A paleta vem do mapa antigo: `surface-page` é o pergaminho, `ink` a tinta, `primary` a terracota, `forest` a floresta, `gold` o ouro dos cristais e `dusk` o azul do entardecer.

| Papel | Token | Regra |
|---|---|---|
| Fundo | `surface-page`, `surface-card`, `surface-sunken` | Página, cartões, áreas recuadas |
| Texto | `ink`, `ink-muted` | Sempre sobre `surface-*` |
| Ação principal | `primary` + `on-primary` | Uma por tela |
| Links e destaque | `primary-ink` | Texto em terracota |
| Concluído / Sozinho | `forest` + `on-forest` | Também regiões reveladas do mapa |
| Cristais / Com lembrete | `gold` (ícone), `gold-ink` (texto) | `gold` nunca como cor de texto |
| Ajuda / Com ajuda | `dusk` | Pedir ajuda nunca usa cor de erro |
| Erro | `error` | Só erros de sistema e de formulário |
| Foco | `focus` | Anel de 2px com 2px de respiro |

**Não existe cor de "falha" para a criança.** Tarefa não realizada usa `ink-muted`, nunca `error`.

### Temas

Quatro temas com os mesmos nomes de token: **Pergaminho** (claro, padrão de dia), **Noite** (escuro, azul-noite), **Alto contraste claro** e **Alto contraste escuro**.

**Tema automático:** de manhã, à tarde e no fim do dia o app usa o Pergaminho; à noite passa sozinho para o tema Noite. Se a criança ou o responsável escolheu um tema fixo (claro, escuro ou alto contraste) nas preferências, essa escolha vale sempre e o tema automático fica desligado.

### Períodos do dia

O banner do Meu dia é uma paisagem em camadas que acompanha o horário: céu em degradê, sol ou lua, três camadas de montanha, pinheiros e, à noite, estrelas e uma cabana com a janela acesa.

| Período | Céu | Paisagem |
|---|---|---|
| Manhã | azul-claro → pêssego | verde-água e verdes, sol baixo, nuvens, pássaros |
| Tarde | dourado | âmbar e caramelo, sol alto, nuvens |
| Fim do dia | coral → rosa | ameixa, sol grande no horizonte, pássaros |
| Noite | azul-marinho → índigo | lua, estrelas, cabana iluminada; o app todo no tema Noite |

O fundo da tela, os cartões e as faixas seguem o **ambiente do período** (veja "Camada colorida (26/12/2026)"). Os antigos `period-*` e `period-*-ink`, que pintavam a tela inteira num tom forte, saíram. Regras:

- Sol, lua, estrelas e pássaros ficam **abaixo da área do texto**: nada de ilustração atrás da saudação.
- Nos temas de alto contraste o período não muda a cor: só a ilustração troca.
- No modo adolescente a paisagem vem sem árvores nem pássaros, com curvas de nível (o atlas).

## Camada colorida (26/12/2026)

Direção aprovada num canvas de design em 26/12/2026. Vale para o app da criança e do adolescente; a web dos pais ganha só as cores de categoria.

### Fundo claro e cartões brancos

- A página das telas da criança é o `period-<período>-page` do período atual: um tom bem claro, nunca a tela inteira colorida.
- Os cartões ficam em `surface-card`, que passou a ser **branco no tema claro** (`#ffffff`), com borda `border-thin` em `period-<período>-line`. Sem sombras.
- Itens de uma lista ficam num cartão só, separados por divisor (`Divider`); nunca caixa dentro de caixa.

### Cores por categoria

Cada categoria de tarefa tem um quadrado com o ícone da tarefa: `category-<key>-surface` de fundo e `category-<key>-ink` no ícone. As chaves são as do core (`home`, `school`, `self_care`, `family`, `leisure`).

| Categoria | Claro (surface / ink) | Noite (surface / ink) | Contraste claro | Contraste Noite |
|---|---|---|---|---|
| Casa (`home`) | `#e3f4e8` / `#2f7a4f` | `#1f3d33` / `#8fe0b5` | 4,57:1 | 7,61:1 |
| Escola (`school`) | `#e4ecff` / `#3559b5` | `#25305e` / `#b9c8ff` | 5,46:1 | 7,68:1 |
| Cuidado pessoal (`self_care`) | `#f1e7fb` / `#7a4fb0` | `#3a2f5c` / `#d6b8ff` | 4,92:1 | 6,98:1 |
| Família (`family`) | `#fde7e3` / `#b5452f` | `#3d2626` / `#ffb3a3` | 4,59:1 | 8,13:1 |
| Lazer (`leisure`) | `#fff3cc` / `#8a6200` | `#3a3320` / `#ffd27a` | 4,95:1 | 8,81:1 |

- **Alto contraste:** surface = `surface-card`, ink = `ink`, e o quadrado ganha a borda `line` (`surface-edge`).
- **Regra conferida por teste:** ink sobre surface ≥ 4,5:1, e 7:1 no alto contraste.
- **Tamanhos:** 48 com ícone de 24 nas listas do celular, 56 com ícone de 40 no "Agora" e no cabeçalho da tarefa; 40 com ícone de 24 na web.
- O quadrado é decorativo: o título ao lado nomeia a tarefa.

### Ambiente do período

Cinco tokens por período (`morning`, `afternoon`, `evening`, `night`):

| Token | Uso |
|---|---|
| `period-<período>-page` | Fundo das telas da criança |
| `period-<período>-line` | Borda dos cartões |
| `period-<período>-accent` | Borda de 2px do cartão "Agora" |
| `period-<período>-band` | Faixa "AGORA" e aba ativa do menu inferior |
| `period-<período>-band-ink` | Texto sobre a faixa |

| Período (tema claro) | page | line | accent | band | band-ink |
|---|---|---|---|---|---|
| Manhã | `#f3f9ff` | `#d6e8f7` | `#3f8fd0` | `#e3f2ff` | `#1d5f8f` |
| Tarde | `#fff8e0` | `#f0dc9c` | `#b8820f` | `#fff0bf` | `#6e4a05` |
| Fim do dia | `#fff1ef` | `#f4cfc9` | `#e0674d` | `#ffe1da` | `#8f3420` |
| Noite (tema claro fixo) | `#f4f2ff` | `#dcd8f5` | `#6a5fd0` | `#ebe8ff` | `#3f3596` |

- **Tema Noite:** os quatro períodos usam `#151b30`, `#38416c`, `#9c8cf0`, `#2b2a5e` e `#ddd6ff`. O tema automático continua: à noite o app passa para o Noite.
- **Alto contraste:** page = `surface-page`, line = `line`, accent = `focus`, band = `surface-sunken`, band-ink = `ink`. Sem tom de período.
- **Ajuste no accent da tarde:** o canvas pedia `#d99a14`, mas ele tem 2,30:1 contra `#fff8e0` e não serve de borda de componente. Ficou `#b8820f`, mesmo matiz e mais escuro: 3,17:1 contra a página e 3,37:1 contra o cartão branco.

**Contrastes conferidos por teste:**

| Período | band-ink / band | accent / page | ink / page | ink-muted / page |
|---|---|---|---|---|
| Manhã | 5,97 | 3,27 | 12,93 | 6,54 |
| Tarde | 6,98 | 3,17 | 12,89 | 6,52 |
| Fim do dia | 6,36 | 3,07 | 12,45 | 6,30 |
| Noite (claro) | 8,11 | 4,56 | 12,40 | 6,27 |
| Tema Noite | 9,49 | 6,03 | 14,13 | 9,54 |

Os limites: band-ink ≥ 4,5:1 (7:1 no alto contraste), accent ≥ 3:1 e ink e ink-muted ≥ 4,5:1.

### Céus

Os banners do Meu dia (`design/ilustracoes/banners-meu-dia`) passaram a ser céus mais baixos, de 350×168 (o PNG @3x tem 1050×504). Há um por período e por modo; o do adolescente vem com curvas de nível. O app mostra a imagem inteira na largura da tela, na proporção do desenho, então nada é cortado: nem o sol nem a lua. As cópias do app (`apps/mobile/assets/images/banners`) saem desses arquivos: o @3x é o próprio PNG, e o @2x é o SVG desenhado a 2x.

### Meu dia

De cima para baixo:

1. **Saudação:** "Boa tarde, Luísa!" (só o primeiro nome) e, embaixo, "São 15h20". Nenhuma frase sobre o tempo.
2. **O céu** do período e do modo.
3. **Progresso:** um cartão com o `ProgressRing` (anel em `forest`, 72dp), o título "Um passo de cada vez" ("Progresso de hoje" no modo adolescente) e "2 de 6 feitas hoje". Contam as tarefas feitas e as que aguardam confirmação, de um total que não inclui as canceladas (`dayProgress` no core).
4. **Cartão "Agora":**
   - borda de 2px em `period-*-accent` e, no topo, a faixa "AGORA" em `period-*-band` e `period-*-band-ink`;
   - o quadrado grande da categoria, o título e "Escola · 3 etapas · às 15h";
   - a frase do tom de voz;
   - o botão principal (primary lg) e o `CrystalChip`. O botão diz "Começar" (começa a tarefa e abre), "Continuar", "Retomar" (retoma e abre) ou "Ajustar".
5. **"Seu dia, no seu ritmo"** ("Seu dia" no adolescente), com "6 atividades" à direita.
   - Grupos manhã, tarde, fim do dia e noite, cada um com o ícone do período no título.
   - Os itens de cada grupo ficam num cartão só, com divisores.
   - A tarefa do "Agora" não se repete na lista.

**TaskCard da lista:**
- o quadrado da categoria e o título;
- a linha "16h30 · ◆ 10 · com conferência", com o cristal como ícone;
- à direita, uma marca de estado de 30dp (`status-mark`):

| Estado | Marca | Leitor de tela |
|---|---|---|
| Feita | verde com ✓ | "Feita" |
| Aguardando confirmação | tracejada dourada com o cristal | "Esperando conferência" |
| A fazer (também em andamento, pausada, em revisão) | contorno vazio | "A fazer" (ou o nome do estado) |
| Não realizada, cancelada | o nome do estado em `ink-muted`, sem cor de falha | o nome do estado |

A tarefa guiada usa o mesmo fundo do período e o quadrado da categoria no cabeçalho.

### Menu inferior (TabBar)

- Um cartão flutuante arredondado: `surface-card` com a linha do período.
- Uma aba por área: Hoje (casa), Mapa, Loja (presente) e Diário (livro).
- A aba ativa é uma pílula em `period-*-band`, com o texto em `period-*-band-ink`.
- O rótulo aparece sempre, e cada aba tem no mínimo 48dp.
- O menu só aparece no app quando houver pelo menos duas áreas de verdade: Mapa, Loja e Diário chegam nos blocos 4 e 5. Até lá, ele fica só no catálogo de componentes.

### Ícones novos

- **Períodos:** `periodo-manha` (sol acima do horizonte), `periodo-tarde` (sol a pino), `periodo-fim-do-dia` (sol no horizonte) e `periodo-noite` (lua com estrela). No código: `morning`, `afternoon`, `evening` e `night`.
- **Loja:** `presente` (`gift`).

## Tipografia

| Família | Uso |
|---|---|
| **Fraunces** (`display`) | Títulos: saudação, nome da tarefa, seções. Dá o ar de livro de aventura. |
| **Atkinson Hyperlegible** (`body`) | Todo o resto. Criada pelo Braille Institute para máxima legibilidade, com letras de formas bem distintas. |
| **OpenDyslexic** (`dyslexia`) | Substitui as duas quando a preferência "fonte para dislexia" está ativa. |

Fraunces e Atkinson Hyperlegible vêm do Google Fonts. OpenDyslexic (regular e negrito, latin) está em `fonts/`, sob a SIL Open Font License 1.1 (`fonts/OpenDyslexic-OFL.txt`), e entra como arquivo nos dois apps.

**Tamanho de leitura em 4 níveis** (`font-scale-1` a `font-scale-4`: 0,875 · 1 · 1,25 · 1,5). O nível escolhido multiplica todos os estilos e **se soma** à escala de fonte do sistema operacional (Dynamic Type no iOS, tamanho de fonte no Android, zoom no navegador). No nível 4 o layout reorganiza (cartões em coluna, menos itens por linha), nunca corta texto. `caption` (13px) é o menor texto permitido.

## Espaçamento e toque

Escala de 4px: `space-1` (4) a `space-12` (48). Toda área tocável tem no mínimo `tap-target` (48px) de altura e largura, mesmo quando o ícone é menor. No modo simples, os cartões usam `space-6` entre si e só um cartão de ação aparece por tela.

## Raios

`radius-sm` (6px) para chips e campos, `radius-md` (12px) para cartões e botões, `radius-lg` (20px) para banners, modais e regiões do mapa, `radius-pill` para pegadas e contadores.

## Pegadas (marcas de apoio)

Cada ocorrência concluída deixa uma pegada na trilha da habilidade. **Cor e ícone sempre juntos**, para não depender só de cor:

| Marca | Cor | Ícone |
|---|---|---|
| Sozinho | `forest` | pé |
| Com lembrete | `gold` | sino |
| Com ajuda | `dusk` | mão |

Pegada de habilidade secundária é desenhada com metade do tamanho. As três cores diferem também em luminosidade, não só em matiz.

## Iconografia

Ícones de traço (outline), 2px, cantos arredondados, como desenhados a pena: um conjunto próprio de 76 ícones em `design/ilustracoes/icones` (marcas de apoio, ações, tarefa e tempo, áreas, períodos do dia, tarefas e as figuras da senha). Tamanhos `icon-sm` (16px) em selos, `icon-md` (24px) na interface e `icon-lg` (40px) nos cartões de tarefa. Ícone sozinho sempre tem rótulo acessível (`aria-label` / `accessibilityLabel`) em português.

## Ilustração

**Simples, com poucos detalhes que fazem diferença.** Formas planas com contorno de tinta, poucas camadas e nenhuma textura pesada. O detalhe vai onde conta: a parada de cada habilidade, a névoa, a trilha e a bandeira do mirante. Leve no celular e fácil de ler.

- Mapa desenhado à mão: contornos de terreno, trilhas tracejadas, rosa dos ventos, névoa em camadas.
- Regiões das habilidades com névoa que some em 3 etapas conforme o nível.
- Céu por período: sol, luz de tarde, pôr do sol, estrelas.
- **Modo adolescente:** o mesmo mundo como atlas de expedição — menos ilustração, mais cartografia, linhas finas e legendas.
- Sem personagens, mascotes ou lugares de obras existentes. Avatar da criança é escolhido por ela.

## Movimento

Dois tipos de movimento:

- **Retorno de ação:** suave e curto (150–300ms), como o cristal entrando ou a névoa se dissipando.
- **Ambiente do banner:** lento e sutil, para dar vida à paisagem. O sol e a lua flutuam alguns pixels (3s), os pássaros planam (7s), as nuvens deslizam (9s) e as estrelas piscam devagar. Nunca rápido, nunca piscando forte, nunca atrás do texto.

Com **movimento reduzido** ativo (preferência do app, modo baixo estímulo ou configuração do sistema), todo movimento para e as trocas viram imediatas.

## Modos e preferências

| Preferência | O que muda no sistema |
|---|---|
| Leitura (4 níveis) | `font-scale-*` |
| Contraste e tema | Troca entre os 4 temas |
| Fonte para dislexia | Família `dyslexia` |
| Modo simples | Uma ação por tela, `space-6` entre blocos, ilustrações reduzidas |
| Baixo estímulo | Movimento reduzido e sons desligados |

Modo criança (6–11) e modo adolescente (12–18) usam **os mesmos tokens**; muda a densidade de ilustração e o vocabulário.

## Acessibilidade — checklist de cada tela

- Texto 4,5:1 nos 4 temas; ícones, bordas de controle e foco 3:1.
- Nenhuma informação só por cor (pegadas, estados, erros têm ícone ou texto).
- Áreas tocáveis de 48px.
- Foco visível e ordem lógica na web; rótulos em leitor de tela no mobile.
- Texto não corta no nível de leitura 4.
- Respeita movimento reduzido.

## Componentes

Os componentes vivem em `components/bundle.css` (classes `ma-*`, só com variáveis dos tokens) e cada um tem prévia e guia na aba Componentes. Na web eles viram componentes React com Tailwind; no celular, componentes React Native com os mesmos tokens. Nomes e estados são os mesmos nas duas plataformas.

| Grupo | Componentes |
|---|---|
| Ações | Button, IconButton, TextLink |
| Formulário | TextField, TextArea, Checkbox, Toggle, ChoiceChips, DayPicker, SegmentedControl, Stepper, PasswordEntry |
| Conteúdo | Card, StatusBadge, TaskCard, CrystalChip, Avatar, ListItem |
| Progresso | FootprintTrail, WeekBars, VisualTimer, StepList |
| Navegação | SideNav, TabBar, TopBar |
| Retorno | AlertBanner, Toast, EmptyState, Loading, ErrorState, Celebration |
| Sobreposições | Modal, BottomSheet |
| Fundamentos | Icon |

**Estados de todo componente interativo:** normal, hover (web), foco (anel `focus` de 2px com 2px de respiro), pressionado, desabilitado, carregando (`aria-busy`) e, nos campos, erro e sucesso. Erro sempre com ícone e texto que diz como resolver.

**Links (B3-9c, 26/12/2026): link solto, sem sublinhado; link dentro de frase, sublinhado.**
- *Link solto* é uma ação sozinha na linha ("Ver a semana", "Catálogo de componentes", "Sair (teste)", os erros do ErrorSummary, a ação do Toast). Fica em `primary-ink`, sem sublinhado em nenhum estado (normal, hover, pressionado, foco), com área tocável de `tap-target` (48px) e o anel `focus`. No hover e no pressionado muda só o fundo, para `surface-sunken`. Na web: `Button`/`ButtonLink` com `variant="ghost"` ou a classe `linkClass`; no celular: `Button variant="ghost"` ou `TextLink`.
- *Link dentro de frase* fica num trecho de texto corrido ("Ainda não tem conta? **Criar conta**"). É sublinhado, para se distinguir das palavras em volta por mais do que a cor; na web, o sublinhado engrossa (`border-thick`) no hover. Na web: a classe `inlineLinkClass`; no celular: `<TextLink inline>` dentro de um `Text`.

**Retorno ao usuário, do mais leve ao mais forte:** `Toast` (ação feita, some sozinho) → `AlertBanner` (fica na página até resolver) → `Modal` (decisão que não se desfaz fácil). Tela sem conteúdo: `EmptyState`; carregando: `Loading`; falhou: `ErrorState`; conquista: `Celebration`.

**Cores de superfície:** `forest-surface`, `gold-surface`, `dusk-surface` e `error-surface` são os fundos claros de sucesso, aguardando, ajuda/revisão e erro, sempre com o texto na cor forte correspondente (`forest`, `gold-ink`, `dusk-ink`, `error`). `scrim` é o véu atrás de modais.

## Próximos passos

- Banners do Meu dia e mapa em quatro versões por período (manhã, tarde, fim do dia, noite), como imagens.
