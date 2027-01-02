# Corrida da família

Jogo de corrida 3D que roda no navegador do celular, feito para crianças pequenas: duas setas grandes, aceleração automática e câmera sempre atrás do carro.

- 5 pistas: Ilha do Sol, Serra Dourada, Cidade Neon, Poços de Caldas (ruas de verdade) e Rio de Janeiro (versão reduzida: Cantagalo, Copacabana, Túnel Novo, Rio Sul e Praça General Tibúrcio, ida e volta)
- Arvorão (monster truck em forma de árvore), Rexão (carro T-Rex que abre a boca ao acelerar), Rugido (muscle car de motor exposto) e Fagulha (GT roxo, rosa e azul)
- No pódio e na final, um toque na tela troca a comemoração
- 8 carros e 1 moto: Falcão, Joaninha, Pimenta, Trilha, Touro, Raio, Trovão, Gigante e a moto Faísca, com piloto que pendura nas curvas (5 cores cada, mais a doida)
- Prêmio: o caça supersônico Gavião, de asas que se fecham, liberado para quem vence um campeonato em 1º lugar. Chega a 700 km/h no velocímetro
- Reflexos do cenário na pintura (`js/reflexo.js`) e, na qualidade alta, brilho das luzes (`js/brilho.js`)
- Largada sempre em último, 3 voltas por padrão (uma no Rio, que é longo), mapa, velocímetro e classificação final
- Música original por pista, gritos em inglês gravados por pessoas ("Oh my god!", "Faaah!", "Woohoo!", "Let's go!") e outdoors da Casa Lúdica Moema
- Navegação livre (em Opções): andar ou voar pela pista e olhar para qualquer lado; no teclado, WASD, setas, Q e E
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
| `js/pocos.js` | mapa de Poços de Caldas, gerado por `tools/pocos.py` |
| `js/rio.js` | traçado do Rio de Janeiro, em versão reduzida |
| `js/rio-mundo.js` | cenário do Rio: Copacabana, túnel, Rio Sul, Urca, Cristo |
| `js/pocos-mundo.js` | cenário de Poços: prédios, Basílica, ruas, serras |
| `js/textures.js` | texturas geradas |
| `js/race.js` | física, adversários, posições |
| `js/main.js` | menus, controles, câmera, HUD |
| `js/audio.js` | sons sintetizados |

Testes: `npm test` simula corridas completas. `test/play.cjs` e `test/ui.cjs` usam Playwright com a pasta servida em `127.0.0.1:8123`.

`lib/` traz o Three.js 0.186.1 (MIT); `tex/grass.jpg` e `tex/water.jpg` vêm dos exemplos do Three.js. As demais fotos em `tex/` são do Poly Haven (CC0), inclusive a folhagem das árvores (`folhas`, `pinho` e `moita`), renderizada a partir dos modelos island_tree_02, fir_sapling e fern_02.

As músicas (`som/praia.mp3`, `serra.mp3`, `rio.mp3`, `neon.mp3`, `pocos.mp3`) são originais, geradas por `tools/musica.py`, `tools/musica2.py` e `tools/musica4.py`. Os gritos são gravações humanas de jogos livres e de dois memes; origem e licenças em `som/CREDITOS.md`. Logo e fotos dos outdoors (`tex/outdoor*.webp`) pertencem à Casa Lúdica e aos respectivos fabricantes.

## Poços de Caldas

A volta tem 1,95 km e segue as ruas e mãos reais: Rio Grande do Sul (largada na altura do nº 1649), Marechal Deodoro, Assis Figueiredo e Expedicionários, passando pelos fundos e pela frente da Basílica Nossa Senhora da Saúde.

- Ruas, praças, contornos de prédios e monotrilho: © colaboradores do OpenStreetMap, licença [ODbL](https://www.openstreetmap.org/copyright). `js/pocos.js` é uma base derivada, sob a mesma licença.
- Relevo e serras: NASA SRTM, via OpenTopoData.
- Números das casas, prédios e nomes das lojas: IBGE, Censo 2022 (CNEFE). O CSV não fica no repositório. Nomes de pessoas não viram letreiro.
- Rio Grande do Sul, 1649 e vizinhos: modelados à mão a partir de fotos da rua (julho de 2026). As fotos não são usadas como textura.
- Academia Biohealth e Drogaria Americana, na esquina com a Rio Grande do Norte: posição pelo Censo e fotos da rua, fachadas e logotipos redesenhados à mão.
- McDonald's, Magazine Luiza, Drogasil e Itaú, na esquina da Assis com a Prefeito Chagas: contornos do OpenStreetMap, fachadas e logotipos redesenhados a partir de fotos da rua.
- Assis Figueiredo até a Basílica (também redesenhada à mão a partir de fotos da rua): semáforos com contador, prédio da Emy, micropracinha da Barros Cobra com relógio-termômetro, We Are Woman, Casa das Meias, Maxshop, Ótica Vis, HMZ, Bio Fisic, Supermercados BH e a pracinha da igreja.
- Esquina da Assis com a Espírito Santo: Help Hour, 7seven Suplementos, Big Pão, O Precinho e Pernambucanas, com contornos do OpenStreetMap quando existem e fachadas redesenhadas a partir de fotos da rua.
- Semáforos: só nos cruzamentos onde o OpenStreetMap registra um, mais o da Rio Grande do Norte, visto nas fotos.
- Logotipos do Itaú e do Banco do Brasil: Wikimedia Commons. Arcos do McDonald's: Simple Icons. As outras marcas são letreiros nas cores de cada uma. As marcas pertencem aos seus donos.
- Aparência da Basílica e das ruas: modelada olhando fotos livres do Wikimedia Commons (Marciojpamaral, NayaraRN e acervo Panoramio). Nenhuma foto foi copiada para o jogo.
- É estimativa: as fachadas fora do quarteirão do nº 1649, a altura de boa parte dos prédios e a largura dos lotes. Onde não há contorno nem endereço, os lotes foram preenchidos com construções inventadas.

## Campeonato

Botão **Campeonato** na tela inicial: cinco corridas (uma por pista) com os mesmos adversários. Escolha 1, 2 ou 3 voltas, o número de adversários e a dificuldade.

- Pontos por corrida: 15, 12, 10, 8, 7, 6, 5, 4. No empate vale quem tem mais vitórias, depois a última corrida.
- Na corrida simples também há câmera aérea e pódio antes do resultado.
- Fogo no escapamento quando o carro acelera, e uma sexta cor "doida" em todos: ouro metálico em chamas, adesivos e neon (`js/fogo.js`).
- O vencedor comemora com capoeira (ginga, meia-lua e aú), tatsumaki e boquinha da garrafa.
- Depois de cada chegada: câmera aérea, resultado, pódio em 3D montado dentro da própria pista (areia de Copacabana, Basílica de Poços, looping da Neon...) e classificação parcial. No fim, a tela do carro com o piloto.
- O andamento fica salvo no aparelho: dá para sair e continuar depois.
- Código: `js/copa.js` (regras), `js/piloto.js` (piloto e troféus), `js/podio.js` (cenas). Sons: `tools/musica3.py`.
- Testes: `node test/copa.mjs`, `node test/copa.cjs menu ganha`, `node test/copa.cjs 5 perde`, `node test/podios.cjs 4 "rio|12"`, `node test/cena.cjs`.
