# ADR-012 · Segurança do login e dos dados pessoais

**Contexto:** a Fase 4 tratou senha, sessão e criptografia; aqui há dados de menores.
**Decisão:** política de senha da Fase 4 (OWASP ASVS), limite de tentativas no login do responsável, no código de conexão, no convite e no PIN; cabeçalhos de segurança na web (CSP, HSTS, X-Frame-Options, Referrer-Policy); segredos só em variáveis de ambiente; códigos, PIN e tokens só em hash; dados pessoais mínimos (inventário), nunca em logs nem em URLs; reflexão privada fora da leitura dos pais pela RLS.
**Consequências:** testes de integração para tentativas e RLS; documentado em `docs/privacidade.md` e `docs/qualidade.md`.
**Complemento (18/12/2026, na implementação):**
- **Senha:** mínimo de 8 caracteres, sem regra de composição, recusa senhas comuns (lista em inglês e português) e senhas com o nome ou o e-mail. **Máximo de 72 bytes**, e não de 64 ou 128 caracteres como o ASVS sugere: o Supabase Auth usa bcrypt, que ignora o que passa de 72 bytes. A regra conta bytes (UTF-8), não caracteres, porque um acento ocupa 2 bytes.
- **Limitação conhecida:** o cadastro avisa quando o e-mail já existe (`email_taken`). Isso revela que a conta existe; fica registrado em `docs/privacidade.md`, porque esconder exigiria confirmação de e-mail, que está desligada no escopo do hackathon.
- **Logs de erro do servidor:** `onRequestError` grava `[server-error]` com digest, rota e código, e mascara e-mails e tokens na mensagem. A tela de erro mostra só o código (digest).
**Complemento (26/12/2026):** o token de acesso do Supabase usado pela CI de deploy (`deploy-database`) é limitado só ao projeto do hackathon e fica apenas nos segredos do GitHub, nunca no repositório nem em arquivos locais. O token vale até depois da entrega.
