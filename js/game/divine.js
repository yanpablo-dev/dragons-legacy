/* =========================================================================
 * Jogo: herança divina.
 * - Escolha permanente de um deus (salva imediatamente).
 * - Energia divina, Poder Divino (toque) e Ascensão (segurar com energia
 *   cheia, a partir do Grau 2).
 * - Relação (favor) que sobe com atitudes que o deus aprova; o deus
 *   comenta as ações, envia missões, aparece e concede recompensas.
 * - Árvore de evolução (Poder, Domínio, Essência) com pontos divinos
 *   conquistados em chefes, missões, segredos e provações.
 * - Efeitos especiais dos equipamentos divinos.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, C = DL.Combat, Sp = DL.Spells;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const D = (DL.Divine = { whisper: null, lastComment: -99, clock: 0 });

  // ---- Estado salvo -----------------------------------------------------------------------
  D.newState = (god) => ({
    god, favor: 0, rank: 1, pts: 1, spent: 0, nodes: {}, trials: [false, false, false, false],
    mission: null, missionsDone: 0, rewards: [], kills: 0, secondary: null, chosenAt: Date.now(),
  });
  D.migrate = function (d) {
    const f = D.newState(d.god);
    for (const k in f) if (d[k] === undefined) d[k] = f[k];
    return d;
  };
  D.state = () => (DL.profile && DL.profile.divine) || null;
  D.has = () => !!D.state();
  D.god = () => { const s = D.state(); return s ? DL.GODS[s.god] : null; };
  D.godId = () => { const s = D.state(); return s ? s.god : null; };
  D.rank = (n) => { const s = D.state(); return s ? s.nodes[n] || 0 : 0; };
  /** O jogador deveria escolher um deus agora? (já venceu o primeiro chefe) */
  D.needsChoice = () => !!DL.profile && !D.has() && (DL.profile.regions[1].done || DL.profile.stats.bosses > 0);

  /** Escolhe o deus (permanente). secondary: padroeiro secundário da Nova Jornada+. */
  D.choose = function (godId, secondary) {
    if (D.has() || !DL.GODS[godId]) return false;
    DL.profile.divine = D.newState(godId);
    if (secondary && secondary !== godId) DL.profile.divine.secondary = secondary;
    D.newMission();
    DL.Save.autosave('Divindade escolhida: ' + DL.GODS[godId].name);
    return true;
  };

  // ---- Modificadores de atributos (usados por Prog.stats) -----------------------------------
  D.mods = function (heroId) {
    const s = D.state(), out = {};
    const add = (k, v) => { out[k] = (out[k] || 0) + v; };
    if (s) {
      const G = DL.GODS[s.god];
      for (const k in G.passive.stats) add(k, G.passive.stats[k]);
      if (s.secondary && DL.GODS[s.secondary]) { const S2 = DL.GODS[s.secondary].passive.stats; for (const k in S2) add(k, S2[k] * 0.5); }
      if (s.god === 'hermes') { add('dodgeCd', 0.25); add('gold', 0.15); }
      if (s.god === 'demeter') add('heal', 0.25);
      const r = (n) => s.nodes[n] || 0;
      add('hpPct', 0.08 * r('e1'));
      add('defPct', 0.08 * r('e1'));
      add('regenPct', 0.004 * r('e2'));
    }
    // legado de campanhas anteriores (Nova Jornada+)
    const leg = (DL.profile && DL.profile.legacy) || [];
    if (leg.length) { add('atkPct', 0.03 * leg.length); add('magPct', 0.03 * leg.length); add('hpPct', 0.03 * leg.length); }
    // equipamentos divinos com bônus passivos
    const h = DL.profile && DL.profile.heroes[heroId];
    if (h) for (const sl in h.equip) {
      const it = h.equip[sl];
      if (!it || !it.fx) continue;
      if (it.fx === 'aegis') add('parry', 0.08);
      if (it.fx === 'infinite') { add('jumps', 1); add('dodgeCd', 0.4); }
      if (it.fx === 'moonmark') add('critDmg', 0.1);
    }
    if (out.dodgeCd) out.dodgeCd = Math.min(0.7, out.dodgeCd);
    return out;
  };

  // ---- Árvore de evolução ------------------------------------------------------------------
  D.findNode = function (id) {
    for (let pi = 0; pi < DL.DIVINE_TREE.length; pi++) {
      const path = DL.DIVINE_TREE[pi];
      for (let ti = 0; ti < path.tiers.length; ti++) for (const n of path.tiers[ti]) if (n.id === id) return { node: n, path, tier: ti };
    }
    return null;
  };
  /** null se pode aprender; senão o motivo. */
  D.cantLearn = function (id) {
    const s = D.state();
    if (!s) return 'Escolha uma divindade primeiro';
    const f = D.findNode(id);
    if (!f) return 'Desconhecido';
    const cur = s.nodes[id] || 0;
    if (cur >= f.node.max) return 'Nível máximo';
    if (f.node.excl && (s.nodes[f.node.excl] || 0) > 0) return 'Caminho exclusivo já escolhido';
    if (s.rank < f.tier + 1) return 'Requer Grau Divino ' + (f.tier + 1) + ' (conclua provações)';
    if (f.tier > 0) {
      const prev = f.path.tiers[f.tier - 1];
      if (!prev.some((n) => (s.nodes[n.id] || 0) > 0)) return 'Requer o nível anterior de ' + f.path.name;
    }
    if (s.pts <= 0) return 'Sem pontos divinos';
    return null;
  };
  D.learn = function (id) {
    if (D.cantLearn(id)) return false;
    const s = D.state();
    s.nodes[id] = (s.nodes[id] || 0) + 1;
    s.pts--; s.spent++;
    DL.Save.autosave('Evolução divina desbloqueada');
    return true;
  };
  D.addPoints = function (n, why) {
    const s = D.state();
    if (!s) return;
    s.pts += n;
    DL.UI.toast('+' + n + ' ponto' + (n > 1 ? 's' : '') + ' divino' + (n > 1 ? 's' : '') + (why ? ' — ' + why : ''), '#5af0ff');
  };

  // ---- Relação (favor), comentários e recompensas de fidelidade -------------------------------
  const FAVOR_REWARDS = [
    { at: 20, id: 'bencao', text: 'Bênção: +1 ponto divino e 2 Elixires' },
    { at: 45, id: 'arma', text: 'Fidelidade: o equipamento divino exclusivo' },
    { at: 70, id: 'titulo', text: 'Título "Escolhido" e 3 Essências Divinas' },
    { at: 100, id: 'devoto', text: 'Devoção máxima: +2 pontos divinos' },
  ];
  D.FAVOR_REWARDS = FAVOR_REWARDS;
  D.addFavor = function (n) {
    const s = D.state();
    if (!s || !n) return;
    s.favor = U.clamp(s.favor + n, 0, 120);
    for (const R of FAVOR_REWARDS) if (s.favor >= R.at && !s.rewards.includes(R.id)) D.grantReward(R);
  };
  D.grantReward = function (R) {
    const s = D.state(), p = DL.profile, G = D.god();
    s.rewards.push(R.id);
    if (R.id === 'bencao') { s.pts += 1; p.potions.elixir += 2; }
    if (R.id === 'arma') {
      const lvl = DL.Prog.hero().lvl;
      const it = DL.makeDivineItem(s.god, lvl);
      if (!DL.Prog.addItem(it)) p.inv[p.inv.length - 1] = it;
    }
    if (R.id === 'titulo') { if (!p.titles.includes('Escolhido de ' + G.name)) p.titles.push('Escolhido de ' + G.name); p.mats.ess += 3; }
    if (R.id === 'devoto') s.pts += 2;
    D.pending = { lines: [{ name: G.name, text: R.id === 'arma' ? 'Sua lealdade merece uma arma à altura. Tome: ' + G.item.name + '. Equipe-a no inventário.' : G.lines.praise[0] + ' ' + R.text + '.', npc: 'deus_' + s.god, col: G.color }] };
    DL.UI.toast('Recompensa de fidelidade: ' + R.text, G.color);
    A('fanfare', 0.7);
    DL.Save.autosave('Recompensa divina');
  };
  /** Comentário do deus (não bloqueia o jogo). */
  D.say = function (text, force) {
    const G = D.god();
    if (!G || !text) return;
    if (!force && D.clock - D.lastComment < 22) return;
    D.lastComment = D.clock;
    D.whisper = { text, t: 5, col: G.color, name: G.name };
    A('whisper', 0.6);
  };
  /**
   * Notifica uma atitude do jogador. evt: kill, kill_elite, kill_beast, kill_dark, combo, heavy, parry, perfectDodge,
   * execute, spell_<el>, ultimate, boss, bossNoHit, explore, chest, forge, heal, mercy, cruel, rankS, crit, divine, killDivine, gold, save
   */
  D.notify = function (evt, amount = 1) {
    const s = D.state();
    if (!s) return;
    const G = DL.GODS[s.god];
    const w = G.likes[evt];
    if (w) D.addFavor(w * amount * 0.5);
    // missão divina
    const m = s.mission;
    if (m && !m.done) {
      const ok = m.evt === evt || (m.evt === 'perfect' && (evt === 'parry' || evt === 'perfectDodge'));
      if (ok) { m.prog = Math.min(m.n, m.prog + amount); if (m.prog >= m.n) D.completeMission(); }
    }
    // provação em andamento
    if (D.trialHook) D.trialHook(evt, amount);
    // comentários
    const react = DL.GOD_REACT[evt];
    const important = evt === 'boss' || evt === 'bossNoHit' || evt === 'mercy' || evt === 'cruel';
    if (react && (react[s.god] || (important && react.default))) D.say(react[s.god] || react.default, important);
    else if (w && w >= 2 && Math.random() < 0.35) D.say(U.choice(G.lines.praise));
    if (evt === 'boss') D.say(G.lines.boss, true);
  };

  // ---- Missões divinas ------------------------------------------------------------------------
  D.newMission = function () {
    const s = D.state();
    if (!s) return;
    const done = s.missionsDone;
    const pool = DL.DIVINE_MISSIONS.filter((m) => !s.mission || m.id !== s.mission.id);
    const def = pool[(done * 3 + DL.GOD_ORDER.indexOf(s.god)) % pool.length];
    const n = Math.round(def.n * (1 + Math.min(done, 6) * 0.2));
    s.mission = { id: def.id, evt: def.evt, n, prog: 0, text: def.text.replace('{n}', n), done: false };
  };
  D.completeMission = function () {
    const s = D.state(), G = D.god();
    s.mission.done = true;
    s.missionsDone++;
    D.addPoints(1, 'missão divina');
    DL.profile.mats.ess += 1;
    D.addFavor(8);
    D.say('Missão cumprida. ' + U.choice(G.lines.praise), true);
    A('fanfare', 0.6);
    DL.Save.autosave('Missão divina concluída');
    const next = () => { if (D.state() === s) D.newMission(); };
    if (DL.Game && DL.Game.world) Sp.after(DL.Game.world, 40, next); else next();
  };

  // ---- Provações ---------------------------------------------------------------------------
  /** Próxima provação disponível: {idx, kind} ou {idx, why} se bloqueada; null se todas concluídas. */
  D.nextTrial = function () {
    const s = D.state();
    if (!s) return null;
    const idx = s.trials.indexOf(false);
    if (idx < 0) return null;
    const req = DL.TRIAL_REQ[idx];
    const maxRegion = Math.max(...DL.REGIONS.filter((R) => DL.profile.regions[R.id].unlocked).map((R) => R.id));
    const kind = DL.GOD_TRIALS[s.god][idx];
    if (s.favor < req.favor) return { idx, kind, why: 'Relação com ' + D.god().name + ' ' + Math.floor(s.favor) + '/' + req.favor };
    if (maxRegion < req.region) return { idx, kind, why: 'Alcance a região ' + req.region + ' (' + DL.region(req.region).name + ')' };
    return { idx, kind };
  };
  D.completeTrial = function (idx) {
    const s = D.state(), G = D.god();
    if (!s || s.trials[idx]) return;
    s.trials[idx] = true;
    s.rank = Math.min(5, s.rank + 1);
    D.addPoints(2, 'provação superada');
    D.addFavor(10);
    DL.profile.mats.ess += 2;
    DL.Save.autosave('Provação concluída');
    return { lines: [{ name: G.name, text: s.rank === 2 ? 'Você provou ser digno. Agora pode ASCENDER: com a energia divina cheia, segure ' + '[' + DL.Input.label('divine') + '].' : 'Grau Divino ' + s.rank + '. Sinto você mais perto do Olimpo.', npc: 'deus_' + s.god, col: G.color }] };
  };

  // ---- Energia, poder e Ascensão ---------------------------------------------------------------
  D.ENERGY_MAX = 100;
  D.POWER_COST = 35;
  D.ascDuration = () => 12 + (D.rank('d4') ? 6 : 0);
  D.canAscend = () => { const s = D.state(); return !!s && s.rank >= 2; };
  D.powerCost = (p) => (p.ascT > 0 && D.rank('d4') ? 0 : Math.round(D.POWER_COST * (D.rank('d3a') ? 0.75 : 1)));
  D.gainEnergy = function (p, n) {
    if (!D.has() || p.dead) return;
    p.divE = Math.min(D.ENERGY_MAX, (p.divE || 0) + n * (D.rank('e3a') ? 1.4 : 1));
  };
  const scaleDmg = (p) => Math.max(p.st.str, p.st.mag);
  const powerMult = (p) => (1 + 0.25 * D.rank('p2')) * (p.ascT > 0 ? 1.5 : 1) * (p.divCombo ? 1.5 : 1);
  const rangeMult = () => 1 + 0.15 * D.rank('d1');
  const durMult = () => 1 + 0.25 * D.rank('d2');
  D.scaleDmg = scaleDmg; D.powerMult = powerMult; D.rangeMult = rangeMult; D.durMult = durMult;

  /** Atualização por herói: entrada, buffs e Ascensão. */
  D.update = function (W, p, dt) {
    if (p === W.host || !W.host) D.clock += dt;
    if (D.whisper && p === (W.host || W.player)) { D.whisper.t -= dt; if (D.whisper.t <= 0) D.whisper = null; }
    for (const k of ['furyT', 'hasteT', 'reflectT', 'defBuffT', 'divCd', 'auraT', 'timeSlowT', 'critAllT', 'bronzeT']) if (p[k] > 0) p[k] -= dt;
    if (p.divCds) for (let i = 0; i < p.divCds.length; i++) if (p.divCds[i] > 0) p.divCds[i] -= dt;
    if (p.timeSlowT > 0) W.enemySlow = Math.min(W.enemySlow, 0.4);
    if (!D.has() || p.dead) { p.ascT = 0; return; }
    const G = D.god();
    // Ascensão
    if (p.ascT > 0) {
      p.ascT -= dt;
      D.ascTick(W, p, dt, G);
      if (p.ascT <= 0) { p.ascT = 0; FX.text(p.cx, p.y - 16, 'A Ascensão termina', G.color); if (DL.Music) DL.Music.release('ascend'); p.refresh(); }
    }
    // entrada: toque = poder, segurar com energia cheia = Ascensão
    const inp = p.inp;
    if (W.cutscene || p.state === 'dodge') return;
    // teclas 1 a 5: cada uma lança um poder
    for (let i = 0; i < 5; i++) if (inp.pressed('d' + (i + 1))) { D.tryPower(W, p, i); return; }
    if (inp.pressed('divine')) { p.divHold = 0; p.divHolding = true; }
    if (p.divHolding) {
      if (inp.down('divine')) {
        p.divHold += dt;
        if (p.divHold > 0.15 && Math.random() < 0.6) FX.burst(p.cx + U.rand(-8, 8), p.feet, { n: 1, colors: [G.color, '#ffffff'], spd: 30, life: 0.5, grav: -80, size: 1.5, glow: true });
        if (p.divHold >= 0.7 && p.divE >= D.ENERGY_MAX && D.canAscend() && !(p.ascT > 0)) { p.divHolding = false; D.ascend(W, p); }
      } else {
        p.divHolding = false;
        D.tryPower(W, p);
      }
    }
  };

  D.tryPower = function (W, p, forced) {
    const G = D.god();
    if (p.divCd > 0) return;
    const slot = forced !== undefined ? forced : D.pickSlot ? D.pickSlot(p) : 0;
    if (D.slotUnlocked && !D.slotUnlocked(slot)) { FX.text(p.cx, p.y - 10, 'Desperta no Grau Divino ' + D.SLOTS[slot].unlock, G.color); A('error'); return; }
    p.divCds = p.divCds || [0, 0, 0, 0, 0];
    if (p.divCds[slot] > 0) { FX.text(p.cx, p.y - 10, 'Recarregando ' + p.divCds[slot].toFixed(1) + 's', G.color); A('error'); return; }
    const cost = D.slotCost ? D.slotCost(p, slot) : D.powerCost(p);
    if ((p.divE || 0) < cost) { FX.text(p.cx, p.y - 10, 'Energia divina ' + Math.floor(p.divE || 0) + '/' + cost, G.color); A('error'); return; }
    if (!(p.state === 'normal' || p.state === 'attack' || p.state === 'block' || p.state === 'jump' || p.state === 'fall')) return;
    p.divE -= cost;
    p.divCd = 0.45;
    p.divCds[slot] = D.SLOTS ? D.SLOTS[slot].cd : 1.1;
    p.blocking = false;
    p.atk = null; p.state = 'cast'; p.castT = 0.35; p.blocking = false;
    // combo divino: poder logo após um combo longo
    const combo = DL.Style ? DL.Style.combo(W) : 0;
    p.divCombo = combo >= 10;
    if (p.divCombo) { FX.text(p.cx, p.y - 24, 'COMBO DIVINO!', G.color, true); if (DL.Style) DL.Style.bonus(W, 600, 'Combo Divino'); }
    D.castSlot ? D.castSlot(W, p, G, slot, 1) : D.castPower(W, p, G, 1);
    p.divCombo = false;
    W.stats.divine = (W.stats.divine || 0) + 1;
    D.notify('divine');
    if (DL.Explore) DL.Explore.tryOpen(W, p, G.key);
    if (D.rank('e3b')) { p.shieldHP = Math.max(p.shieldHP, p.st.maxHp * 0.2); p.shieldT = Math.max(p.shieldT, 6); }
    if (D.rank('d3b') && slot < 4) Sp.after(W, 1.5, () => { if (!p.dead) (D.castSlot ? D.castSlot(W, p, G, slot, 0.5, true) : D.castPower(W, p, G, 0.5, true)); });
    if (D.rank('p4')) Sp.after(W, 0.8, () => {
      const t = W.nearestTarget(p.cx + p.face * 60, p.cy, 220 * rangeMult());
      const x = t ? t.cx : p.cx + p.face * 70, y = t ? t.cy : p.cy;
      D.mark = true;
      Sp.boom(W, x, y, 46 * rangeMult(), scaleDmg(p) * 1.6 * powerMult(p), G.el, 'p', { colors: [G.color, G.color2, '#ffffff'] });
      D.mark = false;
    });
    if (D.rank('p3b')) for (const e of W.enemies) if (!e.dead && e.hp < e.maxHp * 0.2 && U.dist(e.cx, e.cy, p.cx, p.cy) < 200 * rangeMult()) { FX.text(e.cx, e.y - 10, 'JULGADO', G.color, true); e.hp = 0; e.die(W, {}); }
  };

  /** Executa o poder do deus. k = força (eco = 0,5). */
  D.castPower = function (W, p, G, k, echo) {
    const st = p.st, f = p.face, dmg = scaleDmg(p) * powerMult(p) * k, rm = rangeMult(), dm = durMult();
    const cam = W.cam;
    D.mark = true; // abates neste quadro contam como "com o poder divino"
    A('divine', 0.8);
    FX.ring(p.cx, p.cy, G.color, 40 * rm, 0.5, 3);
    switch (G.power.id) {
      case 'ira_trovao': {
        const ts = W.targets().filter((t) => t.cx > cam.x - 30 && t.cx < cam.x + DL.VW + 30 && U.dist(t.cx, t.cy, p.cx, p.cy) < 320 * rm).slice(0, 8);
        if (!ts.length) for (let i = 0; i < 4; i++) ts.push({ cx: p.cx + f * (40 + i * 40), feet: p.feet, cy: p.cy, fake: true });
        ts.forEach((t, i) => Sp.strike(W, { x: t.cx, y: t.fake ? t.feet : Sp.groundBelow(W, t.cx, t.cy - 10), w: 22, h: 90, delay: 0.12 + i * 0.07, dmg: dmg * 2.2, el: 'raio', kind: 'lightning', status: { type: 'paralyze', dur: 1.2 * dm, chance: 0.8 }, sfx: i % 2 ? null : 'thunder', shake: 3, after: 0.3 }));
        FX.flash('#ffffff', 0.18);
        if (DL.Env) DL.Env.lightning(W, p.cx, cam.y);
        break;
      }
      case 'mare_abismo':
        D.tide(W, p, dmg * 1.6, rm, dm);
        if (DL.Env) DL.Env.splash(W, p.cx + f * 40, p.feet, 1.5);
        break;
      case 'portal_sombras': {
        const x0 = p.cx;
        if (!echo) {
          let dist = 0;
          const step = 4 * f, max = 120 * rm;
          while (dist < max) {
            const nx = p.x + step;
            const tx = Math.floor((f > 0 ? nx + p.w : nx) / DL.TILE);
            if (W.level.solid(tx, Math.floor((p.y + 2) / DL.TILE)) || W.level.solid(tx, Math.floor((p.feet - 2) / DL.TILE))) break;
            p.x = nx; dist += 4;
          }
          p.inv = Math.max(p.inv, 0.5);
          for (let i = 0; i < 2; i++) W.allies.push(new Sp.ShadowWolf(W, p.cx - f * 10 * i, p.feet, p));
          if (DL.Env) DL.Env.darken(W, 6 * dm);
        }
        Sp.boom(W, x0, p.cy, 34 * rm, dmg * 1.4, 'trevas', 'p', { colors: ['#a45cff', '#2a0a3a', '#ffffff'], sfx: 'dark' });
        Sp.boom(W, p.cx, p.cy, 40 * rm, dmg * 1.8, 'trevas', 'p', { colors: ['#a45cff', '#2a0a3a', '#ffffff'], sfx: 'soul' });
        Sp.visual(W, 0.4, (g, c2, time, kk) => { g.globalAlpha = kk; Sp.jagged(g, x0 - c2.x, p.cy - c2.y, p.cx - c2.x, p.cy - c2.y, '#a45cff', 3); g.globalAlpha = 1; });
        break;
      }
      case 'furia_guerra':
        if (!echo) p.furyT = 8 * dm;
        Sp.boom(W, p.cx, p.cy, 58 * rm, dmg * 1.5, null, 'p', { colors: ['#ff3a2a', '#ffd23f', '#ffffff'], sfx: 'explosion' });
        A('roar', 0.8);
        FX.shake(5, 0.4);
        break;
      case 'egide_sabedoria':
        p.shieldHP = Math.max(p.shieldHP, st.maxHp * 0.5 * k);
        p.shieldT = Math.max(p.shieldT, 8 * dm);
        p.reflectT = 8 * dm;
        W.revealT = 25;
        Sp.boom(W, p.cx, p.cy, 36 * rm, dmg * 0.8, 'luz', 'p', { colors: ['#e8d79a', '#ffffff'], sfx: 'shield' });
        break;
      case 'raio_solar':
        Sp.beam(W, { x: p.cx + f * 8, y: p.feet - 16, dir: f, len: 230 * rm, thick: 13, dmg: dmg * 0.9, el: 'luz', color: '#ffd86b', life: 0.75, tick: 0.15, status: { type: 'burn', dur: 3 * dm, chance: 0.7, pow: dmg * 0.15 } });
        p.heal(st.maxHp * 0.15 * st.healMult * k);
        FX.flash('#fff6c2', 0.12);
        if (DL.Env) DL.Env.lightning(W, p.cx, p.cy, '#ffd86b');
        break;
      case 'cacada_lunar':
        for (let i = 0; i < Math.round(12 * k); i++) {
          const a = -Math.PI / 2 + (i - 5.5) * 0.18 + (f < 0 ? Math.PI : 0) * 0;
          Sp.proj(W, {
            x: p.cx, y: p.feet - 18, vx: Math.cos(a) * 240 * f, vy: Math.sin(a) * 240, r: 3, kind: 'holy', el: 'ar', dmg: dmg * 0.55, homing: 5, life: 2.2, pierce: 0,
            onHit: (W2, tg) => { tg.markT = 8 * dm; },
          });
        }
        A('arrow', 0.8);
        break;
      case 'forja_vulcanica':
        for (let i = 1; i <= 6; i++) Sp.after(W, 0.08 * i, () => D.eruption(W, p.cx + f * 26 * i * rm, p.feet, dmg * 1.3, p));
        if (!echo) p.defBuffT = 8 * dm;
        FX.shake(5, 0.4);
        A('hammer');
        break;
      case 'passo_alado':
        if (!echo) p.hasteT = 4 * dm;
        for (let i = 0; i < (echo ? 1 : 3); i++) Sp.after(W, i * 0.22, () => {
          if (p.dead) return;
          const hits = new Set();
          p.dashT = 0.16; p.dashV = p.face * 620; p.inv = Math.max(p.inv, 0.25);
          A('dodge', 0.8);
          const z = { t: 0 };
          z.update = (dt2, W2) => { z.t += dt2; Sp.hitRect(W2, { x: p.x - 12, y: p.y - 4, w: p.w + 24, h: p.h + 4 }, { dmg: dmg * 0.9, el: 'ar', knock: 140, src: 'spell', by: p }, 'p', hits); FX.burst(p.cx, p.cy, { n: 2, colors: ['#7fd8ff', '#ffffff'], spd: 20, life: 0.3, grav: 0, size: 2, glow: true }); return z.t < 0.18; };
          z.draw = () => {};
          W.effects.push(z);
        });
        break;
      case 'abraco_terra': {
        const R = 130 * rm;
        for (const e of W.targets()) if (U.dist(e.cx, e.cy, p.cx, p.cy) < R) {
          C.applyStatus(e, { type: 'root', dur: 3 * dm });
          C.hitEnemy(W, e, { dmg: dmg * 0.9, el: 'terra', knock: 0, src: 'spell', silent: true, by: p });
          D.rootsFx(W, e.cx, e.feet);
        }
        Sp.zone(W, { x: p.cx, y: p.feet, w: 90 * rm, h: 30, life: 5 * dm, tick: 0.5, dmg: 0, kind: 'aura', heal: st.maxHp * 0.02 * st.healMult * k, owner: 'p' });
        A('roots');
        if (DL.Env) DL.Env.grow(W, p.cx, 90 * rm);
        break;
      }
    }
    D.mark = false;
  };

  /** Onda de Poseidon. */
  D.tide = function (W, p, dmg, rm, dm) {
    const f = p.face;
    const w = { x: p.cx + f * 10, y: p.feet, t: 0, life: 1.4 * rm, hits: new Set(), back: false };
    w.update = (dt, W2) => {
      w.t += dt;
      w.x += f * 230 * dt;
      const h = 34 + Math.sin(w.t * 6) * 4;
      const R = { x: w.x - 18, y: w.y - h, w: 36, h };
      for (const e of W2.enemies) if (!e.dead && U.overlap(R, e.hurtbox()) && e.poise < 5) { e.vx = f * 260; if (!e.flying) e.vy = Math.min(e.vy, -80); }
      Sp.hitRect(W2, R, { dmg, el: 'ar', knock: 260, src: 'spell', status: { type: 'slow', dur: 3 * dm, chance: 1, pow: 0.5 }, by: p }, 'p', w.hits);
      if (Math.random() < 0.9) FX.burst(w.x, w.y - h, { n: 2, colors: ['#4ac8ff', '#e0fbff', '#ffffff'], spd: 60, life: 0.5, grav: 300, size: 2 });
      FX.light(w.x, w.y - 20, 60, '#4ac8ff', 0.4);
      if (W2.level.solid(Math.floor((w.x + f * 18) / DL.TILE), Math.floor((w.y - 8) / DL.TILE))) return false;
      return w.t < w.life;
    };
    w.draw = (g, cam, time) => {
      const x = w.x - cam.x, y = w.y - cam.y, h = 34 + Math.sin(w.t * 6) * 4;
      const a = Math.min(1, (w.life - w.t) * 3);
      g.globalAlpha = 0.85 * a;
      P.poly(g, [[x - f * 26, y], [x - f * 14, y - h * 0.6], [x + f * 4, y - h], [x + f * 18, y - h * 0.75], [x + f * 12, y - h * 0.4], [x + f * 18, y]], '#2a8ac8');
      P.poly(g, [[x - f * 10, y - h * 0.55], [x + f * 4, y - h], [x + f * 16, y - h * 0.78]], '#e0fbff');
      g.globalAlpha = 1;
    };
    W.effects.push(w);
    A('water');
  };
  /** Coluna de lava (Hefesto). */
  D.eruption = function (W, x, y, dmg, p) {
    const gy = Sp.groundBelow(W, x, y - 20);
    const hits = new Set();
    Sp.after(W, 0.22, () => {
      Sp.hitRect(W, { x: x - 10, y: gy - 54, w: 20, h: 54 }, { dmg, el: 'fogo', knock: 200, src: 'spell', status: { type: 'burn', dur: 3, chance: 0.6, pow: dmg * 0.12 }, by: p }, 'p', hits);
      FX.burst(x, gy, { n: 18, colors: ['#ff5a12', '#ffd23f', '#ffffff'], spd: 160, angle: -Math.PI / 2, spread: 0.5, life: 0.6, grav: 300, size: 2.5, glow: true });
      A('fire', 0.5);
      if (DL.Env) DL.Env.burn(W, x, gy, 30);
    });
    Sp.visual(W, 0.7, (g, cam, time, k) => {
      const xx = x - cam.x, yy = gy - cam.y;
      if (k > 0.68) { g.fillStyle = U.rgba('#ff3a1a', 0.35); g.fillRect(xx - 10, yy - 3, 20, 3); return; }
      const h = 54 * Math.min(1, (0.7 - k) * 6) * k * 1.3;
      g.globalAlpha = Math.min(1, k * 2);
      P.rect(g, xx - 6, yy - h, 12, h, '#ff5a12');
      P.rect(g, xx - 3, yy - h, 6, h, '#ffd23f');
      g.globalAlpha = 1;
      FX.light(x, gy - h / 2, 50, '#ff6a1a', 0.6);
    });
  };
  D.rootsFx = function (W, x, y) {
    Sp.visual(W, 1.2, (g, cam, time, k) => {
      const xx = x - cam.x, yy = y - cam.y;
      g.globalAlpha = Math.min(1, k * 2);
      for (let i = -2; i <= 2; i++) P.curve(g, [[xx + i * 4, yy], [xx + i * 6 + Math.sin(time * 4 + i) * 2, yy - 10], [xx + i * 3, yy - 18 * Math.min(1, (1.2 - k * 1.2) * 4 + 0.3)]], i % 2 ? '#4a8a2a' : '#6bbf3a', 1.6);
      g.globalAlpha = 1;
    });
  };

  D.ascend = function (W, p) {
    const G = D.god();
    p.divE = 0;
    p.ascT = D.ascDuration();
    p.ascImmortal = !!D.rank('e4') && !p.usedImmortal;
    p.inv = Math.max(p.inv, 1);
    A('ult'); A('divine');
    FX.flash(G.color, 0.35);
    FX.shake(6, 0.6);
    FX.ring(p.cx, p.cy, G.color, 80, 0.8, 4);
    FX.burst(p.cx, p.cy, { n: 60, colors: [G.color, G.color2, '#ffffff'], spd: 180, life: 1, grav: -40, size: 2.5, glow: true });
    W.ultBanner = { name: G.ascend.name, t: 1.8 };
    if (DL.Cinema) DL.Cinema.focus(W, p.cx, p.cy, 1.35, 1.2);
    FX.slowmo(0.6, 0.35);
    if (DL.Music) DL.Music.hold('ascend', 'divine_' + D.godId(), D.ascDuration());
    D.notify('ultimate');
    p.refresh();
  };
  D.ascTick = function (W, p, dt, G) {
    p.auraAcc = (p.auraAcc || 0) + dt;
    if (Math.random() < 0.7) FX.burst(p.cx + U.rand(-8, 8), p.cy + U.rand(-12, 12), { n: 1, colors: [G.color, G.color2], spd: 20, life: 0.6, grav: -60, size: 2, glow: true });
    FX.light(p.cx, p.cy, 80, G.color, 0.5);
    const id = D.godId();
    if (p.auraAcc >= 0.5) {
      p.auraAcc = 0;
      if (id === 'apolo') { for (const e of W.targets()) if (U.dist(e.cx, e.cy, p.cx, p.cy) < 55) C.hitEnemy(W, e, { dmg: scaleDmg(p) * 0.4, el: 'luz', knock: 20, src: 'spell', silent: true, noUlt: true, by: p, status: { type: 'burn', dur: 2, chance: 0.5, pow: scaleDmg(p) * 0.08 } }); p.heal(p.st.maxHp * 0.005); }
      if (id === 'artemis') { const t = W.nearestTarget(p.cx, p.cy, 200); if (t) { const a = Math.atan2(t.cy - p.cy, t.cx - p.cx); Sp.proj(W, { x: p.cx, y: p.cy - 6, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, r: 2, kind: 'holy', el: 'ar', dmg: scaleDmg(p) * 0.6, homing: 4, life: 1.2, by: p, onHit: (W2, tg) => { tg.markT = 5; } }); A('arrow', 0.3); } }
      if (id === 'demeter') { p.heal(p.st.maxHp * 0.01 * p.st.healMult); for (const e of W.enemies) if (!e.dead && U.dist(e.cx, e.cy, p.cx, p.cy) < 60 && Math.random() < 0.25) { C.applyStatus(e, { type: 'root', dur: 1.5 }); D.rootsFx(W, e.cx, e.feet); } if (DL.Env) DL.Env.grow(W, p.cx, 20); }
    }
    if (id === 'hermes') p.hasteT = Math.max(p.hasteT || 0, 0.2);
    if (id === 'atena') W.enemySlow = 0.7;
  };

  // ---- Multiplicadores de dano -------------------------------------------------------------
  const BEASTS = new Set(['aranha', 'aranha_gigante', 'cobra', 'serpente', 'lobo', 'lobo_gelo', 'morcego', 'morcego_gelo', 'dragao_menor', 'dragao_menor_gelo', 'dragao_menor_trevas']);
  D.isBeast = (e) => !!(e && e.type && BEASTS.has(e.type));
  D.dmgMult = function (p, e, info) {
    if (!p || !p.st) return 1;
    let m = 1;
    const s = D.state();
    if (s) {
      m *= 1 + 0.08 * (s.nodes.p1 || 0);
      if (s.god === 'ares' && info.heavy) m *= 1.15;
      if (s.god === 'artemis' && D.isBeast(e)) m *= 1.15;
    }
    if (p.furyT > 0) m *= 1.4;
    if (p.critAllT > 0) m *= Math.max(1.5, p.st.critDmg * 0.9);
    if (p.ascT > 0) m *= 1.3;
    if (p.blood) m *= 1 + 0.03 * p.blood;
    if (e && e.markT > 0) m *= 1.25;
    return m;
  };
  D.incomingMult = function (p) {
    let m = 1;
    if (p.ascT > 0) m *= D.godId() === 'poseidon' ? 0.55 : D.godId() === 'hefesto' ? 0.6 : 0.7;
    if (p.defBuffT > 0) m *= 0.65;
    if (p.bronzeT > 0) m *= 0.6;
    return m;
  };

  /** Depois de cada acerto do jogador: efeitos de itens divinos, passivas e energia. */
  D.onHitEnemy = function (W, e, info, dmg, crit, p) {
    if (!p || !p.st || D.inProc) return;
    D.gainEnergy(p, info.src === 'melee' ? 0.9 : 0.45);
    if (crit) D.notify('crit');
    const fx = p.st.itemFx || {}, s = D.state(), st = p.st;
    D.inProc = true;
    try {
      if (s && s.god === 'zeus' && info.el === 'raio' && Math.random() < 0.1 && !e.dead) C.applyStatus(e, { type: 'paralyze', dur: 0.8 });
      if (s && s.god === 'poseidon' && e.vx && e.poise < 4) e.vx *= 1.3;
      if (info.src === 'melee') {
        if (fx.bloodlust || (p.ascT > 0 && D.godId() === 'ares')) p.blood = Math.min(10, (p.blood || 0) + 1);
        if ((fx.chain && Math.random() < 0.25) || (p.ascT > 0 && D.godId() === 'zeus' && Math.random() < 0.3)) D.chain(W, e, st.str * 0.6, p);
        if (fx.splash && Math.random() < 0.3) { Sp.boom(W, e.cx, e.cy, 28, st.str * 0.5, 'ar', 'p', { colors: ['#4ac8ff', '#e0fbff', '#ffffff'], sfx: 'water', status: { type: 'slow', dur: 2, chance: 1, pow: 0.6 } }); }
        if ((fx.eruption || (p.ascT > 0 && D.godId() === 'hefesto')) && info.heavy) D.eruption(W, e.cx, e.feet, st.str * 1.2, p);
        if (p.ascT > 0 && D.godId() === 'poseidon' && info.heavy) D.tide(W, p, st.str * 0.8, 0.6, 1);
      }
      if (fx.sunburst) { if (!e.dead && Math.random() < 0.5) C.applyStatus(e, { type: 'burn', dur: 2.5, chance: 1, pow: st.mag * 0.08 + st.str * 0.05 }); if (crit) Sp.boom(W, e.cx, e.cy, 26, Math.max(st.str, st.mag) * 0.7, 'luz', 'p', { colors: ['#ffd86b', '#fff6c2', '#ffffff'], sfx: 'light' }); }
      if (fx.moonmark && crit) e.markT = 6;
      if (fx.bloom && info.src === 'spell' && Math.random() < 0.35) { p.heal(st.maxHp * 0.02 * st.healMult); if (Math.random() < 0.55 && !e.dead) { C.applyStatus(e, { type: 'root', dur: 1.8 }); D.rootsFx(W, e.cx, e.feet); } }
    } finally { D.inProc = false; }
  };
  D.chain = function (W, from, dmg, p) {
    let src = from;
    const done = new Set([from]);
    for (let i = 0; i < 3; i++) {
      let best = null, bd = 120;
      for (const t of W.targets()) { if (done.has(t)) continue; const d = U.dist(src.cx, src.cy, t.cx, t.cy); if (d < bd) { bd = d; best = t; } }
      if (!best) break;
      done.add(best);
      const a = { x: src.cx, y: src.cy }, b = { x: best.cx, y: best.cy };
      Sp.visual(W, 0.25, (g, cam, time, k) => { g.globalAlpha = k; Sp.jagged(g, a.x - cam.x, a.y - cam.y, b.x - cam.x, b.y - cam.y, '#ffe94a', 1.5); g.globalAlpha = 1; });
      C.hitEnemy(W, best, { dmg, el: 'raio', knock: 40, src: 'spell', silent: true, noUlt: true, by: p });
      src = best;
    }
    A('lightning', 0.4);
  };
  /** Abate realizado por um herói. */
  D.onKill = function (W, e, p) {
    if (!p || !p.st) return;
    D.gainEnergy(p, e.isBoss ? 30 : e.elite ? 10 : 4);
    const fx = p.st.itemFx || {}, s = D.state();
    if (s && s.god === 'hades') p.heal(p.st.maxHp * 0.02);
    if (fx.reap || (p.ascT > 0 && D.godId() === 'hades')) {
      p.heal(p.st.maxHp * 0.04);
      const t = W.nearestTarget(e.cx, e.cy, 220);
      if (t) {
        const a = Math.atan2(t.cy - e.cy, t.cx - e.cx);
        Sp.proj(W, { x: e.cx, y: e.cy, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, r: 3, kind: 'darkbolt', el: 'trevas', dmg: Math.max(p.st.str, p.st.mag) * 0.9, homing: 4, life: 2, by: p });
        A('soul', 0.4);
      }
    }
    if (D.mark) {
      D.notify('killDivine');
      if (D.rank('p3a')) D.gainEnergy(p, 12);
    }
  };
  /** Ao sofrer dano. */
  D.onHurt = function (p) { p.blood = 0; };
  /** Imortalidade (Essência 4): renasce uma vez durante a Ascensão. */
  D.tryImmortal = function (W, p) {
    if (!(p.ascT > 0) || !p.ascImmortal) return false;
    p.ascImmortal = false; p.usedImmortal = true;
    p.hp = Math.round(p.st.maxHp * 0.5);
    p.inv = 2;
    FX.text(p.cx, p.y - 18, 'IMORTAL!', D.god().color, true);
    FX.flash(D.god().color, 0.3);
    A('divine');
    return true;
  };
  /** Projéteis inimigos refletidos pela Égide (poder de Atena ou bloqueio com a Égide). */
  D.reflects = (p) => p.reflectT > 0 || (p.blocking && p.st.itemFx && p.st.itemFx.aegis);

  // ---- Aparições ----------------------------------------------------------------------------
  /** O deus aparece ao lado do herói e fala. */
  D.appear = function (W, lines, cb, godId) {
    godId = godId || D.godId();
    const G = DL.GODS[godId];
    if (!G) { if (cb) cb(); return; }
    if (W) {
      const p = W.player;
      const ap = { t: 0, life: 6, x: p.cx + p.face * 40, y: p.feet, back: true };
      ap.update = (dt) => { ap.t += dt; FX.light(ap.x, ap.y - 30, 90, G.color, 0.6); if (Math.random() < 0.5) FX.burst(ap.x + U.rand(-10, 10), ap.y - U.rand(0, 50), { n: 1, colors: [G.color, '#ffffff'], spd: 15, life: 0.8, grav: -40, size: 1.5, glow: true }); return ap.t < ap.life; };
      ap.draw = (g, cam, time) => {
        const set = DL.Sprites.mob('deus_' + godId);
        const a = Math.min(1, ap.t * 1.5, (ap.life - ap.t) * 1.5);
        P.glow(g, ap.x - cam.x, ap.y - cam.y - set.h * 0.4, set.h * 0.7, G.color, 0.35 * a);
        if (DL.GodArt) DL.GodArt.draw(g, godId, ap.x - cam.x, ap.y - cam.y, { scale: 0.85, time, alpha: 0.95 * a, flip: ap.x > p.cx, pose: ap.t < 1.2 ? 'cast' : 'idle' });
        else P.draw(g, DL.Sprites.mobFrame('deus_' + godId, 'idle', time, 3), ap.x - cam.x, ap.y - cam.y - 4 + Math.sin(time * 2) * 2, set.ax, set.ay, ap.x > p.cx, 0.9 * a);
      };
      W.effects.push(ap);
      A('divine', 0.6);
    }
    DL.Game.dialog(lines.map((l) => (typeof l === 'string' ? { name: G.name, text: l, npc: 'deus_' + godId, col: G.color } : l)), cb);
  };

  // ---- Desenho: aura, Ascensão e arma divina ----------------------------------------------------
  D.drawHero = function (g, cam, p, time) {
    const G = D.god();
    const fx = p.st.itemFx || {};
    const x = p.cx - cam.x, y = p.feet - cam.y;
    if (p.ascT > 0 && G) {
      const r = 22 + Math.sin(time * 6) * 3;
      P.glow(g, x, y - 13, r + 10, G.color, 0.35);
      g.strokeStyle = U.rgba(G.color, 0.6);
      g.lineWidth = 1;
      g.beginPath(); g.ellipse(x, y - 13, 12 + Math.sin(time * 9) * 2, 19, 0, 0, Math.PI * 2); g.stroke();
      for (let k = 0; k < 3; k++) { const a = time * 3 + k * 2.1; P.rect(g, x + Math.cos(a) * 15 - 1, y - 13 + Math.sin(a) * 18 - 1, 2, 2, G.color2); }
    }
    if (p.furyT > 0) P.glow(g, x, y - 13, 20, '#ff3a2a', 0.3);
    if (p.hasteT > 0) for (let k = 1; k <= 2; k++) P.glow(g, x - p.face * k * 7, y - 13, 10, '#7fd8ff', 0.15);
    if (p.reflectT > 0) { g.strokeStyle = U.rgba('#e8d79a', 0.5 + 0.2 * Math.sin(time * 8)); g.lineWidth = 1; g.beginPath(); g.arc(x, y - 13, 17, 0, Math.PI * 2); g.stroke(); }
    // brilho da arma divina na mão
    let divCol = null;
    for (const k in fx) { const god = DL.GODS[fx[k]]; if (god) { divCol = god.color; break; } }
    if (divCol) {
      const hx = x + p.face * 9, hy = y - 15;
      P.glow(g, hx, hy, 9 + Math.sin(time * 7) * 2, divCol, 0.4);
      if (Math.random() < 0.3) FX.burst(p.cx + p.face * 9 + U.rand(-3, 3), p.feet - 15, { n: 1, colors: [divCol, '#ffffff'], spd: 12, life: 0.4, grav: -30, size: 1, glow: true });
    }
  };
  /** Cor do arco do golpe (armas divinas). */
  D.slashColor = function (p) {
    const fx = p.st.itemFx || {};
    for (const k in fx) { const god = DL.GODS[fx[k]]; if (god) return god.color; }
    if (p.ascT > 0 && D.god()) return D.god().color;
    return null;
  };
})();
