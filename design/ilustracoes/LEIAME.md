# Ilustrações próprias (ADR-008)

Desenhos próprios, sem arte de terceiros. SVG é a fonte; PNG é a exportação.

- `banners-meu-dia/`: céu do Meu dia por modo (crianca, adolescente) e período (manha, tarde, fim, noite), 350×168 (PNG @3x 1050×504). As cópias do app ficam em `apps/mobile/assets/images/banners` (@3x = o PNG, @2x = o SVG desenhado a 2x); refaça-as quando estes arquivos mudarem.
- `mapa/`: mapa por modo e período, 390×520 (PNG @3x 1170×1560). O app usa WebP @2x e @3x em `apps/mobile/assets/images/map`, gerados por `node apps/mobile/scripts/build-map-images.mjs`; refaça-os quando estes arquivos mudarem. Os mapas da criança vão como desenhados. No atlas (adolescente), o script troca só o céu da manhã, da tarde e do fim do dia pelas cores da camada colorida (as dos banners), misturadas ao pergaminho; as versões geradas ficam em `mapa/atlas-camada/` para conferência. As posições das regiões ficam no código (`apps/mobile/src/features/map/lib/map-layout.ts`), não na imagem.
- `selos/`: um selo por tipo de conquista.
- `icones/`: ícones de traço do Design System.

Os apps copiam daqui só o que usam (otimizado), em vez de importar desta pasta.
