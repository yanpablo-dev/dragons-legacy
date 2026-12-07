/* =========================================================================
 * Dados: raridades, equipamentos, runas, poções e geração de saque.
 * ========================================================================= */
(function () {
  const U = DL.U;
  DL.RARITY = [
    { name: 'Comum', color: '#c8c8c8', mult: 1.0, aff: 0, w: 60 },
    { name: 'Incomum', color: '#5ad65a', mult: 1.22, aff: 1, w: 26 },
    { name: 'Raro', color: '#4aa3ff', mult: 1.48, aff: 2, w: 10 },
    { name: 'Épico', color: '#b866ff', mult: 1.8, aff: 3, w: 3.2 },
    { name: 'Lendário', color: '#ffa53a', mult: 2.2, aff: 3, w: 0.7 },
    { name: 'Mítico', color: '#ff3a6a', mult: 2.7, aff: 4, w: 0.1 },
  ];
  DL.SLOTS = [
    { id: 'arma', name: 'Arma' },
    { id: 'armadura', name: 'Armadura' },
    { id: 'runa', name: 'Runa' },
    { id: 'amuleto', name: 'Amuleto' },
  ];
  DL.STAT_NAMES = {
    atk: 'Ataque', mag: 'Poder Mágico', def: 'Defesa', hp: 'Vida', mp: 'Mana', crit: 'Crítico', critDmg: 'Dano Crítico',
    spd: 'Velocidade', mpRegen: 'Regen. de Mana', elem: 'Dano Elemental', raio: 'Dano de Raio', fogo: 'Dano de Fogo',
    terra: 'Dano de Terra', ar: 'Dano de Ar', luz: 'Dano de Luz', trevas: 'Dano de Trevas',
  };
  const PCT = new Set(['crit', 'critDmg', 'spd', 'elem', 'raio', 'fogo', 'terra', 'ar', 'luz', 'trevas']);
  DL.fmtStat = (k, v) => (PCT.has(k) ? '+' + Math.round(v * 100) + '%' : '+' + Math.round(v));

  const WEAPON_NAMES = {
    cavaleiro: ['Espada', ['Espada Gasta', 'Espada Afiada', 'Espada do Guardião', 'Espada Rúnica'], 'Lâmina do Alvorecer', 'Presa de Maldrak'],
    arqueira: ['Arco', ['Arco Simples', 'Arco Reforçado', 'Arco do Caçador', 'Arco Rúnico'], 'Arco de Sylvaris', 'Arco da Aurora Sombria'],
    mago: ['Cajado', ['Cajado de Carvalho', 'Cajado Encantado', 'Cajado do Sábio', 'Cajado Rúnico'], 'Cajado do Arquimago Eldrin', 'Cetro dos Seis Cristais'],
    espadachim: ['Katana', ['Katana Gasta', 'Katana Afiada', 'Katana do Mestre', 'Katana Rúnica'], 'Trovão Silente', 'Lâmina do Fim dos Tempos'],
    domador: ['Lança', ['Lança Simples', 'Lança Reforçada', 'Lança do Domador', 'Lança Rúnica'], 'Lança Escama-Rubra', 'Lança do Dragão Primordial'],
    paladino: ['Martelo', ['Martelo Gasto', 'Martelo Abençoado', 'Martelo do Templo', 'Martelo Rúnico'], 'Martelo da Aurora Eterna', 'Martelo do Juízo Final'],
  };
  const ARMOR = [['Gibão de Couro', 'Cota de Malha', 'Peitoral do Cavaleiro', 'Armadura Rúnica'], 'Armadura do Dragão Branco', 'Égide de Eldoria'];
  const AMULET = [['Colar Simples', 'Talismã', 'Amuleto do Viajante', 'Amuleto Rúnico'], 'Coração de Eldoria', 'Olho de Maldrak'];

  const AFFIX = ['atk', 'mag', 'def', 'hp', 'mp', 'crit', 'critDmg', 'spd', 'mpRegen', 'elem'];
  function affixValue(k, lvl, m) {
    switch (k) {
      case 'atk': return (2 + lvl * 0.9) * m;
      case 'mag': return (2 + lvl * 1.0) * m;
      case 'def': return (1.5 + lvl * 0.7) * m;
      case 'hp': return (8 + lvl * 4.5) * m;
      case 'mp': return (6 + lvl * 2) * m;
      case 'crit': return Math.min(0.12, 0.02 * m);
      case 'critDmg': return Math.min(0.5, 0.08 * m);
      case 'spd': return Math.min(0.12, 0.025 * m);
      case 'mpRegen': return (0.5 + lvl * 0.06) * m;
      case 'elem': return Math.min(0.4, 0.05 * m);
    }
    return 0;
  }

  /** Sorteia a raridade; bonus>0 desloca as chances para cima. */
  DL.rollRarity = function (bonus = 0) {
    const list = DL.RARITY.map((r, i) => [i, r.w * Math.pow(1 + bonus, i)]);
    return U.weighted(list);
  };

  /**
   * Gera um item.
   * opts: {lvl, rarity, type, cls (herói), bonus}
   */
  DL.makeItem = function (opts = {}) {
    const lvl = Math.max(1, Math.round(opts.lvl || 1));
    const rarity = opts.rarity !== undefined ? opts.rarity : DL.rollRarity(opts.bonus || 0);
    const R = DL.RARITY[rarity];
    const type = opts.type || U.weighted([['arma', 36], ['armadura', 30], ['runa', 18], ['amuleto', 16]]);
    const it = { uid: U.uid(), type, rarity, lvl, stats: {}, name: '', icon: 'sword' };
    const m = R.mult * U.rand(0.92, 1.08);
    const tier = Math.min(3, Math.max(0, rarity));
    if (type === 'arma') {
      const cls = opts.cls || U.choice(DL.HERO_ORDER);
      const H = DL.HEROES[cls];
      const N = WEAPON_NAMES[cls];
      it.cls = cls;
      it.icon = H.icon;
      it.name = rarity === 5 ? N[3] : rarity === 4 ? N[2] : N[1][tier];
      if (H.style === 'caster') it.stats.mag = (5 + lvl * 2.4) * m;
      else it.stats.atk = (4 + lvl * 2.1) * m;
    } else if (type === 'armadura') {
      it.icon = 'armadura';
      it.name = rarity === 5 ? ARMOR[2] : rarity === 4 ? ARMOR[1] : ARMOR[0][tier];
      it.stats.def = (3 + lvl * 1.3) * m;
      it.stats.hp = (10 + lvl * 5) * m;
    } else if (type === 'runa') {
      const el = opts.el || U.choice(DL.ELEMENTS);
      it.icon = 'runa';
      it.el = el;
      it.name = (rarity >= 4 ? 'Runa Ancestral de ' : rarity >= 2 ? 'Runa Maior de ' : 'Runa de ') + DL.ELEM[el].name;
      it.stats[el] = Math.min(0.9, (0.08 + lvl * 0.006) * m);
      it.stats.mag = (2 + lvl * 0.8) * m;
    } else {
      it.icon = 'amuleto';
      it.name = rarity === 5 ? AMULET[2] : rarity === 4 ? AMULET[1] : AMULET[0][tier];
      it.stats.crit = Math.min(0.15, 0.025 * m);
      it.stats.mp = (8 + lvl * 2.5) * m;
    }
    // afixos extras
    const pool = AFFIX.filter((k) => !(k in it.stats));
    for (let a = 0; a < R.aff; a++) {
      const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (!k) break;
      it.stats[k] = affixValue(k, lvl, R.mult * 0.6);
    }
    for (const k in it.stats) if (!PCT.has(k) && k !== 'mpRegen') it.stats[k] = Math.round(it.stats[k]);
    it.value = Math.round(lvl * 4 * Math.pow(rarity + 1, 2.2));
    return it;
  };

  DL.POTIONS = {
    vida: { name: 'Poção de Vida', icon: 'pocao_vida', desc: 'Recupera 45% da vida.', price: 30 },
    mana: { name: 'Poção de Mana', icon: 'pocao_mana', desc: 'Recupera 60% da mana.', price: 25 },
    elixir: { name: 'Elixir Real', icon: 'elixir', desc: 'Recupera toda a vida e mana e carrega o Ultimate.', price: 140 },
  };
})();
