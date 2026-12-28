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
