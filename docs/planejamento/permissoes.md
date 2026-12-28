# Fase 5 — Matriz de permissões

Quem pode fazer o quê. Vale no banco (RLS e funções), não só na tela: a aula cobra que a criança não execute ações de responsável e que uma família não veja a outra. Base: `fase5/modelo-de-dados.md`.

## Papéis

| Papel | Quem é | Como entra |
|---|---|---|
| Responsável | Adulto da família (todos com as mesmas permissões) | E-mail e senha (Supabase Auth) |
| Criança | Filho no modo criança (6–11) | Celular conectado com código de uso único dos pais, sem senha |
| Adolescente | Filho no modo adolescente (12–18) | Celular conectado com código de uso único dos pais, sem senha; PIN opcional só para as reflexões |
| Sistema | Rotinas do banco (pg_cron) | Funções internas, sem sessão de usuário |
| Visitante | Sem login | Só cadastro, login, recuperar senha e aceitar convite |

## Matriz de ações

Legenda: ✓ pode · — não pode · "só o seu" = apenas dados do próprio perfil.

| Ação | Responsável | Criança | Adolescente | Sistema |
|---|---|---|---|---|
| **Família e acesso** | | | | |
| Ver e editar dados da família | ✓ | — | — | — |
| Convidar e remover responsável | ✓ | — | — | — |
| Cadastrar, editar e remover filho | ✓ | — | — | — |
| Gerar código de conexão do celular e desconectar aparelho | ✓ | — | — | — |
| Criar e trocar o PIN das reflexões | — | — | só o seu | — |
| Ver o histórico de ações | ✓ | — | — | — |
| Desfazer alteração de outro responsável | ✓ | — | — | — |
| **Tarefas** | | | | |
| Criar, editar, pausar e cancelar tarefas | ✓ | — | — | — |
| Ver as próprias tarefas e o Meu dia | ✓ (de todos) | só o seu | só o seu | — |
| Propor tarefa ou novo combinado | — | — | ✓ | — |
| Aceitar, ajustar ou recusar proposta | ✓ | — | — | — |
| Criar e desativar habilidades | ✓ | — | — | — |
| **Execução** | | | | |
| Iniciar, pausar, retomar e concluir | — | só o seu | só o seu | — |
| Adiar (dentro do limite) | ✓ (não conta no limite do filho) | só o seu | só o seu | — |
| "Hoje não vou fazer" | — | — | só o seu | — |
| Escolher no "Eu escolho" | — | só o seu | só o seu | — |
| Pedir ajuda | — | só o seu | só o seu | — |
| Marcar ajuda como atendida | ✓ | — | — | — |
| Ajustar e reenviar após revisão | — | só o seu | só o seu | — |
| **Confirmação e cristais** | | | | |
| Aprovar (individual e em lote) e pedir revisão | ✓ | — | — | — |
| Corrigir aprovação (até 24h) | ✓ | — | — | — |
| Aprovar automaticamente após 24h | — | — | — | ✓ |
| Creditar cristais, pegadas, nível e carimbos | — | — | — | ✓ (dentro da aprovação) |
| Ver extrato e saldo | ✓ (de todos) | só o seu | só o seu | — |
| **Loja e agenda** | | | | |
| Cadastrar experiências e limites | ✓ | — | — | — |
| Fazer uma troca | — | só o seu | só o seu | — |
| Combinar o dia da troca | ✓ | — | — | — |
| Criar e editar eventos do calendário | ✓ | — | — | — |
| Ver eventos | ✓ | só os seus | só os seus | — |
| **Diário, lembretes e preferências** | | | | |
| Carinha do dia | ver | só o seu | só o seu | — |
| Reflexão escrita | — | — | só o seu (privada) | — |
| Lembretes próprios | — | — | só o seu | — |
| Preferências de conforto (leitura, tema, som, voz, movimento) | ✓ (de todos) | só o seu | só o seu | — |
| Modo simples e baixo estímulo | ✓ | — | — | — |
| **Rotinas do sistema** | | | | |
| Gerar ocorrências e fechar o dia | — | — | — | ✓ |
| Enviar lembretes e alertas | — | — | — | ✓ |
| Usar o próprio celular como um filho ("Usar como") e sair desse modo | ✓ (sair pede a senha dele ou biometria) | — | — | — |
| Ligar "Liberar a conferência automaticamente" e escolher como chegam os alertas | ✓ | — | — | — |
| Remover o último responsável da família | — | — | — | — |

## Como vira regra no banco

- **Isolamento:** toda política RLS começa por "a linha é da família do perfil logado". Uma família nunca vê a outra.
- **Leitura do filho:** só linhas com `child_id` igual ao próprio perfil. A reflexão privada fica numa coluna fora da view que os responsáveis consultam.
- **Escrita do filho:** nenhuma tabela aceita `insert` ou `update` direto de um filho. Tudo passa por funções (RPC) que conferem o papel, o dono e se a transição de estado é válida. Ex.: `iniciar_tarefa`, `concluir_tarefa`, `pedir_ajuda`, `adiar`, `hoje_nao_vou`, `trocar_experiencia`.
- **Escrita do responsável:** CRUD normal com RLS nas tabelas de cadastro (tarefas, experiências, eventos). Mudanças de estado (aprovar, pedir revisão, corrigir, marcar ajuda) também por funções, para registrar o histórico e evitar duplicidade.
- **Sistema:** funções com permissão elevada, chamadas só pelo pg_cron, nunca expostas ao app.
- **Credenciais:** a chave de serviço do Supabase nunca vai para o app nem para o repositório.

## Como testar (testes de integração)

| Caso | Resultado esperado |
|---|---|
| Criança chama `aprovar` | Recusado (papel) |
| Criança lê tarefa do irmão | Nenhuma linha |
| Responsável de outra família lê qualquer tabela | Nenhuma linha |
| Responsável lê a reflexão do adolescente | Coluna indisponível |
| Criança faz `update` direto em `occurrences` | Recusado (só por função) |
| Adolescente usa "hoje não vou fazer" | Aceito; criança no mesmo caso: recusado |
| Sair do "Usar como" sem a senha do responsável | Recusado |
| Responsável chama `act_as_child` para filho de outra família | `not_found` (ADR-019) |
| Responsável chama `act_as_child` com uma ação de responsável (aprovar, pedir revisão) | `invalid_input` |
| Criança ou usuário anônimo chama `act_as_child` | `not_allowed_for_actor` |
| Responsável lê reflexão depois de conectar um aparelho novo e criar PIN novo | Reflexões antigas indisponíveis |
| Remover o último responsável | Recusado |
