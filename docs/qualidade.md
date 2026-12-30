# Qualidade: performance medida (ADR-011)

Os números de performance do projeto, com o método de cada medição. Cada linha diz quando foi medida e em quê.

## Mapa do celular (B5-3)

### Como a imagem é carregada

- **Sob demanda.** Só a tela do mapa importa a tabela das ilustrações (`apps/mobile/src/features/map/lib/map-images.ts`). A imagem é decodificada quando a aba abre, e só a do modo e do período atuais.
- **No tamanho da tela.** Cada mapa existe em @2x (780×1040) e @3x (1170×1560): o celular baixa só a da sua densidade. Além disso, `Image.loadAsync` do expo-image decodifica com `maxWidth` = largura da tela × densidade, sem bitmap maior que a tela.
- **Formato.** WebP qualidade 82, gerado por `node apps/mobile/scripts/build-map-images.mjs` a partir dos SVG de `design/ilustracoes/mapa`.
- **Troca de período.** Quando o período muda rápido, a última escolha vence: um carregamento que responde atrasado é descartado (`use-map-image.ts`, com teste em `map-period-switch.test.tsx`). O mapa anterior fica na tela até o novo estar pronto, então a tela não pisca vazia.

### Tamanho das imagens (medido em 30/12/2026, `expo export --platform android`)

| | Antes (PNG @3x do design) | Agora (WebP) |
|---|---|---|
| Um mapa, como o celular baixa | 331 a 368 KB (só @3x) | @2x: 30 a 67 KB; @3x: 52 a 101 KB |
| Os 8 mapas no pacote | 2,8 MB (só @3x) | 1,1 MB (as duas densidades) |

- O bundle JavaScript do Android (Hermes) ficou em 4,7 MB nesse export.
- O bundle não carrega os bytes das imagens, só a referência a elas.

### Tempo de abrir a aba Mapa no celular (a medir)

**Como medir:**
1. Abra o app de desenvolvimento no celular (`npx expo start --tunnel`), com o cache frio: feche o app e abra de novo.
2. Toque na aba Mapa.
3. O app mede do toque até a imagem do mapa aparecer na tela (o evento `onDisplay` do expo-image).
4. Leia o resultado no console do Metro (`[perf] map-tab: N ms`) ou no catálogo de componentes, na seção do mapa ("Última abertura da aba Mapa: N ms").
5. Repita 5 vezes e anote a mediana. Na primeira abertura depois de abrir o app, o cache está frio; nas seguintes, quente.

| Data | Aparelho | Cache frio (1ª abertura) | Cache quente (mediana de 5) |
|---|---|---|---|
| a preencher | a preencher | a preencher | a preencher |

Em modo de desenvolvimento o Metro serve a imagem pela rede (pelo túnel), então o número é maior que no APK. O número que vale para o orçamento é o do perfil `preview` do EAS.
