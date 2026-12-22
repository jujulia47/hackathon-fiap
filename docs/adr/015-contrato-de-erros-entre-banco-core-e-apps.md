# ADR-015 · Contrato de erros entre banco, core e apps

**Status:** aceita em 20/12/2026; complementada em 21/12/2026.
**Contexto:** a mesma regra é validada no `core` (tela) e no banco (segurança). O app precisa saber se um erro é de regra (mostrar uma frase) ou de infraestrutura (tela de erro).
**Decisão:**
- Erro de regra no banco sai com o SQLSTATE fixo **`RL001`** e a `message` igual ao código do core: `not_found`, `invalid_transition`, `not_allowed_for_actor`, `postpone_limit_reached`, `correction_window_closed`, `too_early_for_auto_approval`, `invalid_input`, `already_approved`, `version_conflict`, `invalid_code`, `too_many_attempts`. Qualquer outro código é erro de infraestrutura.
- Quando a tela precisa de dados, eles vão no `detail` em JSON (no supabase-js, `error.details`, uma string). Ex.: `already_approved` traz quem aprovou e quando ("Já aprovada por Ana às 19h02"); `version_conflict` traz a versão atual da tarefa e quem mudou; `too_many_attempts` traz `retry_after`.
- Um teste compara `rule_error_codes()` do banco com `RULE_ERROR_CODES` do core.
- **Exceção ao `raise`:** quando a função precisa gravar algo mesmo falhando (a tentativa errada de convite, que conta para o limite), ela não levanta o erro, porque o `raise` desfaria a gravação. Ela define `response.status = 400` e devolve o mesmo corpo `{code, message, details, hint}`. O PostgREST responde 400 e o supabase-js entrega um erro igual ao de um `raise`.
- Duas ações podem travar tarefa e ocorrência em ordens opostas (salvar tarefa × concluir com a automação da conferência). Quando o banco devolve deadlock (`40P01`), o `infrastructure` tenta de novo uma vez.
- No `core`, os repositórios devolvem `Result<T, RuleError | InfrastructureError>` e nunca lançam erro. A web transforma o código numa frase em português (`errorMessage`), usando o `detail` quando houver.
**Consequências:** o `infrastructure` traduz erros num lugar só; as telas mostram frases em português a partir do código, sem depender do texto do banco.
