# Ilustrações próprias (ADR-008)

Desenhos próprios, sem arte de terceiros. SVG é a fonte; PNG é a exportação.

- `banners-meu-dia/`: céu do Meu dia por modo (crianca, adolescente) e período (manha, tarde, fim, noite), 350×168 (PNG @3x 1050×504). As cópias do app ficam em `apps/mobile/assets/images/banners` (@3x = o PNG, @2x = o SVG desenhado a 2x); refaça-as quando estes arquivos mudarem.
- `mapa/`: mapa por modo e período.
- `selos/`: um selo por tipo de conquista.
- `icones/`: ícones de traço do Design System.

Os apps copiam daqui só o que usam (otimizado), em vez de importar desta pasta.
