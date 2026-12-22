# AlertBanner

Faixa de aviso dentro da página, com ícone, texto e até uma ação.

| Tipo | Quando | Cor |
|---|---|---|
| `help` | Pedido de ajuda de um filho | `dusk-surface` |
| `pending` | Pendências: tarefas aguardando, troca a combinar | `gold-surface` |
| `success` | Algo deu certo e fica na tela | `forest-surface` |
| `error` | Falha de sistema (sem conexão, não salvou) | `error-surface` |
| neutro | Informação | `surface-card` |

Avisos que chegam sozinhos usam `role="status"`; erro usa `role="alert"`. O texto diz o que aconteceu e o que fazer.
