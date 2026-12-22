# Button

Botão de ação com texto e, se ajudar, um ícone à esquerda. Uma ação principal (`primary`) por tela.

| Variante | Quando |
|---|---|
| `primary` (terracota) | A ação principal da tela: Começar, Concluir, Salvar tarefa |
| `forest` | Confirmar algo positivo do outro: Aprovar |
| `secondary` | Ações de apoio: Pedir revisão, Cancelar, Adiar |
| `ghost` | Ação leve dentro de texto ou lista: Ver a semana, Desfazer |
| `help` (entardecer) | Pedir ajuda. Nunca vermelho: pedir ajuda não é falha |
| `danger` | Ações destrutivas do responsável: Excluir tarefa, Remover responsável |

Tamanhos: `sm` (40px, só na web, em listas densas), padrão (48px), `lg` (56px, ação principal no celular). `block` ocupa a largura toda.

Estados: normal, hover, foco (anel `focus` de 2px), pressionado (desce 1px), desabilitado (`aria-disabled`, fundo `surface-sunken`) e carregando (`aria-busy="true"` + indicador, texto muda para o gerúndio: "Salvando…"). O botão carregando continua com o mesmo tamanho.

Texto sempre com verbo e em caixa normal. Botão só de ícone: use `IconButton`.
