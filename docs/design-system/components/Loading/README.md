# Loading

Dois jeitos de mostrar carregamento:

- **Esqueleto:** blocos `surface-sunken` no formato do conteúdo, com um brilho lento. Para listas e cartões que já têm forma conhecida. A região leva `aria-busy="true"` e um texto escondido "Carregando tarefas".
- **Indicador:** círculo girando, dentro de botões ("Salvando…") e em telas inteiras curtas.

Com movimento reduzido, o brilho e o giro param; o texto continua.
