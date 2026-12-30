# Dragon's Legacy — A Lenda dos Seis Elementos

[![Testes](https://github.com/yanpablo-dev/dragons-legacy/actions/workflows/testes.yml/badge.svg)](https://github.com/yanpablo-dev/dragons-legacy/actions/workflows/testes.yml)
[![Jogar online](https://img.shields.io/badge/jogar-online-e6b450?logo=github&logoColor=white)](https://yanpablo-dev.github.io/dragons-legacy/)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2020-F7DF1E?logo=javascript&logoColor=black)
![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas-E34F26?logo=html5&logoColor=white)
![Web Audio](https://img.shields.io/badge/Web%20Audio-API-6a5acd)
![Python](https://img.shields.io/badge/Python-3.8%2B-3776AB?logo=python&logoColor=white)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

> 🎮 **Jogue no navegador:** **https://yanpablo-dev.github.io/dragons-legacy/** — modo solo, sem instalar nada.
> O co-op em rede local precisa do servidor (veja [Com amigos](#com-amigos-outros-pcs-da-mesma-rede)).

Action-RPG 2D de plataforma em pixel art, feito do zero com **HTML5 Canvas e JavaScript puro**, sem engine e
sem bibliotecas. Seis heróis jogáveis, seis elementos com combinações, oito regiões com chefes, um dragão final
com três fases, progressão completa (níveis, atributos, árvore de habilidades, itens de seis raridades) e
**co-op para até 4 jogadores em PCs diferentes da mesma rede**.

Toda a arte e todo o som são produzidos por código: os personagens são desenhados por um esqueleto 2D com poses
e convertidos em pixel art na hora, e as músicas e efeitos são sintetizados com a Web Audio API. O projeto inteiro
não tem nenhum arquivo de imagem ou áudio.

## História

Por mil anos, Eldoria foi protegida por seis cristais elementais — Raio, Fogo, Terra, Ar, Luz e Escuridão.
O dragão ancestral **MALDRAK, o Devorador de Mundos**, despertou e corrompeu os cristais. Os últimos heróis
lendários atravessam os reinos para purificá-los e enfrentar Maldrak em seu covil.

## Telas

![Poderes divinos em ação](docs/poderes.gif)

| | |
|---|---|
| ![Escolha do Panteão](docs/panteao.jpg) | ![Poderes de Poseidon](docs/poderes.jpg) |
| **Panteão:** 10 deuses gregos, cada um com visual próprio | **Poderes divinos:** 5 por deus, nas teclas 1 a 5 |
| ![Reino Congelado](docs/reino_congelado.jpg) | ![Cavernas de Fogo](docs/cavernas.jpg) |
| **Reino Congelado:** neve, aurora e torres de gelo | **Cavernas de Fogo:** cachoeiras de lava e rachaduras em brasa |

| | |
|---|---|
| ![Tela de título](docs/titulo.jpg) | ![Exploração na Floresta Sombria](docs/exploracao.jpg) |
| **Tela de título** | **Exploração:** magias, status (paralisia), números de dano, minimapa e missões |
| ![Batalha contra Maldrak](docs/maldrak.jpg) | ![Co-op com três jogadores](docs/coop.jpg) |
| **Maldrak, fase 3:** olhos vermelhos e os seis elementos corrompidos | **Co-op em rede local:** cada amigo controla seu herói de outro PC |
| ![Mapa do mundo](docs/mapa.jpg) | ![Inventário](docs/inventario.jpg) |
| **Mapa de Eldoria** com as 8 regiões | **Inventário** com comparação de itens e raridades |

![Árvore de habilidades](docs/habilidades.jpg)

## O que tem no jogo

**Heróis** — cada um com combo de 3 golpes, golpe forte, especial, ultimate e maestria própria

| Herói | Especial | Ultimate | Como libera |
|---|---|---|---|
| Cavaleiro | Espada Sagrada | Tempestade de Espadas | Início |
| Arqueira | Flechas Explosivas | Chuva de Mil Flechas | Início |
| Mago | Bola de Energia | Cataclismo Arcano | Início |
| Espadachim (salto duplo) | Corte Relâmpago | Dança das Lâminas | Floresta Sombria |
| Domador de Dragões (dragão companheiro) | Sopro Dracônico | Fúria do Dragão Ancestral | Cavernas de Fogo |
| Paladino | Escudo Divino | Julgamento Celestial | Castelo das Trevas |

**Combate**
- Combos, golpe forte, esquiva com invencibilidade, bloqueio e **bloqueio perfeito** (atordoa o inimigo), pulo variável e salto duplo.
- Críticos, *hitstop*, tremor de tela, partículas, iluminação dinâmica e números de dano.
- Efeitos de status: queimadura, veneno, paralisia, lentidão e enraizamento.

**Elementos** — Raio, Fogo, Terra, Ar, Luz e Escuridão, com fraquezas e resistências por inimigo e dez
**combinações** (Tornado de Fogo, Tempestade, Vulcão, Eclipse, Plasma, Tempestade de Areia, Terremoto Elétrico,
Julgamento, Aurora e Chama Negra).

**Inimigos** — mais de 25 tipos em quatro níveis (fracos, intermediários, fortes e lendários), com IA própria
(investida, corpo a corpo, brutos com tremor, voadores, atiradores e conjuradores que teleportam e invocam),
barra de vida, animação de morte e saque.

**Chefes** — Gorlak, Aranha Rainha, Rei dos Trolls, Ignarath (dragão de fogo), Glacivorn (dragão de gelo),
Vorthak (mago supremo), Ciclope Ancestral e **Maldrak**:
- Fase 1: fogo negro, garras, investidas e rajadas de energia.
- Fase 2: voa, derruba meteoros na arena, invoca monstros e ataca em área.
- Fase 3: olhos vermelhos, ataques dos seis elementos corrompidos e o golpe final "Devoração dos Mundos".

**Panteão (herança divina)** — depois do primeiro chefe o herói escolhe um dos 10 deuses (Zeus, Poseidon, Hades,
Ares, Atena, Apolo, Ártemis, Hefesto, Hermes e Deméter). Cada deus dá **5 poderes**: 3 desde o início, o 4º no
Grau Divino 2 e o supremo no Grau 3, além da Ascensão (forma divina temporária), bênçãos, arma sagrada, provações
e uma árvore divina. Na Nova Jornada+ os deuses de campanhas anteriores viram herança.

**Chefões em 3 fases** — todo chefe ganha golpes novos nas fases 2 e 3, emenda combos e depois fica **exausto**
(a janela de contra-ataque), resiste a atordoamentos seguidos e entra em **fúria** abaixo de 15% de vida. Cada troca
de fase deixa cair uma poção: difícil, mas justo. Há ainda 5 chefes lendários escondidos.

**Regiões** — Vila de Eldoria, Floresta Sombria, Montanhas dos Gigantes, Cavernas de Fogo, Reino Congelado,
Castelo das Trevas, Abismo Esquecido e Covil de Maldrak. Cada uma tem cenário com parallax, marcos de paisagem
próprios, clima (chuva, tempestade, neve, neblina), ciclo de dia e noite, lava, cogumelos que brilham, primeiro plano
em silhueta, feixes de luz e segredos para explorar, perigos próprios
(espinhos, lava, gelo, vazio), baús, baú secreto, tesouro escondido, santuários (salvar, loja, trocar de herói),
missões e portal para o chefe.

**Progressão** — XP e níveis, 3 pontos de atributo e 1 de habilidade por nível, árvore com três ramos
(Combate, Defesa, Magia), equipamentos de seis raridades (Comum, Incomum, Raro, Épico, Lendário e Mítico),
runas, amuletos, poções e elixires. Salvamento automático no navegador.

**Interface** — tela de título, introdução e final com cenas ilustradas, galeria de heróis, mapa do mundo, HUD
completo (vida, mana, XP, ultimate, habilidades com recarga, elementos, minimapa, missões, barra do chefe),
inventário, configurações e créditos. Funciona com **teclado, mouse e controle**, em qualquer resolução.

## Como rodar

### Sozinho
- **Online:** https://yanpablo-dev.github.io/dragons-legacy/
- **No PC:** baixe o projeto e dê dois cliques em `index.html` (Chrome, Edge ou Firefox).

### Com amigos (outros PCs da mesma rede)
Requisito: **Python 3.8+** no PC de quem hospeda (https://www.python.org/downloads/). Os amigos só precisam do navegador.

1. **No PC de quem hospeda:** dê dois cliques em `Jogar.bat` (ou rode `python servidor.py`).
   A janela mostra o endereço para os amigos, por exemplo `http://192.168.0.10:3300`.
   Se o Windows perguntar sobre o firewall, permita em **Redes privadas**.
2. No jogo, escolha **Multijogador → Hospedar partida** e depois **Continuar** ou **Novo Jogo**.
   Também dá para abrir o co-op no meio da partida: **Esc → Abrir co-op na rede**.
3. **Em cada PC amigo:** abra o endereço no navegador e escolha **Multijogador → Entrar na partida do amigo**.

Quem cai renasce em 8 segundos perto de um aliado; a partida só termina se todos caírem.
Saque, ouro e progresso ficam na campanha de quem hospeda.

> **Os amigos não conseguem conectar?** Confira se estão na mesma rede e se o Firewall do Windows permite o
> `python.exe` em redes privadas (Painel de Controle → Firewall do Windows Defender → Permitir um aplicativo).
> Uma regra antiga de *bloqueio* para o `python.exe` também impede a conexão.

## Controles

| Ação | Teclado / mouse | Controle |
|---|---|---|
| Mover | A / D ou ← / → | Analógico / D-pad |
| Pular (duplo após o cristal do Ar) | Espaço / W | A |
| Descer de plataforma | ↓ + Espaço | ▼ + A |
| Ataque (combo) | J ou clique esquerdo | X |
| Golpe forte | K ou clique direito | Y |
| Esquiva | Shift / L | B |
| Bloquear (no tempo certo = bloqueio perfeito) | S / ↓ | LT |
| Especial | U | LB |
| Ultimate (nível 3+, barra cheia) | I | RT |
| Magia elemental | O | RB |
| Combinação de elementos (nível 2+) | P | L3 |
| Trocar elemento | Q / E | Analógico direito / R3 |
| Poderes divinos 1 a 5 | 1 2 3 4 5 | LB+RB (com ↑, ↓, no ar ou bloqueando) |
| Ascensão (energia divina cheia) | segurar R | segurar LB+RB |
| Interagir | F | D-pad ▲ |
| Poção de vida / mana | H / G | D-pad ▼ |
| Herói e inventário | B ou Tab | Back |
| Missões | M | — |
| Pausa | Esc | Start |

## Testes

```bash
node tests/smoke.test.js        # 32 testes: o jogo inteiro roda sem navegador
python tests/test_servidor.py   # 5 testes do servidor do co-op: arquivos, /netinfo e WebSocket
```

O primeiro carrega todos os scripts com um canvas simulado e joga uma partida acelerada, com comandos aleatórios,
em cada região e contra cada chefe (incluindo as três fases de Maldrak). Também testa salvar e carregar, progressão,
equipamentos, quatro jogadores no co-op (queda e renascimento), o aviso quando o navegador não deixa salvar,
o arquivo da Nova Jornada+ com pouco espaço e o desenho de todas as telas e menus.
O segundo sobe o servidor e simula um anfitrião e um convidado trocando comandos, imagem (inclusive quadros de
300 KB) e eventos, e confere que mensagens acima de 8 MB derrubam só a conexão de quem enviou.
Os dois rodam no GitHub Actions em Ubuntu e Windows.

## Estrutura

```
index.html             página e ordem de carregamento dos scripts
servidor.py            servidor da rede local: arquivos do jogo + WebSocket do co-op (só biblioteca padrão)
Jogar.bat              liga o servidor e abre o jogo
js/core/               utilidades, entrada (teclado/mouse/controle) e áudio sintetizado
js/gfx/                pintura de pixels, esqueleto 2D dos personagens, monstros, dragões, cenário e partículas
js/data/               elementos, heróis, inimigos, chefes, regiões, itens e história
js/game/               progressão, salvamento, física, fases, combate, magias, herói, inimigos, chefes e mundo
js/ui/                 primitivas visuais, HUD, telas e menus
js/net/net.js          co-op: o anfitrião envia a tela e os convidados enviam os comandos
js/main.js             laço principal, resolução adaptável e máquina de estados
tests/                 testes automatizados
docs/                  imagens do README
```

## Decisões técnicas

- **Resolução dupla.** O mundo é desenhado em 480×270 e ampliado sem suavização (pixel art nítida em qualquer
  tela); a interface usa um espaço virtual de 1280×720 com tipografia nítida. As duas camadas se ajustam à janela.
- **Sprites procedurais.** Cada herói, monstro humanoide e NPC é um esqueleto 2D (cabeça, tronco, membros e arma)
  posado quadro a quadro; o resultado é limiarizado, recebe luz de borda, sombra e contorno, virando pixel art.
  Dragões e criaturas (aranhas, lobos, golens, morcegos) têm geradores próprios.
- **Áudio sintetizado.** Efeitos com osciladores e ruído filtrado; músicas compostas por um sequenciador com escala,
  progressão de acordes e bateria por tema (vila, floresta, caverna, castelo, chefe, final).
- **Conteúdo orientado a dados.** Heróis, inimigos, chefes, regiões, itens e falas ficam em `js/data/`;
  adicionar um inimigo novo é acrescentar uma entrada na tabela.
- **Co-op com anfitrião autoritativo.** Só o PC anfitrião simula o jogo; cada convidado vira um herói a mais no
  mundo e envia apenas um *bitmask* de comandos. O anfitrião transmite a tela em JPEG (~20 quadros/s) e os eventos
  de som, então não há dessincronização entre os PCs. O servidor em Python implementa o protocolo WebSocket
  (RFC 6455) só com a biblioteca padrão.

### Modo administrador
Abra o jogo por `Jogar (ADM).bat` (ou com `?adm=1` no endereço) e aperte **F8**: troca de deus, libera os 5
poderes e a árvore divina, energia infinita, sem recarga, invencível, golpe fatal, níveis, ouro e itens divinos.

### Modo de depuração
Adicione `?debug=1` ao endereço: F2 libera tudo, F3 dá +5 níveis, F4 leva ao chefe (ou tira 20% da vida dele),
F6 enche vida/mana/ultimate e F7 leva ao Covil de Maldrak.

## Autor

Desenvolvido por Yan Pablo e Guilherme Alfeu.

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).
