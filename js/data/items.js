/* =========================================================================
 * Dados: raridades, equipamentos (armas, escudos, armaduras, capacetes,
 * botas, anéis, amuletos e runas), poções, geração de saque, loja,
 * forja (fabricar, melhorar e desmontar) e materiais.
 * Os equipamentos divinos de cada deus ficam em data/pantheon.js.
 * ========================================================================= */
(function () {
  const U = DL.U;
  DL.RARITY = [
    { name: 'Comum', color: '#c8c8c8', mult: 1.0, aff: 0, w: 60 },
    { name: 'Incomum', color: '#5ad65a', mult: 1.22, aff: 1, w: 26 },
    { name: 'Raro', color: '#4aa3ff', mult: 1.48, aff: 2, w: 10 },
    { name: 'Épico', color: '#b866ff', mult: 1.8, aff: 3, w: 3.2 },
    { name: 'Lendário', color: '#ffa53a', mult: 2.2, aff: 3, w: 0.7 },
    { name: 'Divino', color: '#5af0ff', mult: 2.7, aff: 4, w: 0.1 },
  ];
  DL.SLOTS = [
    { id: 'arma', name: 'Arma' },
    { id: 'escudo', name: 'Escudo' },
    { id: 'armadura', name: 'Armadura' },
    { id: 'capacete', name: 'Capacete' },
    { id: 'botas', name: 'Botas' },
    { id: 'anel', name: 'Anel' },
    { id: 'amuleto', name: 'Amuleto' },
    { id: 'runa', name: 'Runa' },
  ];
  DL.STAT_NAMES = {
    atk: 'Dano', mag: 'Poder Mágico', def: 'Defesa', hp: 'Vida', mp: 'Mana', crit: 'Chance Crítica', critDmg: 'Dano Crítico',
    spd: 'Velocidade', mpRegen: 'Regen. de Mana', regen: 'Regeneração', res: 'Resistência Elemental', elem: 'Dano Elemental',
    raio: 'Dano de Raio', fogo: 'Dano de Fogo', terra: 'Dano de Terra', ar: 'Dano de Ar', luz: 'Dano de Luz', trevas: 'Dano de Trevas',
  };
  const PCT = new Set(['crit', 'critDmg', 'spd', 'elem', 'res', 'raio', 'fogo', 'terra', 'ar', 'luz', 'trevas']);
  DL.fmtStat = (k, v) => (PCT.has(k) ? '+' + Math.round(v * 100) + '%' : k === 'regen' ? '+' + v.toFixed(1) + '/s' : '+' + Math.round(v));

  const WEAPON_NAMES = {
    cavaleiro: ['Espada', ['Espada Gasta', 'Espada Afiada', 'Espada do Guardião', 'Espada Rúnica'], 'Lâmina do Alvorecer', 'Presa de Maldrak'],
    arqueira: ['Arco', ['Arco Simples', 'Arco Reforçado', 'Arco do Caçador', 'Arco Rúnico'], 'Arco de Sylvaris', 'Arco da Aurora Sombria'],
    mago: ['Cajado', ['Cajado de Carvalho', 'Cajado Encantado', 'Cajado do Sábio', 'Cajado Rúnico'], 'Cajado do Arquimago Eldrin', 'Cetro dos Seis Cristais'],
    espadachim: ['Katana', ['Katana Gasta', 'Katana Afiada', 'Katana do Mestre', 'Katana Rúnica'], 'Trovão Silente', 'Lâmina do Fim dos Tempos'],
    domador: ['Lança', ['Lança Simples', 'Lança Reforçada', 'Lança do Domador', 'Lança Rúnica'], 'Lança Escama-Rubra', 'Lança do Dragão Primordial'],
    paladino: ['Martelo', ['Martelo Gasto', 'Martelo Abençoado', 'Martelo do Templo', 'Martelo Rúnico'], 'Martelo da Aurora Eterna', 'Martelo do Juízo Final'],
  };
  /** Nomes por tipo: [comum..épico], lendário, divino. */
  const NAMES = {
    armadura: [['Gibão de Couro', 'Cota de Malha', 'Peitoral do Cavaleiro', 'Armadura Rúnica'], 'Armadura do Dragão Branco', 'Égide de Eldoria'],
    amuleto: [['Colar Simples', 'Talismã', 'Amuleto do Viajante', 'Amuleto Rúnico'], 'Coração de Eldoria', 'Olho de Maldrak'],
    escudo: [['Broquel de Madeira', 'Escudo de Ferro', 'Escudo do Bastião', 'Escudo Rúnico'], 'Muralha de Thalor', 'Escudo do Primeiro Cristal'],
    capacete: [['Capuz de Couro', 'Elmo de Ferro', 'Elmo do Vigia', 'Elmo Rúnico'], 'Coroa dos Reis Antigos', 'Diadema Estelar'],
    botas: [['Botas de Couro', 'Grevas de Ferro', 'Botas do Batedor', 'Botas Rúnicas'], 'Passos do Vento Norte', 'Sandálias Celestes'],
    anel: [['Anel de Cobre', 'Anel de Prata', 'Anel do Duelista', 'Anel Rúnico'], 'Selo dos Seis Reinos', 'Anel do Infinito'],
  };
  DL.ITEM_ICON = { armadura: 'armadura', amuleto: 'amuleto', escudo: 'escudo', capacete: 'capacete', botas: 'botas', anel: 'anel', runa: 'runa' };

  const AFFIX = ['atk', 'mag', 'def', 'hp', 'mp', 'crit', 'critDmg', 'spd', 'mpRegen', 'elem', 'regen', 'res'];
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
      case 'regen': return (0.3 + lvl * 0.07) * m;
      case 'res': return Math.min(0.3, 0.04 * m);
    }
    return 0;
  }
  DL.affixValue = affixValue;
  DL.isPct = (k) => PCT.has(k);

  /** Sorteia a raridade; bonus>0 desloca as chances para cima. */
  DL.rollRarity = function (bonus = 0) {
    const ng = DL.profile && DL.profile.ngp ? DL.profile.ngp * 0.25 : 0;
    const list = DL.RARITY.map((r, i) => [i, r.w * Math.pow(1 + bonus + ng, i)]);
    return U.weighted(list);
  };
  DL.rollType = () => U.weighted([['arma', 28], ['armadura', 15], ['escudo', 9], ['capacete', 11], ['botas', 11], ['anel', 10], ['amuleto', 9], ['runa', 8]]);

  /**
   * Gera um item.
   * opts: {lvl, rarity, type, cls (herói), bonus, el}
   */
  DL.makeItem = function (opts = {}) {
    const lvl = Math.max(1, Math.round(opts.lvl || 1));
    const rarity = opts.rarity !== undefined ? opts.rarity : DL.rollRarity(opts.bonus || 0);
    const R = DL.RARITY[rarity];
    const type = opts.type || DL.rollType();
    const it = { uid: U.uid(), type, rarity, lvl, stats: {}, name: '', icon: 'sword', up: 0 };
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
    } else if (type === 'runa') {
      const el = opts.el || U.choice(DL.ELEMENTS);
      it.icon = 'runa';
      it.el = el;
      it.name = (rarity >= 4 ? 'Runa Ancestral de ' : rarity >= 2 ? 'Runa Maior de ' : 'Runa de ') + DL.ELEM[el].name;
      it.stats[el] = Math.min(0.9, (0.08 + lvl * 0.006) * m);
      it.stats.mag = (2 + lvl * 0.8) * m;
    } else {
      const N = NAMES[type];
      it.icon = DL.ITEM_ICON[type];
      it.name = rarity === 5 ? N[2] : rarity === 4 ? N[1] : N[0][tier];
      if (type === 'armadura') { it.stats.def = (3 + lvl * 1.3) * m; it.stats.hp = (10 + lvl * 5) * m; }
      else if (type === 'escudo') { it.stats.def = (2.5 + lvl * 1.1) * m; it.stats.res = Math.min(0.25, 0.03 * m); }
      else if (type === 'capacete') { it.stats.def = (1.5 + lvl * 0.7) * m; it.stats.hp = (6 + lvl * 3) * m; }
      else if (type === 'botas') { it.stats.spd = Math.min(0.14, 0.03 * m); it.stats.def = (1 + lvl * 0.5) * m; }
      else if (type === 'anel') { it.stats.crit = Math.min(0.12, 0.02 * m); it.stats.regen = (0.3 + lvl * 0.06) * m; }
      else { it.stats.crit = Math.min(0.15, 0.025 * m); it.stats.mp = (8 + lvl * 2.5) * m; }
    }
    // afixos extras
    const pool = AFFIX.filter((k) => !(k in it.stats));
    for (let a = 0; a < R.aff; a++) {
      const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (!k) break;
      it.stats[k] = affixValue(k, lvl, R.mult * 0.6);
    }
    DL.roundStats(it);
    it.value = Math.round(lvl * 4 * Math.pow(rarity + 1, 2.2));
    if (DL.profile && DL.profile.ngp && rarity >= 3 && Math.random() < 0.35) DL.ascendItem(it);
    return it;
  };
  DL.roundStats = function (it) {
    for (const k in it.stats) {
      if (PCT.has(k)) it.stats[k] = Math.round(it.stats[k] * 1000) / 1000;
      else if (k === 'mpRegen' || k === 'regen') it.stats[k] = Math.round(it.stats[k] * 10) / 10;
      else it.stats[k] = Math.round(it.stats[k]);
    }
  };
  /** Nova Jornada+: itens "Ascendidos" recebem um afixo extra. */
  DL.ascendItem = function (it) {
    if (it.ascended) return it;
    it.ascended = true;
    const pool = AFFIX.filter((k) => !(k in it.stats));
    const k = pool[Math.floor(Math.random() * pool.length)];
    if (k) it.stats[k] = affixValue(k, it.lvl, DL.RARITY[it.rarity].mult * 0.7);
    DL.roundStats(it);
    it.name = it.name + ' Ascendido';
    it.value = Math.round(it.value * 1.5);
    return it;
  };

  // ---- Forja: melhorar, desmontar e fabricar ------------------------------------------
  DL.MAX_UP = 10;
  /** Custo para melhorar o item de +n para +n+1. */
  DL.upgradeCost = function (it) {
    const n = it.up || 0;
    return { gold: Math.round((20 + it.lvl * 6) * (n + 1) * (1 + it.rarity * 0.5)), frag: 2 + n * 2 + it.rarity * 2, ess: n >= 7 ? n - 6 : 0 };
  };
  /** Aplica a melhoria (+8% nos atributos por nível). Não cobra: quem chama verifica e desconta. */
  DL.upgradeItem = function (it) {
    if ((it.up || 0) >= DL.MAX_UP) return false;
    it.up = (it.up || 0) + 1;
    for (const k in it.stats) it.stats[k] *= PCT.has(k) ? 1.05 : 1.08;
    DL.roundStats(it);
    it.value = Math.round(it.value * 1.12);
    return true;
  };
  DL.itemLabel = (it) => it.name + (it.up ? ' +' + it.up : '');
  /** Fragmentos recebidos ao desmontar. */
  DL.salvageValue = (it) => ({ frag: [1, 2, 4, 8, 15, 30][it.rarity] + Math.floor(it.lvl / 6) + (it.up || 0), ess: it.rarity >= 4 ? it.rarity - 3 : 0 });
  /** Receitas da forja: raridade alvo e custo. */
  DL.RECIPES = [
    { rarity: 2, frag: 25, gold: 120, ess: 0 },
    { rarity: 3, frag: 70, gold: 400, ess: 0 },
    { rarity: 4, frag: 160, gold: 1200, ess: 2 },
  ];

  // ---- Loja de equipamentos (estoque muda a cada visita) ----------------------------------
  DL.shopStock = function (lvl, n = 6, bonus = 0.6) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const it = DL.makeItem({ lvl, bonus, cls: Math.random() < 0.6 && DL.profile ? DL.profile.active : undefined });
      if (it.rarity > 4) it.rarity = 4;
      it.price = Math.round(it.value * 3.2 + 20);
      out.push(it);
    }
    return out;
  };

  DL.POTIONS = {
    vida: { name: 'Poção de Vida', icon: 'pocao_vida', desc: 'Recupera 45% da vida.', price: 30 },
    mana: { name: 'Poção de Mana', icon: 'pocao_mana', desc: 'Recupera 60% da mana.', price: 25 },
    elixir: { name: 'Elixir Real', icon: 'elixir', desc: 'Recupera toda a vida e mana e carrega o Ultimate.', price: 140 },
  };
})();
