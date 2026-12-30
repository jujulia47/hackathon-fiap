# ADR-019 · "Usar como [filho]" pela sessão do responsável, com uma função que age como a criança

**Status:** aceita em 31/12/2026 (B4-8). Detalha a última frase da ADR-006 ("Usar como [filho]" no celular dos pais).
**Contexto:** no celular do responsável, "Usar como Luísa" abre o modo da criança, e tudo o que ela faz tem de ficar registrado como dela: as transições, o limite de adiamento por modo, o crédito no extrato. Sem parear o celular (o celular dela continua sendo o dela) e sem a sessão do responsável virar a de uma criança. Todas as ações da criança são funções no banco (ADR-004) e todas descobrem quem age por `current_actor()`.

Opções consideradas:
1. **Parear o celular do responsável como o da criança** (usuário anônimo, ADR-018): exigiria sair da conta do responsável, revogaria o celular dela (um aparelho por filho) e deixaria uma sessão de criança num aparelho de adulto. Recusada.
2. **Um token emitido para a criança** (JWT assinado por uma Edge Function): seria uma segunda sessão ativa, com a chave de assinatura fora do banco, e precisaria ser revogada na saída. Recusada.
3. **Um cabeçalho "agindo como" lido por um `db_pre_request` do PostgREST:** vale para toda requisição, é configuração global do projeto e fácil de esquecer. Recusada.
4. **Uma função que age como a criança, na sessão do responsável.** Escolhida.

**Decisão:**
- A sessão do celular continua a do responsável. As leituras não mudam: a RLS já dá a ele os dados dos filhos da família.
- `act_as_child(child_id, action, args)` (security definer) roda uma ação da criança como ela:
  - exige um responsável (`require_guardian`: criança e usuário anônimo recebem `not_allowed_for_actor`);
  - exige uma criança da família dele: filho de outra família, perfil de responsável ou id que não existe recebem `not_found`;
  - só aceita a lista fechada das ações da criança: começar, pausar, retomar, concluir, ajustar, adiar, marcar passo, pedir ajuda, escolher a opção e escolher a ordem. Qualquer outra ação, inclusive as de responsável, é `invalid_input`.
- Dentro dessa transação, e só nela (`set_config(..., true)`), `current_actor()` devolve a criança. As regras são as dela: só as ocorrências dela, as transições dela e o limite de adiamento dela, que conta também o que foi adiado pelo celular do responsável.
- `current_actor()` confere de novo, a cada chamada, que quem chama é responsável (e não anônimo) da família da criança. A configuração sozinha nunca torna ninguém criança.
- `audit_log.acting_guardian_id` guarda quem estava com o celular. É preenchido pelo valor padrão da coluna (`acting_guardian_id()`), que lê o usuário da própria requisição, então ninguém informa nem falsifica esse valor. `actor_id` é a criança. O extrato (B4-7) mostra a criança como autora do crédito.
- No celular:
  - o modo fica guardado no aparelho (só o id do filho, no AsyncStorage), para sobreviver ao app fechado;
  - o repositório de ocorrências do `infrastructure` recebe o filho e troca a chamada direta por `act_as_child`;
  - nada de `touch_device` (não é o aparelho dela) e nada de lembretes locais (são do celular dela);
  - o botão voltar do Android não sai do modo.
- Sair do modo exige a biometria do celular (`expo-local-authentication`, sem cair no PIN do aparelho, que a criança pode saber) ou a senha da conta. Sem biometria cadastrada, só a senha. A senha é conferida num cliente à parte, sem armazenamento: entra com o e-mail da sessão, compara o usuário e encerra essa sessão na hora. A sessão do celular não muda. O limite de tentativas é o do Supabase Auth, o mesmo do login.

**Consequências:**
- Nenhuma sessão nova e nenhuma chave nova.
- O pareamento da criança fica intacto: ela e o responsável podem agir no mesmo filho ao mesmo tempo, e as travas das funções decidem quem chega primeiro.
- Uma ação nova da criança precisa entrar na lista de `act_as_child` e no tipo `ChildAction` do `infrastructure`. Os testes de integração recusam qualquer ação fora da lista.
- O valor padrão da coluna cobre todo registro do `audit_log`, inclusive os escritos por gatilhos e funções futuras.
- Quem tem o celular desbloqueado e a senha do responsável sai do modo, como era o pedido. A biometria do Android aceita qualquer digital cadastrada no aparelho: o responsável não deve cadastrar a digital do filho no próprio celular.

## Adendo de 30/12/2026 (B5-0): a área dos pais no celular pareado da criança

**Contexto:** o app guardava uma sessão só. No celular pareado, "Sou responsável" trocava a sessão anônima da criança pela do responsável e desfazia o pareamento: o aparelho deixava de ser dela e, para voltar, era preciso um código novo. Mas os pais precisam abrir alertas e confirmações no celular da criança sem perder o pareamento.

**Decisão:**
- O celular pareado continua pareado. A sessão da criança (anônima, ADR-018) não muda, nem o armazenamento dela nem os lembretes locais.
- "Área dos pais" fica no fim do Meu dia, como botão discreto, só no celular da própria criança. No modo "Usar como", que já tem a sua saída, o botão não aparece. Pede o e-mail e a senha de um responsável. **Sempre a senha, nunca a biometria:** a digital cadastrada no celular da criança pode ser da própria criança.
- O login cria um **segundo cliente do Supabase só na memória**, ao lado do cliente da criança:
  - `createSupabaseMemoryClient`, com `persistSession: false` e uma `storageKey` própria;
  - nada vai para o AsyncStorage nem para o SecureStore;
  - cada login cria um cliente novo, com os seus repositórios.
- Só entra responsável da família da criança pareada (`parentsAreaAccess` no core). Qualquer outra conta sai na hora (`signOut` local), com uma frase clara: "Esta conta não é de um responsável de Luísa. O celular continua de Luísa."
- A área usa as abas do responsável no celular (Alertas, Confirmações e Filhos) num **store do RTK Query próprio**, montado sobre os repositórios do cliente temporário. Nada do que ela lê vai para o store da criança. Em Filhos não há "Usar como": o celular já é da criança.
- "Voltar para [nome]" não pede nada. Faz `signOut` (escopo local) do cliente temporário, fecha os canais dele, esvazia o cache do store da área e volta ao Meu dia. O botão voltar do Android faz o mesmo.
- A sessão temporária termina sozinha:
  - ao ficar mais de 1 minuto em segundo plano, conferido na volta, porque os timers não rodam em segundo plano;
  - depois de 10 minutos sem toque na área;
  - ao fechar o app, porque só existia na memória;
  - ao sair das rotas da área por qualquer caminho (adendo B5-0b, abaixo).

  Os números ficam em `PARENTS_AREA_LIMITS` (core), e não no `rules_config`: valem só no celular, e o banco não distingue essa sessão da sessão da web.
- A área abre dentro do grupo da criança. A área dela (lembretes, `touch_device`, Realtime do dia) continua montada por baixo e não é desfeita.
- No celular sem nada, "Sou responsável" continua igual (B4-8): o celular vira do responsável, com o "Usar como".

**Consequências:**
- O pareamento nunca se perde por um responsável entrar no celular da criança.
- Duas sessões vivem ao mesmo tempo no aparelho, cada uma no seu cliente. O banco não precisa saber disso: a RLS e as funções veem um responsável comum.
- Quem tem a senha de um responsável da família entra, como na web. A senha nunca fica salva no aparelho.
- Uma tela nova da área do responsável no celular aparece nos dois lugares se for posta nas abas (`GuardianShell` com o prefixo `/parent`). Se ela usar algo da sessão do aparelho, precisa conferir em qual dos dois clientes está.

## Adendo de 30/12/2026 (B5-0b): a área fecha ao sair das rotas dela

**Limitação do B5-0 (resolvida):** a sessão dos pais só terminava pelo "Voltar para [nome]", pelo voltar do Android, pelos limites de tempo e ao fechar o app. Tocar num lembrete com a área aberta empilhava a tarefa por cima: a área continuava montada por baixo, com a sessão viva, e o voltar levava de volta a ela sem senha.

**Decisão:**
- A área termina **sempre que o endereço sai de `/parent-login` e `/parent/*`**, por qualquer caminho: lembrete (deep link), link externo ou troca de rota programática.
  - O `ParentsAreaProvider` fica na área da criança, sempre montado, e observa o endereço (`usePathname`). Ao sair, chama o mesmo `close` do "Voltar para [nome]": `signOut` local do cliente temporário e canais fechados.
  - O store da área é esvaziado (`resetApiState`) quando ela sai da tela.
- O que sobra da área na pilha, se alguma coisa foi empilhada por cima, não reabre nada. Quando volta a ficar em foco (pelo voltar), desce até o Meu dia (`dismissTo('/home')`).
- O toque num lembrete **substitui a pilha** em vez de empilhar: desce até o Meu dia e abre a tarefa por cima dele. O voltar da tarefa leva sempre ao Meu dia, venha de onde vier.
- Um login que termina depois que a navegação saiu da tela de login (um lembrete tocado enquanto ele conferia) não abre a área: a sessão recém-criada termina na hora.

**Consequências:**
- Uma rota nova da área precisa ficar sob `/parent` para não fechar a sessão ao ser aberta (`isParentsAreaPath`).
- Tocar num lembrete descarta as outras telas abertas no celular da criança, não só a área dos pais. É a regra nova para todos.
