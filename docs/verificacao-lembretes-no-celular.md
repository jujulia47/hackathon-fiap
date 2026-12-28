# Verificação dos lembretes no celular (B4-6)

Passo a passo para conferir à mão os lembretes locais da criança (ADR-010). Os testes automáticos cobrem o que agendar (core) e as telas (jest com o expo-notifications simulado); aqui fica o que só o aparelho mostra: o aviso de verdade, o som, o canal e o toque.

## Antes de começar

- Uma família de teste com uma criança pareada no celular (o celular usa o Supabase de produção, veja o CLAUDE.md).
- No painel dos pais, duas ou três tarefas para hoje com horário daqui a poucos minutos (por exemplo, agora + 3 min e agora + 6 min). Os lembretes de horários que já passaram não são agendados.
- Expo Go: `npx expo start --tunnel` em apps/mobile.
- APK: o perfil de preview do eas.json (`eas build --profile preview --platform android`), instalado no celular.

## Expo Go (Android)

O Expo Go roda notificações **locais**, que são as que o app usa. Desde o SDK 53 ele não tem mais push no Android, e o app não depende disso. Limitações:

- O canal aparece com o nome que o app dá, mas dentro do Expo Go (as configurações de notificação são do Expo Go, não do app).
- O ícone pequeno da notificação é o do Expo Go, não o do app.
- "Abrir configurações" abre as configurações do Expo Go.
- O toque abre o Expo Go; com o projeto ainda carregado, vai para a tarefa. Com o Expo Go fechado de vez, o toque abre o Expo Go, que pode não reabrir o projeto sozinho.

O que conferir no Expo Go:

1. **Teste rápido**: Meu dia → Catálogo de componentes → "Testar lembrete em 10 s". Aceite a permissão se o sistema perguntar. Saia do app ou bloqueie a tela: o aviso "Agora: Lembrete de teste" chega em cerca de 10 s, com som.
2. **Permissão no momento certo**: desinstale e reinstale o Expo Go, ou limpe os dados dele, para a permissão voltar a "não perguntada". Abra o Meu dia com uma tarefa ainda por vir: a folha "Posso te avisar na hora das tarefas?" aparece. "Agora não" fecha e mostra a linha discreta no fim do Meu dia; "Ativar avisos" mostra o diálogo do sistema.
3. **Recusar**: recuse no diálogo do sistema (no Android 13+, duas vezes seguidas). O app segue normal, e a linha mostra "Abrir configurações".
4. **Lembrete no horário**: com a permissão, espere o horário da primeira tarefa com o app em segundo plano. Chega "Agora: <tarefa>" e "Oi, <primeiro nome>! …". Não aparece o sobrenome.
5. **Toque**: toque no aviso: abre a tarefa certa.
6. **Adiar**: adie a segunda tarefa para "Daqui a 15 min". O aviso chega no novo horário, não no antigo, e só um.
7. **Concluir ou cancelar**: conclua uma tarefa antes do horário, ou peça aos pais que cancelem: o aviso dela não chega.
8. **Pausada**: comece uma tarefa e pause. Cerca de 30 min depois chega "<tarefa> está pausada", "Quer retomar ou adiar?".
9. **Modo foco**: abra uma tarefa em andamento e entre no modo foco pouco antes do horário de outra. Com a tela do foco aberta, o aviso não aparece. Toque em "Parar": em cerca de 5 s ele aparece, se a tarefa ainda está a fazer.
10. **Sem internet**: com os lembretes agendados, ligue o modo avião e bloqueie a tela: o aviso chega no horário.
11. **Tempo real**: com o app aberto, peça aos pais que mudem o horário de uma tarefa de hoje. O aviso passa para o novo horário (confira esperando por ele).

## APK (build do EAS)

Tudo o que está acima, mais o que só o app instalado mostra:

1. **Canal próprio**: Configurações do Android → Apps → Hackathon FIAP → Notificações: aparece "Lembretes das tarefas", com a descrição. Desligar só esse canal faz os avisos sumirem sem quebrar o app.
2. **Ícone**: o ícone pequeno é o monocromático do app (assets/images/android-icon-monochrome.png). Se aparecer um quadrado branco, o PNG precisa de fundo transparente.
3. **Abrir configurações**: a linha do Meu dia abre as configurações do próprio app.
4. **App fechado de vez**: feche o app pela lista de recentes e espere um aviso. O toque abre o app direto na tarefa, depois da checagem de sessão.
5. **Economia de bateria**: com o celular parado e a tela desligada por muito tempo (doze), o aviso pode atrasar alguns minutos. O app não pede alarme exato. Anote o atraso, se houver.
6. **Reiniciar o celular**: os avisos agendados voltam depois do reinício (o expo-notifications reagenda). Abra o app uma vez para conferir.
7. **Desparear**: em desenvolvimento, "Esquecer o pareamento" (ou os pais desconectam o celular): nenhum aviso da criança chega depois disso.

## iOS (se houver aparelho)

O Expo Go no iPhone também roda notificações locais. O iOS não tem canais. Com o app aberto, o aviso aparece como banner. Com o modo foco do app ligado, não aparece.
