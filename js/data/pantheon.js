/* =========================================================================
 * Dados: o Panteão. Dez deuses podem conceder sua herança ao herói depois
 * da primeira vitória contra um chefe. A escolha é permanente.
 * Cada deus tem: personalidade (o que aprova), poder divino, Ascensão,
 * equipamento divino exclusivo, tipo de passagem secreta que abre,
 * falas (escolha, comentários, missões, provações) e visual de aparição.
 * A lógica fica em game/divine.js.
 * ========================================================================= */
(function () {
  const S = DL.Sprites;

  DL.GOD_ORDER = ['zeus', 'poseidon', 'hades', 'ares', 'atena', 'apolo', 'artemis', 'hefesto', 'hermes', 'demeter'];

  /** Tipos de passagem secreta e quem consegue abrir cada uma. */
  DL.BARRIERS = {
    raio: { name: 'Selo da Tempestade', color: '#ffe94a', desc: 'Um selo de nuvens carregadas. Só um raio divino o rompe.', gods: ['zeus', 'apolo'] },
    agua: { name: 'Barreira Aquática', color: '#4ac8ff', desc: 'Uma cortina de água que flui para cima. Só o senhor das marés a afasta.', gods: ['poseidon', 'artemis'] },
    sombra: { name: 'Portal Sombrio', color: '#a45cff', desc: 'Um rasgo de trevas. Só quem caminha entre as almas o atravessa.', gods: ['hades', 'hermes'] },
    forja: { name: 'Estrutura Antiga', color: '#ff8a3a', desc: 'Muralha rúnica de antes dos reis. Só uma força divina a derruba.', gods: ['hefesto', 'ares'] },
    raizes: { name: 'Abismo das Raízes', color: '#6bbf3a', desc: 'Um vão sem chão. Raízes sagradas podem criar um caminho.', gods: ['demeter', 'atena'] },
  };

  DL.GODS = {
    zeus: {
      name: 'Zeus', title: 'Senhor dos Céus e do Trovão', color: '#ffe94a', color2: '#9ff3ff', el: 'raio', key: 'raio',
      desc: 'Rei do Olimpo. Aprecia demonstrações de poder, raios e vitórias contra os grandes.',
      passive: { name: 'Céu Carregado', desc: '+20% de dano de Raio e +10% de chance de paralisar.', stats: { raio: 0.2 } },
      power: { id: 'ira_trovao', name: 'Ira do Trovão', desc: 'Raios caem sobre todos os inimigos à vista, paralisando-os. O cenário se ilumina.' },
      ascend: { name: 'Avatar do Trovão', desc: 'Corpo de tempestade: cada golpe solta raios.' },
      item: { id: 'espada_trovao', name: 'Espada do Trovão Eterno', type: 'arma', icon: 'sword', fx: 'chain', fxDesc: '25% de chance de lançar um raio em cadeia (até 3 inimigos).' },
      likes: { spell_raio: 2, ultimate: 3, boss: 6, kill_elite: 3, divine: 1 },
      music: { root: 50, scale: 'mixo', lead: 'saw' },
      look: { skin: '#f0c8a0', beard: '#f4f4ff', hair: '#f4f4ff', hairStyle: 'long', helm: 'crown', helmCol: '#ffd23f', body: '#f4f0e2', robe: '#e8e2d0', trim: '#ffd23f', arms: '#f0c8a0', legs: '#e8e2d0', boots: '#c9962e', cape: '#3a6fd8', weapon: 'spear', wcol: '#ffe94a', glowEyes: '#9ff3ff', torsoW: 8.5, bulk: 1.2, scale: 1.6 },
      lines: {
        choose: ['Mortal! Eu vi você derrubar aquele chefe com coragem tola. Gosto disso.', 'Aceite o trovão e eu farei de você uma tempestade que Maldrak jamais esquecerá.'],
        praise: ['Isso! Que o céu inteiro ouça!', 'Um raio digno do Olimpo.', 'Os titãs tremeram assim um dia. Continue.'],
        boss: 'Mais um tirano caído. O trono do céu sorri para você.',
        idle: ['O céu está quieto demais. Faça barulho, herdeiro.'],
        hurt: 'Levante-se! O trovão não se ajoelha.',
      },
    },
    poseidon: {
      name: 'Poseidon', title: 'Senhor dos Mares e dos Terremotos', color: '#4ac8ff', color2: '#e0fbff', el: 'ar', key: 'agua',
      desc: 'Temperamental como o oceano. Aprecia força que empurra e derruba, tempestades e resistência.',
      passive: { name: 'Correnteza', desc: '+15% de dano de Ar, empurrões mais fortes e +10% de resistência elemental.', stats: { ar: 0.15, res: 0.1 } },
      power: { id: 'mare_abismo', name: 'Maré do Abismo', desc: 'Uma onda gigante avança, arrasta e desacelera os inimigos. Atravessa barreiras aquáticas.' },
      ascend: { name: 'Avatar das Marés', desc: 'Envolto em água: dano reduzido e ondas a cada golpe forte.' },
      item: { id: 'tridente_abismo', name: 'Tridente do Abismo', type: 'arma', icon: 'tridente', fx: 'splash', fxDesc: '30% de chance de explodir em água, causando dano em área e lentidão.' },
      likes: { spell_ar: 2, heavy: 1, kill: 0.5, perfectDodge: 2, boss: 5 },
      music: { root: 47, scale: 'dorian', lead: 'bell' },
      look: { skin: '#9ac8c0', beard: '#3a8a9a', hair: '#3a8a9a', hairStyle: 'long', helm: 'crown', helmCol: '#7fe0ff', body: '#2a6a8a', robe: '#1e5a7a', trim: '#c9962e', arms: '#9ac8c0', legs: '#1e5a7a', boots: '#1e5a7a', cape: '#0e3a5a', weapon: 'spear', wcol: '#7fe0ff', torsoW: 9, bulk: 1.3, scale: 1.6 },
      lines: {
        choose: ['As ondas me trouxeram notícias de você. Há maré em seu sangue.', 'Seja minha correnteza, e nenhuma muralha ficará de pé.'],
        praise: ['Como a ressaca que arrasta navios!', 'A maré está subindo.', 'Bom. Que eles se afoguem no seu ritmo.'],
        boss: 'O mar engole até os maiores. Você também os engoliu.',
        idle: ['Ouço tambores de tempestade no horizonte.'],
        hurt: 'O oceano também recua antes de quebrar. Volte mais forte.',
      },
    },
    hades: {
      name: 'Hades', title: 'Senhor do Submundo', color: '#a45cff', color2: '#2a0a3a', el: 'trevas', key: 'sombra',
      desc: 'Silencioso e paciente. Interessa-se pelo domínio das sombras, pelas almas colhidas e pelas execuções.',
      passive: { name: 'Colheita de Almas', desc: '+20% de dano de Trevas; abates recuperam um pouco de vida.', stats: { trevas: 0.2 } },
      power: { id: 'portal_sombras', name: 'Portal das Sombras', desc: 'Atravessa as sombras para a frente, explode em trevas na saída e invoca lobos sombrios. A luz do cenário se apaga.' },
      ascend: { name: 'Avatar do Submundo', desc: 'Cada abate libera uma alma que caça inimigos.' },
      item: { id: 'foice_almas', name: 'Foice das Almas Perdidas', type: 'arma', icon: 'foice', fx: 'reap', fxDesc: 'Abates curam 4% da vida e libertam uma alma que ataca o inimigo mais próximo.' },
      likes: { spell_trevas: 2, execute: 3, kill_dark: 1, kill: 0.3, boss: 5 },
      music: { root: 41, scale: 'phrygian', lead: 'organ' },
      look: { skin: '#8a8a9a', hair: '#1a1024', hairStyle: 'long', beard: '#1a1024', helm: 'horns', body: '#1a1024', robe: '#120a1a', trim: '#8a3cff', arms: '#1a1024', gloves: '#3a3048', legs: '#120a1a', boots: '#120a1a', cape: '#2a0e3a', weapon: 'scythe', wcol: '#c8c0e0', wcol2: '#2a1e2a', glowEyes: '#a45cff', torsoW: 8.5, scale: 1.6 },
      lines: {
        choose: ['Você não teme a escuridão. Raros são os vivos que me interessam.', 'Tome minhas sombras. Cada alma que você colher será um degrau.'],
        praise: ['Mais uma alma para o meu salão.', 'As sombras se curvam a você.', 'Silencioso. Eficiente. Aprovo.'],
        boss: 'Ele estará na minha fila em breve. Bom trabalho.',
        idle: ['Os mortos sussurram seu nome. Com respeito, por enquanto.'],
        hurt: 'Ainda não é sua hora. Eu decido isso.',
      },
    },
    ares: {
      name: 'Ares', title: 'Deus da Guerra', color: '#ff3a2a', color2: '#ffd23f', el: 'fogo', key: 'forja',
      desc: 'Brutal e impaciente. Elogia a coragem em combate, combos longos, golpes fortes e execuções.',
      passive: { name: 'Sede de Batalha', desc: '+12% de dano físico e +15% de dano dos golpes fortes.', stats: { atkPct: 0.12 } },
      power: { id: 'furia_guerra', name: 'Fúria da Guerra', desc: 'Grito de guerra: onda de choque ao redor e, por 8s, +40% de dano e roubo de vida.' },
      ascend: { name: 'Avatar da Guerra', desc: 'Imparável: não é interrompido e cada combo aumenta o dano.' },
      item: { id: 'machado_carnificina', name: 'Machado da Carnificina', type: 'arma', icon: 'machado', fx: 'bloodlust', fxDesc: 'Cada acerto em sequência aumenta o dano em 3% (até 30%). Zera ao sofrer dano.' },
      likes: { combo: 1, heavy: 1, execute: 3, kill: 0.6, kill_elite: 3, boss: 5, rankS: 3 },
      music: { root: 45, scale: 'harmonic', lead: 'square' },
      look: { skin: '#d9a47a', helm: 'knight', helmCol: '#8e1e2a', plume: '#ff3a2a', body: '#5a1a1a', chest: '#8e2a2a', belt: '#2a1a12', arms: '#d9a47a', gloves: '#3a1a1a', legs: '#3a1a1a', boots: '#2a1a12', cape: '#3a0a0a', pauldron: '#8e2a2a', weapon: 'axe', wcol: '#c8ccd4', torsoW: 9, bulk: 1.35, scale: 1.6 },
      lines: {
        choose: ['HA! Eu vi aquele golpe. Você luta como quem gosta de lutar.', 'Seja minha lâmina e eu farei da sua fúria uma lenda.'],
        praise: ['ISSO! Mais!', 'Que coragem! Os covardes fogem, você avança!', 'Sinto o cheiro da batalha em você.'],
        boss: 'Uma batalha digna de canções! Quero outra!',
        idle: ['Por que está parado? Os inimigos não vão se matar sozinhos.'],
        hurt: 'Sangrar faz parte. Agora devolva em dobro!',
      },
    },
    atena: {
      name: 'Atena', title: 'Deusa da Sabedoria e da Estratégia', color: '#e8d79a', color2: '#5a7aa0', el: 'luz', key: 'raizes',
      desc: 'Calma e calculista. Reconhece estratégias inteligentes: bloqueios e esquivas perfeitas, vitórias sem ferimentos, escolhas sábias.',
      passive: { name: 'Mente Estratégica', desc: 'Janela de bloqueio perfeito maior e +12% de defesa.', stats: { defPct: 0.12, parry: 0.05 } },
      power: { id: 'egide_sabedoria', name: 'Égide da Sabedoria', desc: 'Escudo que absorve dano e reflete projéteis por 8s; revela segredos próximos no minimapa.' },
      ascend: { name: 'Avatar da Estratégia', desc: 'Tudo fica mais lento à sua volta: esquivas e bloqueios perfeitos ficam muito mais fáceis.' },
      item: { id: 'egide', name: 'Égide da Sabedoria', type: 'escudo', icon: 'egide', fx: 'aegis', fxDesc: 'Bloqueio perfeito mais fácil e cura 5% da vida; bloqueios refletem projéteis.' },
      likes: { parry: 2, perfectDodge: 2, bossNoHit: 8, wise: 4, explore: 2, boss: 3 },
      music: { root: 52, scale: 'dorian', lead: 'triangle' },
      look: { skin: '#f0c8a0', hair: '#3a2414', hairStyle: 'long', helm: 'winged', helmCol: '#c9b070', body: '#e8e2d0', chest: '#c9b070', skirt: '#e8e2d0', arms: '#f0c8a0', gloves: '#c9962e', legs: '#d8d0b8', boots: '#8a6a2a', cape: '#5a7aa0', weapon: 'spear', wcol: '#e8e2d0', shield: '#c9962e', shield2: '#5a7aa0', torsoW: 7.5, scale: 1.6 },
      lines: {
        choose: ['Força sem estratégia é só barulho. Você pensa antes de golpear. Isso me agrada.', 'Aceite minha égide, e cada batalha será um problema resolvido.'],
        praise: ['Bem calculado.', 'Uma decisão sábia.', 'Precisão impecável. Continue observando.'],
        boss: 'Você leu os padrões dele. Isso é vencer com a mente.',
        idle: ['Observe o terreno. Há sempre mais do que parece.'],
        hurt: 'Um erro é uma lição. Não repita a mesma.',
      },
    },
    apolo: {
      name: 'Apolo', title: 'Deus do Sol, da Luz e da Cura', color: '#ffd86b', color2: '#fff6c2', el: 'luz', key: 'raio',
      desc: 'Radiante e vaidoso. Gosta de golpes críticos, de luz, de cura e de vitórias bonitas.',
      passive: { name: 'Luz Radiante', desc: '+20% de dano de Luz e +5% de chance crítica.', stats: { luz: 0.2, crit: 0.05 } },
      power: { id: 'raio_solar', name: 'Raio Solar', desc: 'Feixe do sol que queima tudo à frente e cura 15% da vida.' },
      ascend: { name: 'Avatar do Sol', desc: 'Irradia luz: queima inimigos próximos e regenera vida.' },
      item: { id: 'arco_sol', name: 'Arco do Sol Eterno', type: 'arma', icon: 'bow', fx: 'sunburst', fxDesc: 'Acertos queimam; críticos liberam uma explosão solar.' },
      likes: { crit: 0.4, spell_luz: 2, heal: 1, rankS: 3, boss: 4 },
      music: { root: 55, scale: 'major', lead: 'pluck' },
      look: { skin: '#f3cba5', hair: '#ffd86b', hairStyle: 'short', helm: 'headband', band: '#ffd23f', body: '#fff6c2', chest: '#ffd86b', belt: '#c9962e', arms: '#f3cba5', legs: '#e8e2d0', boots: '#c9962e', cape: '#ff9a3a', weapon: 'bow', wcol: '#ffd23f', torsoW: 7, scale: 1.6 },
      lines: {
        choose: ['Que brilho! Você luta como quem posa para uma escultura.', 'Leve minha luz. Que cada vitória sua seja um nascer do sol.'],
        praise: ['Lindo! Simplesmente lindo.', 'Que precisão radiante!', 'O sol aplaude.'],
        boss: 'Uma vitória digna de um hino. Vou compor um.',
        idle: ['Até a escuridão desta terra pode brilhar de novo.'],
        hurt: 'Respire. A luz sempre volta.',
      },
    },
    artemis: {
      name: 'Ártemis', title: 'Deusa da Caça e da Lua', color: '#c8d8ff', color2: '#7a8aff', el: 'ar', key: 'agua',
      desc: 'Livre e implacável. Valoriza a caçada: abates de feras, golpes críticos e exploração dos ermos.',
      passive: { name: 'Instinto da Caçadora', desc: '+25% de dano crítico e +15% de dano contra feras.', stats: { critDmg: 0.25 } },
      power: { id: 'cacada_lunar', name: 'Caçada Lunar', desc: 'Doze flechas de luar perseguem os inimigos e os marcam (recebem +25% de dano).' },
      ascend: { name: 'Avatar da Lua', desc: 'Flechas de luar disparam sozinhas contra os alvos próximos.' },
      item: { id: 'arco_lua', name: 'Arco da Caçada Lunar', type: 'arma', icon: 'bow', fx: 'moonmark', fxDesc: 'Críticos marcam o alvo: ele recebe +20% de dano por 6s.' },
      likes: { kill_beast: 1, crit: 0.4, explore: 2, kill_elite: 3, boss: 4 },
      music: { root: 54, scale: 'aeolian', lead: 'bell' },
      look: { skin: '#f3cba5', hair: '#d8d8f0', hairStyle: 'ponytail', helm: 'hood', helmCol: '#3a3a6a', body: '#4a4a8a', chest: '#7a8aff', skirt: '#3a3a6a', belt: '#c8d8ff', arms: '#4a4a8a', gloves: '#2a2a5a', legs: '#3a3a6a', boots: '#2a2a5a', cape: '#2a2a5a', weapon: 'bow', wcol: '#c8d8ff', torsoW: 6.5, scale: 1.6 },
      lines: {
        choose: ['Você se move como quem caça, não como quem é caçado.', 'Corra comigo sob a lua. Nenhuma presa escapará.'],
        praise: ['Abate limpo.', 'A lua viu isso. Belo tiro.', 'Uma caçadora não erra duas vezes.'],
        boss: 'A maior presa da floresta. Você a derrubou.',
        idle: ['Os ermos guardam segredos para quem os percorre.'],
        hurt: 'Até o lobo sangra. Recue, observe e ataque.',
      },
    },
    hefesto: {
      name: 'Hefesto', title: 'Deus da Forja e do Fogo', color: '#ff8a3a', color2: '#ffd23f', el: 'fogo', key: 'forja',
      desc: 'Artesão rude e honesto. Aprecia equipamentos bem forjados, golpes pesados e estruturas derrubadas.',
      passive: { name: 'Mãos da Forja', desc: '+20% de dano de Fogo, +10% de defesa e melhorias 25% mais baratas na forja.', stats: { fogo: 0.2, defPct: 0.1 } },
      power: { id: 'forja_vulcanica', name: 'Forja Vulcânica', desc: 'Golpe na terra: colunas de lava irrompem à frente e a defesa sobe por 8s.' },
      ascend: { name: 'Avatar da Forja', desc: 'Pele de metal derretido: golpes fortes geram erupções.' },
      item: { id: 'martelo_forja', name: 'Martelo da Forja Divina', type: 'arma', icon: 'martelo_forja', fx: 'eruption', fxDesc: 'Golpes fortes fazem a lava irromper do chão; +defesa.' },
      likes: { forge: 3, heavy: 1, spell_fogo: 1.5, breakObj: 2, boss: 4 },
      music: { root: 43, scale: 'phrygian', lead: 'square' },
      look: { skin: '#c08a5a', beard: '#3a2414', hair: '#3a2414', hairStyle: 'short', body: '#5a3a2a', chest: '#7a4a2a', belt: '#2a1a12', arms: '#c08a5a', gloves: '#2a1a12', legs: '#3a2e26', boots: '#2a1e18', weapon: 'hammer', wcol: '#3a3a44', wcol2: '#ff7a1a', torsoW: 9, bulk: 1.35, scale: 1.6 },
      lines: {
        choose: ['Hm. Você cuida do seu aço. Pouca gente cuida.', 'Venha à minha forja. Eu te faço uma lenda de metal e fogo.'],
        praise: ['Golpe bem temperado!', 'Isso tem peso. Gosto de peso.', 'Faíscas boas.'],
        boss: 'Quebrou o bicho como uma bigorna. Volte para afiar essa arma.',
        idle: ['Já visitou a forja? Uma lâmina cega é uma ofensa.'],
        hurt: 'Metal bom apanha antes de ficar forte.',
      },
    },
    hermes: {
      name: 'Hermes', title: 'Mensageiro dos Deuses', color: '#7fd8ff', color2: '#ffffff', el: 'ar', key: 'sombra',
      desc: 'Brincalhão e veloz. Adora esquivas, combos rápidos, tesouros encontrados e caminhos escondidos.',
      passive: { name: 'Pés Alados', desc: '+12% de velocidade, esquiva recarrega 25% mais rápido e +15% de ouro.', stats: { spd: 0.12 } },
      power: { id: 'passo_alado', name: 'Passo Alado', desc: 'Três investidas relâmpago que atravessam inimigos; supervelocidade por 4s.' },
      ascend: { name: 'Avatar do Vento', desc: 'Velocidade extrema e imagens residuais que repetem seus golpes.' },
      item: { id: 'botas_infinito', name: 'Botas do Infinito', type: 'botas', icon: 'botas', fx: 'infinite', fxDesc: '+25% de velocidade, salto triplo e esquiva 40% mais rápida.' },
      likes: { perfectDodge: 2, combo: 0.6, chest: 2, explore: 2, gold: 0.02, boss: 3 },
      music: { root: 57, scale: 'mixo', lead: 'pluck' },
      look: { skin: '#f0c8a0', hair: '#c45a24', hairStyle: 'spiky', helm: 'winged', helmCol: '#e8e8f0', body: '#e8e2d0', chest: '#7fd8ff', belt: '#c9962e', arms: '#f0c8a0', legs: '#e8e2d0', boots: '#e8e8f0', cape: '#7fd8ff', weapon: 'staff', orb: '#7fd8ff', torsoW: 6.5, scale: 1.6 },
      lines: {
        choose: ['Ei, ei! Vi você correndo por aí. Rápido, mas dá para ser MAIS rápido.', 'Aceita? Prometo que vai ser divertido. E lucrativo.'],
        praise: ['Uuuh, essa foi rápida!', 'Ninguém te pega!', 'Isso! Pegou o tesouro antes de todo mundo.'],
        boss: 'Rápido e certeiro! Vou espalhar a notícia pelo Olimpo.',
        idle: ['Psiu. Ouvi dizer que tem algo escondido por aqui...'],
        hurt: 'Ai! Eu teria desviado. Só dizendo.',
      },
    },
    demeter: {
      name: 'Deméter', title: 'Deusa da Colheita e da Natureza', color: '#6bbf3a', color2: '#e0c060', el: 'terra', key: 'raizes',
      desc: 'Generosa e protetora. Aprecia cura, a magia da Terra, a misericórdia e quem protege os vivos.',
      passive: { name: 'Bênção da Colheita', desc: '+20% de dano de Terra, curas 25% mais fortes e regeneração leve.', stats: { terra: 0.2, regenPct: 0.004 } },
      power: { id: 'abraco_terra', name: 'Abraço da Terra', desc: 'Raízes prendem os inimigos ao redor, flores curam o herói e plantas crescem pelo caminho.' },
      ascend: { name: 'Avatar da Natureza', desc: 'Flores brotam a cada passo, curando e prendendo inimigos.' },
      item: { id: 'cajado_natureza', name: 'Cajado da Mãe Natureza', type: 'arma', icon: 'staff', fx: 'bloom', fxDesc: 'Magias curam 2% da vida e têm 20% de chance de prender o alvo em raízes.' },
      likes: { spell_terra: 2, heal: 1.5, mercy: 5, save: 5, explore: 1, boss: 3 },
      music: { root: 53, scale: 'major', lead: 'triangle' },
      look: { skin: '#e8b890', hair: '#c0a040', hairStyle: 'long', helm: 'crown', helmCol: '#6bbf3a', body: '#3f8f4a', robe: '#2f6b3a', trim: '#e0c060', arms: '#3f8f4a', legs: '#2f6b3a', boots: '#4a2e1a', weapon: 'staff', orb: '#6bbf3a', wcol2: '#7a4a22', torsoW: 7.5, scale: 1.6 },
      lines: {
        choose: ['A terra ferida chora, e você enxugou algumas lágrimas dela.', 'Deixe-me crescer em você. Onde pisar, a vida voltará.'],
        praise: ['A terra agradece.', 'Que gesto bondoso.', 'Sinto as raízes se fortalecendo.'],
        boss: 'Uma ferida a menos neste mundo. Descanse um pouco.',
        idle: ['Repare nas flores. Até aqui elas insistem em nascer.'],
        hurt: 'Cuide de si, querido. Uma árvore quebrada não dá frutos.',
      },
    },
  };

  /** Comentários do deus sobre atitudes específicas (além dos elogios genéricos). */
  DL.GOD_REACT = {
    execute: { ares: 'Uma execução perfeita! Assim se termina uma luta!', hades: 'Uma alma colhida com elegância.', default: 'Uma finalização impressionante.' },
    parry: { atena: 'Leu o golpe antes de ele existir. Excelente.', default: 'Bloqueio perfeito!' },
    perfectDodge: { hermes: 'Rápido demais para eles!', atena: 'Esquiva no último instante. Calculado.', default: 'Esquiva perfeita.' },
    spell_raio: { zeus: 'Meu trovão canta nas suas mãos!' },
    spell_trevas: { hades: 'As sombras obedecem a você. Interessante.' },
    spell_terra: { demeter: 'A terra responde ao seu chamado.' },
    forge: { hefesto: 'Agora sim. Aço digno de um deus.' },
    mercy: { demeter: 'Poupar quem pode ser salvo... isso é força verdadeira.', atena: 'Uma escolha sábia; aliados valem mais que troféus.', ares: 'Misericórdia? Hmpf. Que seja.', default: 'Uma escolha que será lembrada.' },
    cruel: { ares: 'Sem piedade. Assim que se faz!', hades: 'Mais almas para mim. Não reclamo.', demeter: 'Isso... me entristece.', default: 'Uma escolha dura.' },
    bossNoHit: { atena: 'Nem um arranhão. Isso é domínio absoluto.', default: 'Vitória sem um ferimento!' },
    rankS: { ares: 'Que espetáculo de combate!', apolo: 'Uma obra de arte em movimento!', default: 'Combate magnífico!' },
    chest: { hermes: 'Ooh, tesouro! Divide comigo?' },
    explore: { artemis: 'Poucos chegam tão longe nos ermos.', hermes: 'Achou o atalho secreto! Sabia que ia achar.', atena: 'Atenção aos detalhes. Muito bem.', default: 'Um segredo revelado.' },
  };

  /** Árvore de evolução divina: 3 caminhos × 4 níveis; o nível 3 tem duas opções exclusivas. */
  DL.DIVINE_TREE = [
    {
      id: 'poder', name: 'Poder', color: '#ff6a4a', desc: 'Dano e destruição.',
      tiers: [
        [{ id: 'p1', name: 'Golpe Divino', desc: '+8% de todo o dano por nível.', max: 3 }],
        [{ id: 'p2', name: 'Força Celestial', desc: 'O poder divino causa +25% de dano por nível.', max: 2 }],
        [
          { id: 'p3a', name: 'Fúria Sagrada', desc: 'Abates com o poder divino devolvem 12 de energia divina.', max: 1, excl: 'p3b' },
          { id: 'p3b', name: 'Julgamento', desc: 'O poder divino executa inimigos comuns abaixo de 20% de vida.', max: 1, excl: 'p3a' },
        ],
        [{ id: 'p4', name: 'Cataclismo', desc: 'O poder divino desencadeia uma segunda onda de energia.', max: 1 }],
      ],
    },
    {
      id: 'dominio', name: 'Domínio', color: '#5af0ff', desc: 'Controle, duração e alcance.',
      tiers: [
        [{ id: 'd1', name: 'Alcance Divino', desc: '+15% de alcance e área do poder por nível.', max: 3 }],
        [{ id: 'd2', name: 'Controle Eterno', desc: '+25% de duração de efeitos (paralisia, raízes, bônus) por nível.', max: 2 }],
        [
          { id: 'd3a', name: 'Fluxo Sagrado', desc: 'O poder divino custa 25% menos energia.', max: 1, excl: 'd3b' },
          { id: 'd3b', name: 'Eco dos Deuses', desc: 'O poder divino se repete com 50% da força após 1,5s.', max: 1, excl: 'd3a' },
        ],
        [{ id: 'd4', name: 'Soberania', desc: 'A Ascensão dura +6s e o poder divino não custa energia durante ela.', max: 1 }],
      ],
    },
    {
      id: 'essencia', name: 'Essência', color: '#7affb0', desc: 'Defesa, regeneração e energia divina.',
      tiers: [
        [{ id: 'e1', name: 'Corpo Divino', desc: '+8% de vida máxima e defesa por nível.', max: 3 }],
        [{ id: 'e2', name: 'Sangue de Ícor', desc: 'Regenera 0,4% da vida por segundo por nível.', max: 2 }],
        [
          { id: 'e3a', name: 'Centelha Interior', desc: '+40% de ganho de energia divina.', max: 1, excl: 'e3b' },
          { id: 'e3b', name: 'Égide Interior', desc: 'Usar o poder divino concede um escudo de 20% da vida.', max: 1, excl: 'e3a' },
        ],
        [{ id: 'e4', name: 'Imortalidade', desc: 'Ao cair durante a Ascensão, renasce com 50% da vida (uma vez por região).', max: 1 }],
      ],
    },
  ];

  /** Provações: cada deus tem quatro, desbloqueadas pela relação e pelo avanço na campanha. */
  DL.TRIAL_KINDS = {
    waves: { name: 'Provação da Resistência', desc: 'Sobreviva a {n} ondas de inimigos.' },
    timed: { name: 'Provação da Velocidade', desc: 'Derrote {n} inimigos em {t} segundos.' },
    parry: { name: 'Provação da Precisão', desc: 'Faça {n} bloqueios ou esquivas perfeitas e derrote os inimigos.' },
    nohit: { name: 'Provação da Perfeição', desc: 'Derrote os campeões recebendo menos de {p}% da vida em dano.' },
    divine: { name: 'Provação do Poder', desc: 'Derrote {n} inimigos com o poder divino.' },
  };
  DL.GOD_TRIALS = {
    zeus: ['divine', 'waves', 'timed', 'nohit'], poseidon: ['waves', 'divine', 'parry', 'nohit'], hades: ['divine', 'timed', 'waves', 'nohit'],
    ares: ['waves', 'timed', 'waves', 'nohit'], atena: ['parry', 'nohit', 'parry', 'nohit'], apolo: ['timed', 'divine', 'parry', 'nohit'],
    artemis: ['timed', 'divine', 'timed', 'nohit'], hefesto: ['waves', 'divine', 'waves', 'nohit'], hermes: ['parry', 'timed', 'timed', 'nohit'],
    demeter: ['divine', 'waves', 'parry', 'nohit'],
  };
  /** Requisitos de cada provação: relação mínima e região alcançada. */
  DL.TRIAL_REQ = [{ favor: 15, region: 2 }, { favor: 40, region: 4 }, { favor: 65, region: 6 }, { favor: 90, region: 7 }];

  /** Missões divinas (o deus envia uma de cada vez). */
  DL.DIVINE_MISSIONS = [
    { id: 'dm_kill', text: 'Derrote {n} inimigos', n: 25, evt: 'kill' },
    { id: 'dm_power', text: 'Derrote {n} inimigos com o poder divino', n: 8, evt: 'killDivine' },
    { id: 'dm_elite', text: 'Derrote {n} campeões', n: 3, evt: 'kill_elite' },
    { id: 'dm_secret', text: 'Descubra {n} segredos (salas, ruínas, templos)', n: 2, evt: 'explore' },
    { id: 'dm_perfect', text: 'Faça {n} bloqueios ou esquivas perfeitas', n: 10, evt: 'perfect' },
    { id: 'dm_exec', text: 'Realize {n} execuções', n: 5, evt: 'execute' },
    { id: 'dm_chest', text: 'Abra {n} baús', n: 4, evt: 'chest' },
  ];

  // ---- visual das aparições e equipamentos ----
  for (const id of DL.GOD_ORDER) S.MOB_LOOKS['deus_' + id] = DL.GODS[id].look;

  /** Cria o equipamento divino exclusivo de um deus. */
  DL.makeDivineItem = function (godId, lvl) {
    const G = DL.GODS[godId], D = G.item;
    lvl = Math.max(1, Math.round(lvl || 1));
    const m = DL.RARITY[5].mult;
    const it = { uid: DL.U.uid(), type: D.type, rarity: 5, lvl, stats: {}, name: D.name, icon: D.icon, up: 0, divine: godId, fx: D.fx, fxDesc: D.fxDesc };
    if (D.type === 'arma') {
      it.stats.atk = (4 + lvl * 2.1) * m * 0.95;
      it.stats.mag = (5 + lvl * 2.4) * m * 0.95;
      it.stats.crit = 0.06;
      if (godId === 'artemis') it.stats.critDmg = 0.3;
      if (godId === 'hefesto') it.stats.def = (2 + lvl) * m * 0.5;
      if (godId === 'hades') it.stats.regen = 1 + lvl * 0.1;
      if (godId === 'poseidon') it.stats.res = 0.12;
      if (godId === 'demeter') it.stats.regen = 1.5 + lvl * 0.12;
      if (godId === 'zeus') it.stats.raio = 0.25;
      if (godId === 'apolo') it.stats.luz = 0.25;
      if (godId === 'ares') it.stats.critDmg = 0.2;
    } else if (D.type === 'escudo') {
      it.stats.def = (3 + lvl * 1.4) * m;
      it.stats.res = 0.25;
      it.stats.hp = (10 + lvl * 4) * m;
    } else if (D.type === 'botas') {
      it.stats.spd = 0.25;
      it.stats.def = (1 + lvl * 0.6) * m;
      it.stats.crit = 0.05;
    }
    DL.roundStats(it);
    it.value = Math.round(lvl * 4 * Math.pow(6, 2.2));
    return it;
  };

  // ---- Música: tema de exploração divina e de Ascensão de cada deus ----
  for (const id of DL.GOD_ORDER) {
    const m = DL.GODS[id].music;
    const seed = 300 + DL.GOD_ORDER.indexOf(id) * 17;
    DL.Audio.addTheme('divine_' + id, { bpm: 138, root: m.root, scale: m.scale, prog: [0, 4, 5, 3, 0, 4, 1, 4], seed, lead: m.lead, pad: 1, drums: 3, bass: 2, dens: 0.85, choir: 1 });
    DL.Audio.addTheme('temple_' + id, { bpm: 70, root: m.root, scale: m.scale, prog: [0, 3, 4, 0, 5, 3, 4, 4], seed: seed + 1, lead: m.lead, pad: 1, drums: 0, bass: 1, dens: 0.4, choir: 1 });
  }
})();
