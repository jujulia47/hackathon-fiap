# Fase 5 — Inventário de dados

O que o app guarda, de quem, para quê e quem vê. A regra é **minimização**: só entra o que alguma funcionalidade usa. Base para o modelo de dados, as regras de acesso (RLS) e o documento de privacidade (LGPD e ECA Digital, Lei 15.211/2025).

## O que não guardamos (por decisão)

- **Foto da criança.** O avatar é a inicial do nome sobre uma cor escolhida.
- **Sobrenome, CPF, telefone e e-mail da criança.** A criança não tem login próprio: entra pelo celular conectado com um código gerado pelos pais.
- **Data de nascimento completa.** Basta mês e ano, que dão a idade para sugerir o modo (criança ou adolescente) e avisar quando muda.
- **Diagnósticos.** Guardamos a preferência ("fonte para dislexia ligada"), nunca o motivo.
- **Localização, contatos, câmera, microfone, biometria.** A câmera só lê o QR code na conexão e não grava nada.
- **Rastreadores de terceiros, publicidade e perfilamento.** Nenhum SDK de analytics ou anúncio.
- **Nome da escola.** Eventos da escola têm só título, data e quem participa.

## Inventário

| Dado | De quem | Para quê | Obrigatório | Quem vê | Sensibilidade |
|---|---|---|---|---|---|
| Nome, e-mail e senha (hash, pelo Supabase Auth) | Responsável | Entrar na web e no celular | Sim | O próprio; nome visível aos outros responsáveis da família | Pessoal |
| Nome da família | Família | Agrupar os perfis | Sim | Responsáveis | Pessoal |
| Nome (ou apelido) da criança | Criança | Saudação, listas, painel | Sim | Família | Pessoal de menor |
| Mês e ano de nascimento | Criança | Sugerir o modo e avisar aos 12 anos | Sim | Responsáveis | Pessoal de menor |
| Modo (criança ou adolescente) e cor do avatar | Criança | Experiência e identidade visual | Sim | Família | Baixa |
| Código de conexão do celular (só o hash, uso único, 10 minutos) | Filho | Conectar o celular ao filho | Sim | Ninguém (só verificação) | Credencial |
| PIN das reflexões do adolescente (só o hash, opcional) e tentativas erradas | Adolescente | Proteger as reflexões privadas; bloqueio temporário | Não | Ninguém, nem os pais | Credencial |
| Aparelho conectado (nome do aparelho, token em hash, último uso) | Filho | Manter a sessão no celular; desconectar à distância ou após 30 dias sem uso | Sim | Responsáveis | Técnica |
| Convite (nome do convidado, código em hash, validade de 48h) | Convidado | Entrar na família | Sim | Responsáveis | Pessoal |
| Preferências de acessibilidade | Criança e responsável | Aplicar fonte, tema, voz, movimento etc. | Sim (com padrão) | O próprio e os responsáveis | Indireta: pode sugerir uma necessidade, por isso nunca guardamos o motivo |
| Tarefas, etapas, recorrência, habilidades | Família | Rotina | Sim | Família | Baixa |
| Ocorrências (status, horários, adiamentos, marca de apoio, aprovação) | Criança | Execução, confirmação, nível | Sim | Família | Comportamental de menor |
| Pedidos de ajuda (etapa, horário, quem atendeu) | Criança | Avisar e registrar o apoio | Sim | Família | Comportamental de menor |
| Pegadas e nível por habilidade | Criança | Progresso por autonomia | Sim | Família | Comportamental de menor |
| Carimbos (conquistas) | Criança | Diário | Sim | Família | Baixa |
| Extrato de cristais (lançamentos) e trocas | Criança | Loja e saldo | Sim | Família | Baixa |
| Experiências da loja | Família | Trocas | Não | Família | Baixa |
| Eventos do calendário | Família | Agenda e linha do tempo | Não | Família (participantes) | Pessoal |
| Carinha do dia | Criança | Diário | Não | A criança e os responsáveis | Emocional de menor |
| Reflexão escrita do adolescente | Adolescente | Diário | Não | **Só o adolescente**. Os pais veem só o resumo (tarefas, carimbos) | Emocional de menor, privada |
| Propostas e novos combinados | Adolescente | Negociar tarefas | Não | Adolescente e responsáveis | Baixa |
| Lembretes próprios | Adolescente | Avisos dele | Não | Só o adolescente | Baixa |
| Alertas e leitura dos alertas | Responsável | Central de alertas | Sim | Responsáveis | Baixa |
| Histórico de ações (quem, quando, o quê, antes e depois) | Família | Rastreabilidade, desfazer, correção | Sim | Responsáveis | Técnica |

## Regras que saem do inventário

- **Isolamento por família:** todo dado pertence a uma família, e as regras de acesso no banco (RLS) só deixam ler e escrever dentro dela.
- **Criança não vê dado de responsável** além do nome e do recado de revisão. Não acessa a área dos pais (sair do modo criança pede senha de adulto).
- **Reflexão do adolescente** fica fora da leitura dos responsáveis no próprio banco (regra de acesso), não só na tela.
- **Senhas, PIN do adolescente, códigos de conexão e de convite e tokens de aparelho** são guardados só em hash.
- **Apagar a família** apaga todos os dados dos filhos. Apagar um filho apaga os dados dele; o histórico da família fica anonimizado ("um filho removido").
- **Convites** expiram em 48h; códigos vencidos são descartados.
- **Dados de teste e da demonstração** são fictícios (família Souza: Ana, Bruno, Marina e Pedro).
- **Credenciais** ficam fora do repositório (.env não versionado, também não vai dentro de .zip).

## Relação com o ECA Digital e a LGPD (para o documento de privacidade)

Não é um parecer jurídico: mostra como o produto foi pensado.

- **Supervisão parental adequada à idade:** os pais configuram tarefas, confirmações e preferências de apoio, e o modo muda com a idade. O adolescente tem mais autonomia (propostas, lembretes, reflexão privada).
- **Privacidade por padrão:** nada público, nada compartilhado fora da família, sem publicidade nem perfilamento.
- **Melhor interesse da criança:** sem punição, sem cobrança, sem sequências que zeram, sem dados além do necessário.
