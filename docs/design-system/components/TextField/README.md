# TextField

Campo de texto com rótulo visível acima (nunca só placeholder), dica opcional e mensagem de erro abaixo.

- **Rótulo** em `label` (15px, negrito). Campo opcional leva "(opcional)" em `ink-muted`; obrigatório não leva asterisco.
- **Dica** em `caption`, ligada ao campo por `aria-describedby`.
- **Erro:** borda de 2px em `error`, ícone de alerta e texto que diz como resolver ("Use pelo menos 8 caracteres"), também em `aria-describedby`, com `aria-invalid="true"`. A cor nunca é o único sinal.
- **Sucesso** (só quando ajuda, como o código da família válido): ícone de check e texto em `forest`.
- **Desabilitado:** fundo `surface-sunken`.

Variações: texto, e-mail, senha (com botão Mostrar), área de texto (notas de revisão) e seleção.
