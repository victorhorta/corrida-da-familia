# Corrida da família

Jogo de corrida 3D que roda no navegador do celular, feito para crianças pequenas: duas setas grandes, aceleração automática e câmera sempre atrás do carro.

- 3 pistas: Ilha do Sol, Serra Dourada e Cidade Neon
- 8 carros: Falcão, Joaninha, Pimenta, Trilha, Touro, Raio, Trovão e Gigante (5 cores cada)
- Largada sempre em último, 3 voltas por padrão, mapa, velocímetro e classificação final
- Música original por pista, gritos em inglês gravados por pessoas ("Oh my god!", "Faaah!", "Woohoo!", "Let's go!") e outdoors da Casa Lúdica Moema
- Opções: aceleração automática, ajuda na direção, dificuldade, voltas, adversários, câmera, mapa, som, música, gritos, qualidade e nome do piloto

## Rodar

Não há etapa de build. Sirva a pasta e abra no navegador: `npx serve .`

Para publicar no GitHub Pages: Settings > Pages > Deploy from a branch > `main` / root.

## Código

| Arquivo | O que faz |
| --- | --- |
| `js/cars.js` | carrocerias e rodas geradas por curvas |
| `js/tracks.js` | traçado das pistas |
| `js/world.js` | céu, luz, relevo, asfalto, árvores, prédios |
| `js/textures.js` | texturas geradas |
| `js/race.js` | física, adversários, posições |
| `js/main.js` | menus, controles, câmera, HUD |
| `js/audio.js` | sons sintetizados |

Testes: `npm test` simula corridas completas. `test/play.cjs` e `test/ui.cjs` usam Playwright com a pasta servida em `127.0.0.1:8123`.

`lib/` traz o Three.js 0.186.1 (MIT); `tex/grass.jpg` e `tex/water.jpg` vêm dos exemplos do Three.js. As demais fotos em `tex/` são do Poly Haven (CC0), inclusive a folhagem das árvores (`folhas`, `pinho` e `moita`), renderizada a partir dos modelos island_tree_02, fir_sapling e fern_02.

As músicas (`som/praia.mp3`, `serra.mp3`, `cidade.mp3`) são originais, geradas por `tools/musica.py`. Os gritos são gravações humanas de jogos livres e de dois memes; origem e licenças em `som/CREDITOS.md`. Logo e fotos dos outdoors (`tex/outdoor*.webp`) pertencem à Casa Lúdica e aos respectivos fabricantes.
