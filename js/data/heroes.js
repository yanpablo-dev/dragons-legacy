/* =========================================================================
 * Dados: heróis (atributos, golpes, especiais, ultimates) e árvore de
 * habilidades. Hitbox "box" = [dx, dy, w, h] relativo ao centro do herói
 * (dx para frente) e aos pés (dy negativo = para cima).
 * ========================================================================= */
(function () {
  DL.HERO_ORDER = ['cavaleiro', 'arqueira', 'mago', 'espadachim', 'domador', 'paladino'];
  DL.ULT_LEVEL = 3; // nível em que o Ultimate desperta
  DL.COMBO_LEVEL = 2; // nível em que combinações elementais ficam disponíveis

  DL.HEROES = {
    cavaleiro: {
      name: 'Cavaleiro', title: 'Escudo de Eldoria', icon: 'sword', weaponType: 'sword', style: 'melee', block: 0.85, affinity: 'luz',
      desc: 'Especialista em espada e escudo. Alta defesa e resistência; bloqueia quase todo o dano frontal.',
      unlock: { start: true },
      base: { hp: 150, mp: 50, str: 13, mag: 6, def: 12, spd: 0.95, crit: 0.05 },
      growth: { hp: 17, mp: 4, str: 2.4, mag: 0.8, def: 1.9 },
      combo: [
        { pose: 'atk1', dur: 0.34, hit: [0.1, 0.2], box: [0, -28, 28, 28], mult: 1.0, knock: 110, lunge: 70 },
        { pose: 'atk2', dur: 0.34, hit: [0.1, 0.2], box: [0, -32, 28, 32], mult: 1.1, knock: 120, lunge: 70 },
        { pose: 'atk3', dur: 0.46, hit: [0.14, 0.26], box: [0, -24, 36, 20], mult: 1.7, knock: 260, lunge: 170, shake: 2 },
      ],
      heavy: { pose: 'heavy', dur: 0.72, hit: [0.36, 0.5], box: [-6, -38, 46, 40], mult: 2.7, knock: 340, shake: 4, sfx: 'swingHeavy', quake: true },
      special: { id: 'espada_sagrada', name: 'Espada Sagrada', cost: 22, cd: 3.5, desc: 'Uma onda de luz em forma de lâmina atravessa os inimigos.' },
      ultimate: { id: 'tempestade_espadas', name: 'Tempestade de Espadas', desc: 'Dezenas de espadas sagradas caem do céu sobre a tela.' },
      mastery: { name: 'Guarda Inabalável', desc: 'Bloqueio perfeito atordoa o inimigo e carrega 25% do Ultimate.' },
    },
    arqueira: {
      name: 'Arqueira', title: 'Sombra da Floresta', icon: 'bow', weaponType: 'bow', style: 'ranged', block: 0.5, affinity: 'ar',
      desc: 'Ataques de longa distância e alta velocidade. Mantém os inimigos longe com flechas precisas.',
      unlock: { start: true },
      base: { hp: 110, mp: 60, str: 12, mag: 8, def: 6, spd: 1.15, crit: 0.1 },
      growth: { hp: 12, mp: 5, str: 2.3, mag: 1, def: 1.1 },
      combo: [
        { pose: 'atk1', dur: 0.3, shoot: { at: 0.12, kind: 'arrow', spd: 430, mult: 0.9 } },
        { pose: 'atk2', dur: 0.3, shoot: { at: 0.12, kind: 'arrow', spd: 430, mult: 0.9, n: 2, spread: 0.12 } },
        { pose: 'atk3', dur: 0.4, shoot: { at: 0.16, kind: 'arrow', spd: 460, mult: 0.85, n: 3, spread: 0.18 } },
      ],
      heavy: { pose: 'heavy', dur: 0.75, shoot: { at: 0.5, kind: 'bigarrow', spd: 600, mult: 3.0, pierce: 99 }, sfx: 'arrow', shake: 2 },
      special: { id: 'flechas_explosivas', name: 'Flechas Explosivas', cost: 22, cd: 3.2, desc: 'Três flechas de fogo que explodem ao acertar.' },
      ultimate: { id: 'chuva_flechas', name: 'Chuva de Mil Flechas', desc: 'Uma tempestade de flechas cobre a área por vários segundos.' },
      mastery: { name: 'Olho de Águia', desc: 'Flechas perfuram +1 inimigo e +10% de chance crítica.' },
    },
    mago: {
      name: 'Mago', title: 'Arquimago de Eldoria', icon: 'staff', weaponType: 'staff', style: 'caster', block: 0.45, affinity: 'raio',
      desc: 'Especialista em magia elemental. Dano mágico altíssimo e muita mana, porém frágil.',
      unlock: { start: true },
      base: { hp: 95, mp: 110, str: 5, mag: 16, def: 5, spd: 1.0, crit: 0.06 },
      growth: { hp: 10, mp: 10, str: 0.8, mag: 2.8, def: 0.9 },
      combo: [
        { pose: 'atk1', dur: 0.32, shoot: { at: 0.14, kind: 'bolt', spd: 330, mult: 0.85, stat: 'mag' } },
        { pose: 'atk2', dur: 0.32, shoot: { at: 0.14, kind: 'bolt', spd: 330, mult: 0.85, stat: 'mag' } },
        { pose: 'atk3', dur: 0.42, shoot: { at: 0.18, kind: 'orb', spd: 260, mult: 1.4, stat: 'mag', pierce: 2 } },
      ],
      heavy: { pose: 'heavy', dur: 0.75, shoot: { at: 0.45, kind: 'arcane', spd: 150, mult: 2.6, stat: 'mag', pierce: 99, explode: 40 }, sfx: 'magic' },
      special: { id: 'bola_energia', name: 'Bola de Energia', cost: 26, cd: 3.0, desc: 'Uma enorme esfera de energia que explode em área.' },
      ultimate: { id: 'cataclismo', name: 'Cataclismo Arcano', desc: 'Meteoros arcanos caem do céu e devastam a tela inteira.' },
      mastery: { name: 'Sobrecarga Arcana', desc: 'Magias elementais custam 25% menos mana.' },
    },
    espadachim: {
      name: 'Espadachim', title: 'Lâmina do Vento', icon: 'katana', weaponType: 'katana', style: 'melee', block: 0.5, affinity: 'raio', doubleJump: true,
      desc: 'Ataques rápidos e combos longos. Mobilidade máxima com salto duplo nativo.',
      unlock: { region: 2, text: 'Liberte a Floresta Sombria' },
      base: { hp: 115, mp: 55, str: 11, mag: 6, def: 7, spd: 1.25, crit: 0.14 },
      growth: { hp: 13, mp: 4, str: 2.3, mag: 0.8, def: 1.2 },
      combo: [
        { pose: 'atk1', dur: 0.22, hit: [0.06, 0.14], box: [0, -28, 30, 28], mult: 0.8, knock: 60, lunge: 90 },
        { pose: 'atk2', dur: 0.22, hit: [0.06, 0.14], box: [0, -30, 30, 30], mult: 0.8, knock: 60, lunge: 90 },
        { pose: 'atk1', dur: 0.22, hit: [0.06, 0.14], box: [0, -28, 30, 28], mult: 0.9, knock: 70, lunge: 90 },
        { pose: 'atk3', dur: 0.36, hit: [0.1, 0.22], box: [0, -26, 40, 22], mult: 1.5, knock: 240, lunge: 260, shake: 2 },
      ],
      heavy: { pose: 'atk3', dur: 0.45, hit: [0.04, 0.3], box: [-14, -28, 40, 28], mult: 2.2, knock: 200, lunge: 420, iframes: 0.3, sfx: 'swingHeavy' },
      special: { id: 'corte_relampago', name: 'Corte Relâmpago', cost: 20, cd: 2.6, desc: 'Atravessa os inimigos como um raio, cortando tudo no caminho.' },
      ultimate: { id: 'danca_laminas', name: 'Dança das Lâminas', desc: 'Torna-se intocável e golpeia todos os inimigos próximos dezenas de vezes.' },
      mastery: { name: 'Fluxo Infinito', desc: 'Velocidade de ataque +20%.' },
    },
    domador: {
      name: 'Domador de Dragões', title: 'Irmão das Escamas', icon: 'spear', weaponType: 'spear', style: 'melee', block: 0.6, affinity: 'fogo', pet: true,
      desc: 'Luta com lança ao lado de um pequeno dragão que cospe fogo nos inimigos.',
      unlock: { region: 4, text: 'Purifique as Cavernas de Fogo' },
      base: { hp: 130, mp: 70, str: 12, mag: 10, def: 9, spd: 1.0, crit: 0.07 },
      growth: { hp: 15, mp: 6, str: 2.2, mag: 1.6, def: 1.5 },
      combo: [
        { pose: 'atk1', dur: 0.36, hit: [0.12, 0.22], box: [0, -24, 40, 14], mult: 1.0, knock: 120, lunge: 40 },
        { pose: 'atk2', dur: 0.36, hit: [0.12, 0.22], box: [0, -24, 40, 14], mult: 1.05, knock: 120, lunge: 40 },
        { pose: 'atk3', dur: 0.46, hit: [0.14, 0.26], box: [0, -24, 46, 16], mult: 1.6, knock: 250, lunge: 140, shake: 2 },
      ],
      heavy: { pose: 'heavy', dur: 0.7, hit: [0.36, 0.5], box: [0, -26, 54, 20], mult: 2.5, knock: 300, lunge: 220, shake: 3, sfx: 'swingHeavy' },
      special: { id: 'sopro_draconico', name: 'Sopro Dracônico', cost: 24, cd: 3.4, desc: 'O dragão companheiro solta um jato de fogo contínuo.' },
      ultimate: { id: 'furia_ancestral', name: 'Fúria do Dragão Ancestral', desc: 'Um dragão ancestral espectral atravessa a tela incinerando tudo.' },
      mastery: { name: 'Laço Dracônico', desc: 'O dragão companheiro causa +60% de dano e ataca mais rápido.' },
    },
    paladino: {
      name: 'Paladino', title: 'Martelo da Aurora', icon: 'hammer', weaponType: 'hammer', style: 'melee', block: 0.8, affinity: 'luz',
      desc: 'Guerreiro sagrado: golpes pesados com martelo, cura e proteção divina.',
      unlock: { region: 6, text: 'Conquiste o Castelo das Trevas' },
      base: { hp: 165, mp: 75, str: 12, mag: 11, def: 13, spd: 0.9, crit: 0.05 },
      growth: { hp: 18, mp: 6, str: 2.3, mag: 1.5, def: 2.0 },
      combo: [
        { pose: 'atk1', dur: 0.44, hit: [0.16, 0.26], box: [0, -30, 30, 30], mult: 1.25, knock: 160, lunge: 50 },
        { pose: 'atk2', dur: 0.44, hit: [0.16, 0.26], box: [0, -32, 30, 32], mult: 1.3, knock: 160, lunge: 50 },
        { pose: 'heavy', dur: 0.6, hit: [0.3, 0.42], box: [-4, -34, 40, 36], mult: 2.0, knock: 300, lunge: 60, shake: 3, quake: true },
      ],
      heavy: { pose: 'heavy', dur: 0.85, hit: [0.42, 0.56], box: [-40, -30, 80, 32], mult: 2.9, knock: 360, shake: 5, sfx: 'swingHeavy', quake: true, el: 'luz' },
      special: { id: 'escudo_divino', name: 'Escudo Divino', cost: 30, cd: 9, desc: 'Barreira sagrada que absorve dano e cura continuamente.' },
      ultimate: { id: 'julgamento_celestial', name: 'Julgamento Celestial', desc: 'Pilares de luz punem todos os inimigos da tela e curam o grupo.' },
      mastery: { name: 'Aura Sagrada', desc: 'Regenera 1,5% da vida por segundo.' },
    },
  };

  /** Árvore de habilidades (comum a todos; o nó a4 é a maestria do herói). */
  DL.SKILLTREE = [
    {
      name: 'Combate', color: '#ff6a4a', nodes: [
        { id: 'a1', name: 'Força Bruta', desc: '+8% de dano físico por nível.', max: 3, lvl: 1 },
        { id: 'a2', name: 'Golpe Crítico', desc: '+4% de chance crítica por nível.', max: 3, lvl: 3, req: 'a1' },
        { id: 'a3', name: 'Especial Aprimorado', desc: '+25% de dano do Especial e -15% de custo por nível.', max: 2, lvl: 6, req: 'a2' },
        { id: 'a4', name: 'MAESTRIA', desc: '', max: 1, lvl: 10, req: 'a3', mastery: true },
      ],
    },
    {
      name: 'Defesa', color: '#5aa0ff', nodes: [
        { id: 'b1', name: 'Vigor', desc: '+10% de vida máxima por nível.', max: 3, lvl: 1 },
        { id: 'b2', name: 'Pele de Ferro', desc: '+10% de defesa por nível.', max: 3, lvl: 3, req: 'b1' },
        { id: 'b3', name: 'Reflexos', desc: 'Esquiva recarrega 25% mais rápido; janela de bloqueio perfeito maior.', max: 2, lvl: 6, req: 'b2' },
        { id: 'b4', name: 'Segundo Fôlego', desc: 'Uma vez por fase, ao cair, levanta com 40% da vida.', max: 1, lvl: 10, req: 'b3' },
      ],
    },
    {
      name: 'Magia', color: '#b77aff', nodes: [
        { id: 'c1', name: 'Fluxo Arcano', desc: '+15% de mana máxima e +20% de regeneração por nível.', max: 3, lvl: 1 },
        { id: 'c2', name: 'Afinidade Elemental', desc: '+12% de dano elemental por nível.', max: 3, lvl: 3, req: 'c1' },
        { id: 'c3', name: 'Fusão', desc: 'Combinações: -20% de custo e +20% de dano por nível.', max: 2, lvl: 6, req: 'c2' },
        { id: 'c4', name: 'Despertar', desc: 'Ultimate carrega 35% mais rápido e causa +25% de dano.', max: 1, lvl: 10, req: 'c3' },
      ],
    },
  ];

  /** Atributos distribuíveis (3 pontos por nível). */
  DL.ATTRS = [
    { id: 'for', name: 'Força', desc: '+2 de ataque físico' },
    { id: 'vit', name: 'Vitalidade', desc: '+12 de vida máxima' },
    { id: 'def', name: 'Defesa', desc: '+1,8 de defesa' },
    { id: 'int', name: 'Inteligência', desc: '+2,2 de poder mágico, +6 de mana' },
    { id: 'agi', name: 'Agilidade', desc: '+1,2% de velocidade, +0,6% de crítico' },
  ];
})();
