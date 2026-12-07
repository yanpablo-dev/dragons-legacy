/* =========================================================================
 * Dados: as 8 regiões de Eldoria — paleta do cenário, inimigos, perigos,
 * iluminação, música, chefe, cristal e herói desbloqueado.
 * ========================================================================= */
(function () {
  DL.REGIONS = [
    {
      id: 1, name: 'Vila de Eldoria', sub: 'O início da jornada', theme: 'village', lvl: [1, 3], length: 170, pits: false,
      pool: [['aranha', 3], ['goblin', 3], ['cobra', 2], ['morcego', 2], ['esqueleto', 2]], elite: 0.04,
      boss: 'gorlak', music: 'village', bossMusic: 'boss', hazard: 'thorns', dark: 0, ambient: 'leaves',
      pal: { sky: ['#4a8ad8', '#a8d8f0', '#e8f0d0'], sun: '#fff4c0', clouds: '#ffffff', far: '#6a9ac0', mid: '#3e7a4a', fog: '#e0f0d8', accent: '#d86a4a',
        top: '#5abf4a', top2: '#3a8a3a', tuft: '#8ae070', dirt: '#8a5a3a', dirt2: '#6a422a', rock: '#8a8a94', plat: '#9a6a3a' },
    },
    {
      id: 2, name: 'Floresta Sombria', sub: 'Onde a luz não alcança', theme: 'forest', lvl: [4, 7], length: 200, pits: true,
      pool: [['aranha', 3], ['cobra', 2], ['goblin', 3], ['lobo', 2], ['aranha_gigante', 2], ['serpente', 1], ['morcego', 1]], elite: 0.06,
      boss: 'aranha_rainha', music: 'forest', bossMusic: 'boss', hazard: 'thorns', dark: 0.38, ambient: 'fireflies', crystal: 'terra', unlockHero: 'espadachim',
      pal: { sky: ['#0e1a22', '#1e3a3a', '#2a4a3a'], stars: true, far: '#16302e', mid: '#1a3a2a', fog: '#3a6a5a', accent: '#6ad0a0',
        top: '#2e6a3a', top2: '#1e4a2a', tuft: '#4a9a5a', dirt: '#3a2a22', dirt2: '#2a1e18', rock: '#4a4a52', plat: '#5a3a22', vein: '#6a3a6a' },
    },
    {
      id: 3, name: 'Montanhas dos Gigantes', sub: 'O trono de pedra dos trolls', theme: 'mountain', lvl: [8, 11], length: 200, pits: true,
      pool: [['troll', 3], ['orc', 3], ['ciclope', 1], ['golem', 1], ['morcego', 2], ['lobo', 1]], elite: 0.07,
      boss: 'rei_troll', music: 'field', bossMusic: 'boss', hazard: 'spikes', dark: 0, ambient: 'wind', crystal: 'ar',
      pal: { sky: ['#3a3a6a', '#d88a6a', '#f0c090'], sun: '#ffd0a0', clouds: '#f0c0b0', far: '#5a5070', mid: '#4a4a5a', fog: '#c0a0a0', accent: '#a8743c', snowcaps: '#e8e8f4',
        top: '#7a8a5a', top2: '#5a6a4a', dirt: '#6a5a4a', dirt2: '#5a4a3a', rock: '#8a8478', plat: '#6a6458' },
    },
    {
      id: 4, name: 'Cavernas de Fogo', sub: 'O coração ardente de Eldoria', theme: 'cave', lvl: [12, 15], length: 200, pits: true,
      pool: [['golem_lava', 2], ['dragao_menor', 2], ['esqueleto', 2], ['orc', 2], ['morcego', 2], ['aranha_gigante', 1]], elite: 0.08,
      boss: 'dragao_fogo', music: 'cave', bossMusic: 'boss', hazard: 'lava', dark: 0.62, ambient: 'embers', crystal: 'fogo', unlockHero: 'domador',
      pal: { sky: ['#1a0806', '#3a1008', '#5a1a08'], glowSky: '#ff4a1a', far: '#2a0e0a', mid: '#3a1610', fog: '#ff5a1a', accent: '#ff6a1a',
        top: '#4a2a22', top2: '#ff6a1a', dirt: '#3a1e18', dirt2: '#2a1410', rock: '#5a4440', plat: '#4a3430', vein: '#ff7a1a', platTop: '#6a3a2a' },
    },
    {
      id: 5, name: 'Reino Congelado', sub: 'O silêncio do inverno eterno', theme: 'frozen', lvl: [16, 19], length: 210, pits: true, ice: true,
      pool: [['lobo_gelo', 3], ['golem_gelo', 2], ['dragao_menor_gelo', 2], ['morcego_gelo', 2], ['troll', 2]], elite: 0.09,
      boss: 'dragao_gelo', music: 'snow', bossMusic: 'boss', hazard: 'ice', dark: 0.1, ambient: 'snow', crystal: 'luz',
      pal: { sky: ['#0a1430', '#2a4a7a', '#8ab0d0'], stars: true, aurora: true, far: '#4a6a90', mid: '#6a8ab0', fog: '#e0f0ff', accent: '#bff4ff', snowcaps: '#ffffff',
        top: '#eef6ff', top2: '#bcd8f0', tuft: '#ffffff', dirt: '#5a7a9a', dirt2: '#4a6a8a', rock: '#9ac0e0', plat: '#8ab0d0', platTop: '#ffffff' },
    },
    {
      id: 6, name: 'Castelo das Trevas', sub: 'A fortaleza dos generais sombrios', theme: 'castle', lvl: [20, 23], length: 210, pits: true,
      pool: [['cavaleiro_trevas', 3], ['mago_mal', 2], ['esqueleto', 3], ['morcego', 2], ['lobo', 1]], elite: 0.1,
      boss: 'mago_supremo', music: 'castle', bossMusic: 'boss', hazard: 'spikes', dark: 0.5, ambient: 'ash', crystal: 'raio', unlockHero: 'paladino',
      pal: { sky: ['#0a0614', '#2a1030', '#4a1a3a'], stars: true, moon: '#f0e0d0', far: '#1a1024', mid: '#221830', fog: '#4a2a5a', accent: '#8a3cff',
        top: '#5a5468', top2: '#3a3448', dirt: '#3a3444', dirt2: '#2e2838', rock: '#5a5468', plat: '#4a4458', vein: '#2a2434' },
    },
    {
      id: 7, name: 'Abismo Esquecido', sub: 'Onde dormem as criaturas lendárias', theme: 'abyss', lvl: [24, 27], length: 220, pits: true,
      pool: [['ciclope', 2], ['troll_gigante', 2], ['cavaleiro_trevas', 2], ['dragao_menor_trevas', 2], ['golem_ancestral', 1], ['mago_mal', 1]], elite: 0.12,
      boss: 'ciclope_ancestral', music: 'abyss', bossMusic: 'boss', hazard: 'void', dark: 0.55, ambient: 'motes', crystal: 'trevas',
      pal: { sky: ['#05020a', '#140a24', '#24103a'], stars: true, far: '#0e0618', mid: '#1e1030', fog: '#5a2a8a', accent: '#c04cff',
        top: '#3a2a4a', top2: '#8a3cff', dirt: '#24182e', dirt2: '#1a1022', rock: '#3a2e44', plat: '#2e2438', vein: '#8a3cff', platTop: '#4a3a5a' },
    },
    {
      id: 8, name: 'Covil de Maldrak', sub: 'O fim de todos os mundos', theme: 'lair', lvl: [28, 30], length: 160, pits: true,
      pool: [['cavaleiro_trevas', 2], ['dragao_menor_trevas', 2], ['golem_lava', 1], ['troll_gigante', 1], ['mago_mal', 2], ['ciclope', 1]], elite: 0.15,
      boss: 'maldrak', music: 'castle', bossMusic: 'final', hazard: 'lava', dark: 0.45, ambient: 'embers',
      pal: { sky: ['#0a0204', '#2a0608', '#5a0a0a'], glowSky: '#ff2a0a', far: '#1a0608', mid: '#240a0c', fog: '#8a1a0a', accent: '#ff2a1a',
        top: '#3a1a1a', top2: '#8a1a1a', dirt: '#24100e', dirt2: '#1a0a08', rock: '#3a2424', plat: '#2a1414', vein: '#ff3a1a', platTop: '#4a2020' },
    },
  ];
  DL.region = (id) => DL.REGIONS[id - 1];
})();
