/* =========================================================================
 * Jogo: progressão — perfil do jogador, atributos derivados, XP/níveis,
 * árvore de habilidades, inventário/equipamentos, cristais e heróis.
 * ========================================================================= */
(function () {
  const U = DL.U;
  const Prog = (DL.Prog = {});
  const MAX_LVL = 40;
  Prog.INV_MAX = 48;

  Prog.newHeroRec = (id, unlocked) => ({
    unlocked, lvl: 1, xp: 0, ap: 0, sp: 0,
    attrs: { for: 0, vit: 0, def: 0, int: 0, agi: 0 },
    skills: {}, equip: { arma: null, escudo: null, armadura: null, capacete: null, botas: null, anel: null, amuleto: null, runa: null },
  });

  /** Cria um perfil novo (novo jogo). */
  Prog.newProfile = function (startHero) {
    const p = {
      v: 1, created: Date.now(), active: startHero, heroes: {}, inv: [], gold: 40,
      potions: { vida: 3, mana: 2, elixir: 0 }, elements: ['raio', 'fogo', 'terra'], crystals: {},
      regions: {}, region: 1, stats: { kills: 0, deaths: 0, time: 0, bosses: 0, chests: 0, secrets: 0, executions: 0, bestRank: 0, secretBosses: 0 }, flags: {}, finished: false,
      // expansão
      divine: null, mats: { frag: 0, ess: 0 }, quests: {}, story: {}, ngp: 0, legacy: [], titles: [], secretBosses: {}, eventsSeen: 0,
    };
    for (const id of DL.HERO_ORDER) {
      const H = DL.HEROES[id];
      p.heroes[id] = Prog.newHeroRec(id, !!H.unlock.start);
      if (H.unlock.start) p.heroes[id].equip.arma = DL.makeItem({ lvl: 1, rarity: 0, type: 'arma', cls: id });
    }
    p.heroes[startHero].unlocked = true;
    for (const R of DL.REGIONS) p.regions[R.id] = Prog.newRegionRec(R.id === 1);
    return p;
  };

  Prog.newRegionRec = (unlocked) => ({ unlocked, done: false, chests: [], secret: false, kills: 0, visited: false, found: [], noHitBoss: false });
  /** Completa campos que versões antigas do save não tinham. */
  Prog.migrate = function (p) {
    for (const id of DL.HERO_ORDER) {
      const h = p.heroes[id];
      if (!h) continue;
      for (const sl of DL.SLOTS) if (h.equip[sl.id] === undefined) h.equip[sl.id] = null;
    }
    for (const k in p.regions) { const r = p.regions[k]; if (!r.found) r.found = []; }
    if (!p.mats) p.mats = { frag: 0, ess: 0 };
    for (const k of ['secrets', 'executions', 'bestRank', 'secretBosses']) if (p.stats[k] === undefined) p.stats[k] = 0;
    if (p.divine && DL.Divine) DL.Divine.migrate(p.divine);
    return p;
  };
  Prog.P = () => DL.profile;
  Prog.hero = (id) => DL.profile.heroes[id || DL.profile.active];
  Prog.rank = (id, node) => (Prog.hero(id).skills[node] || 0);
  Prog.xpNext = (L) => Math.round(30 * Math.pow(L, 1.55) + 25);

  /** Atributos finais do herói (base + nível + pontos + equipamentos + habilidades). */
  Prog.stats = function (id) {
    id = id || DL.profile.active;
    const H = DL.HEROES[id], h = Prog.hero(id), L = h.lvl, a = h.attrs, b = H.base, gr = H.growth;
    const eq = {};
    for (const s in h.equip) {
      const it = h.equip[s];
      if (!it) continue;
      for (const k in it.stats) eq[k] = (eq[k] || 0) + it.stats[k];
    }
    const r = (n) => h.skills[n] || 0;
    const mastery = r('a4') > 0;
    const dv = DL.Divine ? DL.Divine.mods(id) : null;
    const dm = (k, d = 0) => (dv && dv[k] !== undefined ? dv[k] : d);
    const ngHp = 1 + 0.05 * (DL.profile.ngp || 0);
    const st = {
      maxHp: Math.round((b.hp + gr.hp * (L - 1) + a.vit * 12 + (eq.hp || 0)) * (1 + 0.1 * r('b1')) * (1 + dm('hpPct')) * ngHp),
      maxMp: Math.round((b.mp + gr.mp * (L - 1) + a.int * 6 + (eq.mp || 0)) * (1 + 0.15 * r('c1'))),
      str: (b.str + gr.str * (L - 1) + a.for * 2 + (eq.atk || 0)) * (1 + 0.08 * r('a1')) * (1 + dm('atkPct')),
      mag: (b.mag + gr.mag * (L - 1) + a.int * 2.2 + (eq.mag || 0)) * (1 + dm('magPct')),
      def: (b.def + gr.def * (L - 1) + a.def * 1.8 + (eq.def || 0)) * (1 + 0.1 * r('b2')) * (1 + dm('defPct')),
      spd: Math.min(1.9, b.spd * (1 + a.agi * 0.012 + (eq.spd || 0) + dm('spd'))),
      crit: Math.min(0.6, b.crit + a.agi * 0.006 + (eq.crit || 0) + 0.04 * r('a2') + (mastery && id === 'arqueira' ? 0.1 : 0) + dm('crit')),
      critDmg: 1.6 + (eq.critDmg || 0) + dm('critDmg'),
      hpRegen: (eq.regen || 0) + dm('regenFlat'),
      res: Math.min(0.75, (eq.res || 0) + dm('res')),
      parryBonus: dm('parry'),
      mpRegen: (2.5 + a.int * 0.15 + (eq.mpRegen || 0)) * (1 + 0.2 * r('c1')),
      elem: {},
      specialMult: 1 + 0.25 * r('a3'), specialCost: 1 - 0.15 * r('a3'),
      dodgeCd: 0.6 * (1 - 0.25 * r('b3')) * (1 - dm('dodgeCd')), parryWin: 0.16 + 0.06 * r('b3') + dm('parry'), secondWind: r('b4') > 0,
      comboCost: 1 - 0.2 * r('c3'), comboMult: 1 + 0.2 * r('c3'),
      ultRate: 1 + 0.35 * r('c4'), ultMult: 1 + 0.25 * r('c4'),
      mastery, atkSpeed: mastery && id === 'espadachim' ? 1.2 : 1, spellCost: mastery && id === 'mago' ? 0.75 : 1,
      pierce: mastery && id === 'arqueira' ? 1 : 0, petMult: mastery && id === 'domador' ? 1.6 : 1, regen: (mastery && id === 'paladino' ? 0.015 : 0) + dm('regenPct'),
      extraJumps: dm('jumps'), goldMult: 1 + dm('gold'), healMult: 1 + dm('heal'),
    };
    for (const el of DL.ELEMENTS) {
      st.elem[el] = 1 + (eq.elem || 0) + 0.12 * r('c2') + (eq[el] || 0) + (DL.profile.crystals[el] ? 0.25 : 0) + (H.affinity === el ? 0.15 : 0) + dm(el);
    }
    // efeitos especiais de equipamentos divinos equipados
    st.itemFx = {};
    for (const s in h.equip) { const it = h.equip[s]; if (it && it.fx) st.itemFx[it.fx] = it.divine; }
    return st;
  };

  /** Concede XP: herói ativo recebe 100%, os demais desbloqueados 50%. Retorna níveis ganhos. */
  Prog.addXP = function (amount) {
    const p = DL.profile;
    let gained = 0;
    for (const id of DL.HERO_ORDER) {
      const h = p.heroes[id];
      if (!h.unlocked) continue;
      const amt = id === p.active ? amount : amount * 0.5;
      h.xp += amt;
      while (h.lvl < MAX_LVL && h.xp >= Prog.xpNext(h.lvl)) {
        h.xp -= Prog.xpNext(h.lvl);
        h.lvl++;
        h.ap += 3;
        h.sp += 1;
        if (id === p.active) gained++;
      }
      if (h.lvl >= MAX_LVL) h.xp = 0;
    }
    return gained;
  };

  Prog.addAttr = function (id, attr) {
    const h = Prog.hero(id);
    if (h.ap <= 0) return false;
    h.attrs[attr]++;
    h.ap--;
    return true;
  };

  Prog.nodeInfo = function (id, node) {
    for (const br of DL.SKILLTREE) for (const n of br.nodes) if (n.id === node) {
      if (n.mastery) return Object.assign({}, n, { name: DL.HEROES[id].mastery.name, desc: DL.HEROES[id].mastery.desc });
      return n;
    }
    return null;
  };
  /** Retorna null se pode aprender, ou o motivo. */
  Prog.cantLearn = function (id, node) {
    const h = Prog.hero(id), n = Prog.nodeInfo(id, node);
    if ((h.skills[node] || 0) >= n.max) return 'Nível máximo';
    if (h.sp <= 0) return 'Sem pontos de habilidade';
    if (h.lvl < n.lvl) return 'Requer nível ' + n.lvl;
    if (n.req && !(h.skills[n.req] > 0)) return 'Requer ' + Prog.nodeInfo(id, n.req).name;
    return null;
  };
  Prog.learn = function (id, node) {
    if (Prog.cantLearn(id, node)) return false;
    const h = Prog.hero(id);
    h.skills[node] = (h.skills[node] || 0) + 1;
    h.sp--;
    if (DL.Save.autosave) DL.Save.autosave('Habilidade aprendida');
    return true;
  };

  // ---- Inventário ---------------------------------------------------------------
  Prog.addItem = function (it) {
    const p = DL.profile;
    if (p.inv.length >= Prog.INV_MAX) return false;
    p.inv.push(it);
    return true;
  };
  Prog.canEquip = (id, it) => it.type !== 'arma' || !it.cls || it.cls === id;
  Prog.equip = function (id, it) {
    if (!Prog.canEquip(id, it)) return false;
    const p = DL.profile, h = Prog.hero(id);
    const idx = p.inv.indexOf(it);
    if (idx < 0) return false;
    p.inv.splice(idx, 1);
    const old = h.equip[it.type];
    h.equip[it.type] = it;
    if (old) p.inv.splice(idx, 0, old);
    return true;
  };
  Prog.unequip = function (id, slot) {
    const p = DL.profile, h = Prog.hero(id);
    if (!h.equip[slot] || p.inv.length >= Prog.INV_MAX) return false;
    p.inv.push(h.equip[slot]);
    h.equip[slot] = null;
    return true;
  };
  Prog.sell = function (it) {
    const p = DL.profile;
    const idx = p.inv.indexOf(it);
    if (idx < 0) return 0;
    p.inv.splice(idx, 1);
    p.gold += it.value;
    return it.value;
  };
  /** Pontuação simples para comparar itens (setas verdes/vermelhas). */
  Prog.itemScore = function (it) {
    if (!it) return 0;
    const s = it.stats;
    let v = 0;
    for (const k in s) {
      const w = { atk: 3, mag: 3, def: 2.5, hp: 0.4, mp: 0.4, crit: 120, critDmg: 40, spd: 120, mpRegen: 4, elem: 90, regen: 6, res: 110 }[k] || 70;
      v += s[k] * w;
    }
    return v;
  };

  Prog.hasElement = (el) => DL.profile.elements.includes(el);
  Prog.unlockHero = function (id) {
    const h = DL.profile.heroes[id];
    if (h.unlocked) return false;
    h.unlocked = true;
    // novo herói chega no nível médio do grupo e com arma inicial
    let sum = 0, n = 0;
    for (const k of DL.HERO_ORDER) if (DL.profile.heroes[k].unlocked && k !== id) { sum += DL.profile.heroes[k].lvl; n++; }
    const target = Math.max(1, Math.round(sum / Math.max(1, n)) - 1);
    while (h.lvl < target) { h.lvl++; h.ap += 3; h.sp += 1; }
    h.equip.arma = DL.makeItem({ lvl: h.lvl, rarity: 2, type: 'arma', cls: id });
    return true;
  };
  /** Purifica um cristal: fortalece o elemento ou ensina a magia nova. */
  Prog.purifyCrystal = function (el) {
    const p = DL.profile;
    p.crystals[el] = true;
    if (!p.elements.includes(el)) p.elements.push(el);
  };
  Prog.unlockedHeroes = () => DL.HERO_ORDER.filter((id) => DL.profile.heroes[id].unlocked);
})();
