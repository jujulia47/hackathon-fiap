# ADR-008 · Ilustrações como imagem, código por cima

**Contexto:** queremos um app lúdico sem arte de terceiros, com texto acessível.
**Decisão:** mapa, banners e selos são desenhos próprios em SVG exportados como imagem (4 períodos). Por cima, o código desenha texto, névoa, nomes das regiões, botões e as animações leves.
**Consequências:** sem risco de direito autoral; leitor de tela, zoom e tema funcionam no texto. Imagens a mais no pacote (otimizadas).

**Adendo B5-3 (mapa):** a ilustração do mapa vai como WebP @2x e @3x (o celular baixa só a da sua densidade), decodificada sob demanda no tamanho da tela (`Image.loadAsync` do expo-image com `maxWidth`). As 8 posições das regiões ficam num arquivo de layout com coordenadas relativas. A névoa é desenhada pelo código com react-native-svg (uma elipse com gradiente radial por região, nas cores `map-fog-day` e `map-fog-night`), sem Skia: é a forma mais leve que já estava no app. Só a revelação anima, uma vez por região em cada celular, e não anima com movimento reduzido.
