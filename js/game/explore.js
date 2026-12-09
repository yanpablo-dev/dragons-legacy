/* =========================================================================
 * Jogo: exploração e segredos.
 * Cada região tem locais secretos fixos (gerados pela semente da região):
 * - Ruínas / Cavernas: parede rachada que cede a golpes fortes.
 * - Templo abandonado: selado por uma barreira do tipo do SEU deus.
 * - Passagem subterrânea: selada por uma barreira de outro tipo (só
 *   certos deuses a abrem; volte numa Nova Jornada+ com outro deus).
 * - Portal misterioso: desafio opcional em ondas, prêmio lendário.
 * - Covil lendário: chefe secreto (selo exige o chefe da região derrotado
 *   e Grau Divino 2).
 * Também há barricadas destrutíveis (o herói e os trolls as derrubam).
 * Os interiores são fases próprias ('secret') com baús, inimigos e
 * recompensas exclusivas; o progresso fica salvo por região.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, T = DL.TILE, Sp = DL.Spells;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const Ex = (DL.Explore = {});

  Ex.KINDS = {
    ruinas: { name: 'Ruínas Antigas', col: '#c8b090' },
    caverna: { name: 'Caverna Oculta', col: '#8a7a6a' },
    templo: { name: 'Templo Abandonado', col: '#e8d79a' },
    passagem: { name: 'Passagem Subterrânea', col: '#9a8aa0' },
    portal: { name: 'Portal Misterioso', col: '#ff6aff' },
    covil: { name: 'Covil Lendário', col: '#ff4a3a' },
  };
  const KEYS = ['raio', 'agua', 'sombra', 'forja', 'raizes'];

  // ---- Locais de uma região ------------------------------------------------------------------
  Ex.sitesFor = function (R, L) {
    const rnd = U.rng(R.id * 4243 + 7);
    const w = L.w, h = L.h, gtop = L.gtop;
    const used = [...L.shrines.map((s) => s.x / T), ...L.chests.map((c) => c.x / T), ...L.npcs.map((n) => n.x / T), L.portal.x / T, ...L.signs.map((s) => s.x / T)];
    const free = (tx) => gtop[tx] < h && gtop[tx] === gtop[tx + 1] && gtop[tx] === gtop[tx - 1] && L.get(tx, gtop[tx] - 1) === 0 && L.get(tx, gtop[tx] - 2) === 0 && used.every((u) => Math.abs(u - tx) > 5);
    const place = (f) => {
      const base = Math.floor(w * f);
      for (let d = 0; d < 20; d++) for (const s of [1, -1]) { const tx = base + d * s; if (tx > 8 && tx < w - 10 && free(tx)) { used.push(tx); return tx; } }
      return -1;
    };
    const god = DL.Divine && DL.Divine.has() ? DL.GODS[DL.Divine.godId()].key : null;
    const other = KEYS[Math.floor(rnd() * KEYS.length)];
    const list = [
      { kind: R.theme === 'cave' || R.theme === 'mountain' || R.theme === 'frozen' ? 'caverna' : 'ruinas', f: 0.2, lock: 'crack' },
      { kind: 'templo', f: 0.42, lock: god || KEYS[Math.floor(rnd() * KEYS.length)] },
      { kind: 'passagem', f: 0.62, lock: god === other ? KEYS[(KEYS.indexOf(other) + 2) % 5] : other },
      { kind: 'portal', f: 0.78, lock: null },
    ];
    const sb = DL.secretBossFor(R.id);
    if (sb) list.push({ kind: 'covil', f: 0.9, lock: 'lenda', boss: sb });
    if (R.theme === 'village') list.splice(2, 2); // vila: só ruínas e templo
    const out = [];
    list.forEach((o, i) => {
      const tx = place(o.f);
      if (tx < 0) return;
      out.push({ id: i, kind: o.kind, lock: o.lock, boss: o.boss, x: tx * T + 8, y: gtop[tx] * T, open: false });
    });
    return out;
  };
  const rec = (W) => DL.profile.regions[W.R.id];
  const key = (site) => 'o' + site.id;
  Ex.isOpen = (W, site) => !site.lock || rec(W).found.includes(key(site));
  Ex.isDone = (W, site) => rec(W).found.includes('d' + site.id);

  /** Prepara um mundo de exploração: locais e barricadas. */
  Ex.setup = function (W) {
    W.sites = [];
    W.barricades = [];
    if (W.mode !== 'field') return;
    const L = W.level;
    W.sites = Ex.sitesFor(W.R, L);
    for (const s of W.sites) s.open = Ex.isOpen(W, s);
    // barricadas
    const rnd = U.rng(W.R.id * 911 + 3);
    if (W.R.theme !== 'village') for (const f of [0.33, 0.55, 0.7]) {
      if (rnd() < 0.35) continue;
      let tx = Math.floor(L.w * f);
      for (let k = 0; k < 12 && !(L.gtop[tx] < L.h && L.gtop[tx] === L.gtop[tx + 1] && L.get(tx, L.gtop[tx] - 1) === 0); k++) tx++;
      if (W.sites.some((s) => Math.abs(s.x / T - tx) < 4)) continue;
      const ty = L.gtop[tx];
      const b = { tx, ty: ty - 2, x: tx * T + 8, y: ty * T, hp: 8, max: 8, broken: false, hitCd: 0 };
      L.set(tx, ty - 1, 1); L.set(tx, ty - 2, 1);
      W.barricades.push(b);
    }
  };

  /** Quebra uma barricada (herói ou troll). */
  Ex.breakBarricade = function (W, b, byEnemy) {
    if (b.broken) return;
    b.broken = true;
    W.level.set(b.tx, b.ty, 0); W.level.set(b.tx, b.ty + 1, 0);
    FX.burst(b.x, b.y - 14, { n: 26, colors: ['#8a5a2a', '#c8a070', '#3a2a1a'], spd: 140, life: 0.7, grav: 400, size: 2.5 });
    FX.shake(3, 0.2);
    A('break');
    if (!byEnemy && DL.Divine) DL.Divine.notify('breakObj');
    if (!byEnemy && DL.Style) DL.Style.bonus(W, 20, 'Obstáculo destruído');
  };
  /** Inimigo bruto tenta destruir um obstáculo à frente. */
  Ex.enemySmash = function (W, e) {
    for (const b of W.barricades || []) {
      if (b.broken || Math.abs(b.x - (e.cx + e.face * e.w * 0.6)) > 22 || Math.abs(b.y - e.feet) > 20) continue;
      e.state = 'windup'; e.t = 0; e.shooting = false;
      Sp.after(W, 0.5, () => { if (!e.dead) Ex.breakBarricade(W, b, true); });
      return true;
    }
    return false;
  };

  /** Usa o poder do deus para abrir barreiras próximas. */
  Ex.tryOpen = function (W, p, gkey) {
    if (!W.sites) return;
    const s2 = DL.Divine.state() && DL.Divine.state().secondary ? DL.GODS[DL.Divine.state().secondary].key : null;
    for (const s of W.sites) {
      if (s.open || !KEYS.includes(s.lock) || Math.abs(s.x - p.cx) > 120) continue;
      if (s.lock !== gkey && s.lock !== s2) { FX.text(s.x, s.y - 50, 'O selo resiste: precisa de ' + DL.BARRIERS[s.lock].gods.map((g) => DL.GODS[g].name).join(' ou '), '#ff8a6a'); continue; }
      Ex.open(W, s);
    }
  };
  Ex.open = function (W, s) {
    s.open = true;
    const r = rec(W);
    if (!r.found.includes(key(s))) r.found.push(key(s));
    const col = KEYS.includes(s.lock) ? DL.BARRIERS[s.lock].color : '#c8b090';
    FX.burst(s.x, s.y - 24, { n: 60, colors: [col, '#ffffff'], spd: 160, life: 1, grav: 0, size: 2.5, glow: true });
    FX.ring(s.x, s.y - 24, col, 50, 0.6, 3);
    FX.flash(col, 0.15);
    A('event');
    DL.UI.toast('Passagem aberta: ' + Ex.KINDS[s.kind].name, col);
    DL.profile.stats.secrets++;
    if (DL.Divine) DL.Divine.notify('explore');
    if (DL.Style) DL.Style.bonus(W, 60, 'Segredo revelado');
    DL.Save.write();
  };

  // ---- Atualização (campo e interiores) -------------------------------------------------------------
  Ex.update = function (W, dt) {
    const p = W.player;
    if (W.mode === 'field' && W.sites) {
      // golpes do herói em paredes rachadas e barricadas
      const a = p.atk;
      if (a && a.def.hit && a.t >= a.def.hit[0] && a.t <= a.def.hit[1]) {
        const R = p.attackRect(a.def.box);
        for (const b of W.barricades) {
          if (b.broken || b.hitCd > 0 || !U.overlap(R, { x: b.x - 8, y: b.y - 32, w: 16, h: 32 })) continue;
          b.hitCd = 0.25; b.hp -= p.state === 'heavy' ? 3 : 1;
          FX.spark(b.x, b.y - 16, '#c8a070', 6); A('block', 0.5);
          if (b.hp <= 0) Ex.breakBarricade(W, b);
        }
        for (const s of W.sites) {
          if (s.open || s.lock !== 'crack' || p.state !== 'heavy' || s.hitCd > 0 || !U.overlap(R, { x: s.x - 14, y: s.y - 40, w: 28, h: 40 })) continue;
          s.hitCd = 0.3; s.cracks = (s.cracks || 0) + 1;
          FX.burst(s.x, s.y - 20, { n: 10, colors: ['#8a8070', '#c8b090'], spd: 100, life: 0.5, grav: 300, size: 2 }); A('earth', 0.6); FX.shake(2, 0.1);
          if (s.cracks >= 3) Ex.open(W, s);
        }
      }
      for (const b of W.barricades) if (b.hitCd > 0) b.hitCd -= dt;
      for (const s of W.sites) {
        if (s.hitCd > 0) s.hitCd -= dt;
        // selo lendário dos covis
        if (!s.open && s.lock === 'lenda' && Ex.legendReady(W, s) === true && Math.abs(s.x - p.cx) < 40) Ex.open(W, s);
        if (Math.abs(p.cx - s.x) < 22 && Math.abs(p.feet - s.y) < 40) W.hint = { x: s.x, y: s.y - 52, text: Ex.hintText(W, s) };
      }
    }
    if (W.mode === 'secret') Ex.updateInterior(W, dt);
    // regra "chão de lava" do Guardião do Caos
    if (W.chaos && W.chaos.lava) {
      W.chaosT = (W.chaosT || 0) - dt;
      if (W.chaosT <= 0) {
        W.chaosT = 2.2;
        const x = U.clamp(p.cx + U.rand(-120, 120), 40, W.level.pxW - 40);
        Sp.zone(W, { owner: 'e', x, y: 14 * T, w: 60, h: 10, life: 3, tick: 0.4, dmg: (W.boss ? W.boss.dmg : 30) * 0.3, kind: 'lavafloor', el: 'fogo' });
      }
    }
  };
  Ex.legendReady = function (W, s) {
    const D = DL.BOSSES[s.boss];
    if (!rec(W).done) return 'Derrote ' + DL.BOSSES[W.R.boss].name + ' primeiro';
    if (D.needFinished && !DL.profile.finished) return 'Só se abre depois da queda de Maldrak';
    if (!DL.Divine || !DL.Divine.has() || DL.Divine.state().rank < 2) return 'Requer Grau Divino 2';
    return true;
  };
  Ex.hintText = function (W, s) {
    const K = Ex.KINDS[s.kind];
    if (s.open) return (Ex.isDone(W, s) ? 'Revisitar: ' : 'Entrar: ') + K.name;
    if (s.lock === 'crack') return 'Parede rachada (golpe forte)';
    if (s.lock === 'lenda') { const r = Ex.legendReady(W, s); return r === true ? 'Selo lendário' : 'Selo lendário: ' + r; }
    const B = DL.BARRIERS[s.lock];
    return B.name + ' — poder de ' + B.gods.map((g) => DL.GODS[g].name).join(' ou ') + ' [' + DL.Input.label('divine') + ']';
  };
  Ex.interact = function (W) {
    if (!W.sites) return false;
    const p = W.player;
    for (const s of W.sites) {
      if (Math.abs(p.cx - s.x) > 22 || Math.abs(p.feet - s.y) > 40) continue;
      if (!s.open) { DL.Game.dialog([{ name: Ex.KINDS[s.kind].name, text: s.lock === 'crack' ? 'A parede está rachada. Um golpe forte pode derrubá-la.' : s.lock === 'lenda' ? 'Um selo vermelho pulsa como um coração. ' + (Ex.legendReady(W, s) === true ? 'Ele cede.' : Ex.legendReady(W, s) + '.') : DL.BARRIERS[s.lock].desc }]); return true; }
      if (s.kind === 'covil' && !Ex.isDone(W, s)) {
        const D = DL.BOSSES[s.boss];
        DL.Game.dialog(D.lore.map((t) => ({ name: D.name, text: t, col: '#ff6a4a' })), () => DL.Game.confirm('Enfrentar ' + D.name + ' (chefe lendário opcional)?', () => Ex.enter(W, s)));
        return true;
      }
      Ex.enter(W, s);
      return true;
    }
    return false;
  };
  Ex.enter = function (W, s) {
    const p = W.player, id = W.R.id;
    const opts = { hp: p.hp / p.st.maxHp, mp: p.mp / p.st.maxMp, ult: p.ult, divE: p.divE, site: Object.assign({}, s), returnX: s.x };
    A('portal');
    DL.Game.fade(() => {
      DL.Game.overlays = [];
      DL.Game.world = new DL.World(id, 'secret', opts);
      DL.Input.combat = true;
      DL.Game.card = { title: Ex.KINDS[s.kind].name, sub: W.R.name, t: 2.6 };
    });
  };
  Ex.leave = function (W) {
    const p = W.player;
    const opts = { at: W.site.returnX || W.site.x, hp: p.hp / p.st.maxHp, mp: p.mp / p.st.maxMp, ult: p.ult, divE: p.divE };
    DL.Game.fade(() => DL.Game.enterRegion(W.R.id, opts));
  };

  // ---- Interiores ---------------------------------------------------------------------------------
  /** Gera o interior (chamado pelo construtor de Level em modo 'secret'). */
  DL.Level.prototype.genSecret = function (site) {
    const R = this.R, kind = site.kind;
    const rnd = U.rng(R.id * 131 + site.id * 17 + 5);
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const w = (this.w = kind === 'passagem' ? 74 : kind === 'covil' || kind === 'portal' ? 36 : 52), h = (this.h = 17);
    this.t = new Uint8Array(w * h);
    const floor = 14;
    this.gtop = new Array(w).fill(floor);
    for (let tx = 0; tx < w; tx++) for (let ty = floor; ty < h; ty++) this.set(tx, ty, 1);
    for (let ty = 0; ty < h; ty++) { this.set(0, ty, 1); this.set(w - 1, ty, 1); }
    // teto baixo em cavernas e passagens
    if (kind === 'caverna' || kind === 'passagem') for (let tx = 0; tx < w; tx++) { const c = 2 + (Math.sin(tx * 0.4 + site.id) > 0.3 ? 1 : 0); for (let ty = 0; ty < c; ty++) this.set(tx, ty, 1); }
    this.spawn = { x: 3 * T, y: floor * T };
    this.safeX = 6 * T;
    this.portal = { x: 3 * T, y: floor * T, kind: 'return', active: true };
    const plat = (x0, x1, row) => { for (let x = x0; x <= x1; x++) if (this.get(x, row) === 0) this.set(x, row, 2); };
    const r = DL.profile.regions[R.id];
    const cid = (k) => 100 + site.id * 10 + k;
    const chest = (tx, tier, k, y) => this.chests.push({ id: cid(k), x: tx * T + 8, y: (y || floor) * T, tier, opened: r.chests.includes(cid(k)), secret: true });
    const lvl = R.lvl[1] + (kind === 'portal' ? 2 : 1);
    const pool = R.pool;
    const enemy = (tx, elite) => {
      const type = U.weighted(pool, rnd), D = DL.ENEMIES[type];
      this.spawns.push({ type, x: tx * T + 8, y: D.flying ? (floor - 4) * T : floor * T, lvl, elite: elite || rnd() < 0.25 });
    };
    if (kind === 'covil') {
      plat(3, 7, 10); plat(w - 8, w - 4, 10); plat(Math.floor(w / 2) - 3, Math.floor(w / 2) + 2, 6);
      this.bossSpawn = { x: (w - 8) * T, y: floor * T };
      this.portal.active = false;
      for (let tx = 2; tx < w - 2; tx += 6) this.torches.push({ x: tx * T + 8, y: floor * T });
      return;
    }
    if (kind === 'portal') {
      plat(4, 8, 10); plat(w - 9, w - 5, 10); plat(Math.floor(w / 2) - 2, Math.floor(w / 2) + 2, 7);
      this.trialArena = true;
      chest(Math.floor(w / 2), 2, 0);
      this.chests[0].hidden = true;
      return;
    }
    // ruínas, cavernas, passagens e templos
    for (let x = 8; x < w - 8; x += ri(6, 9)) plat(x, x + ri(2, 4), ri(9, 11));
    for (let x = 10; x < w - 10; x += ri(10, 14)) { const row = ri(6, 7); plat(x, x + 2, row); }
    if (kind === 'caverna') for (let x = 12; x < w - 10; x += ri(9, 13)) { this.set(x, floor - 1, 3); this.set(x + 1, floor - 1, 3); }
    for (let x = 10; x < w - 8; x += ri(7, 10)) enemy(x, false);
    if (kind === 'templo') {
      this.altar = { x: (w - 5) * T, y: floor * T, used: r.found.includes('a' + site.id) };
      for (let x = w - 14; x < w - 7; x += 3) enemy(x, true);
      chest(w - 9, 1, 0);
    } else {
      chest(Math.floor(w * 0.5), 1, 0);
      chest(w - 4, 2, 1);
      if (kind === 'passagem') chest(Math.floor(w * 0.75), 2, 2, 7);
    }
    for (let x = 6; x < w - 4; x += ri(8, 12)) this.torches.push({ x: x * T + 8, y: floor * T });
    for (let x = 5; x < w - 4; x += ri(5, 9)) this.decor.push({ key: kind === 'ruinas' || kind === 'templo' ? (rnd() < 0.5 ? 'pillar' : 'bones') : 'rock', x: x * T + ri(0, 8), y: floor * T, back: true });
  };

  /** Lógica dos interiores: provas do portal, altar do templo, recompensas. */
  Ex.updateInterior = function (W, dt) {
    const L = W.level, s = W.site, p = W.player;
    if (!s) return;
    // desafio do portal: 3 ondas
    if (L.trialArena && !Ex.isDone(W, s)) {
      const T2 = W.portalTrial || (W.portalTrial = { wave: 0, t: 1.5, active: true });
      if (T2.active) {
        const alive = W.enemies.filter((e) => !e.dead).length;
        if (alive === 0) {
          T2.t -= dt;
          if (T2.t <= 0) {
            T2.wave++;
            if (T2.wave > 3) {
              T2.active = false;
              L.chests[0].hidden = false;
              rec(W).found.push('d' + s.id);
              W.banner = { title: 'DESAFIO SUPERADO', sub: 'O portal revela seu tesouro', t: 3, col: '#ff6aff' };
              A('fanfare');
              DL.Prog.hero().sp += 1;
              DL.UI.toast('+1 ponto de habilidade', '#ffd23f');
              if (DL.Divine) DL.Divine.notify('explore', 2);
              DL.Save.autosave('Desafio do portal');
            } else {
              W.banner = { title: 'ONDA ' + T2.wave + '/3', sub: '', t: 1.6, col: '#ff6aff' };
              const n = 3 + T2.wave * 2;
              for (let i = 0; i < n; i++) {
                const type = U.weighted(W.R.pool), D = DL.ENEMIES[type];
                const x = U.rand(3 * T, L.pxW - 3 * T);
                const e = W.spawnEnemy(type, x, D.flying ? 9 * T : 14 * T, W.R.lvl[1] + 2, i === 0 && T2.wave === 3);
                if (e) { e.aggro = true; FX.burst(x, 13 * T, { n: 14, colors: ['#ff6aff', '#ffffff'], spd: 60, life: 0.5, size: 2, glow: true }); }
              }
              A('portal');
              T2.t = 1.5;
            }
          }
        }
      }
    }
    // altar do templo
    const al = L.altar;
    if (al && !al.used && Math.abs(p.cx - al.x) < 22 && Math.abs(p.feet - al.y) < 40) W.hint = { x: al.x, y: al.y - 44, text: 'Altar' };
    // fim da exploração (todos os baús e inimigos)
    if (!L.trialArena && !Ex.isDone(W, s) && L.chests.every((c) => c.opened) && W.enemies.every((e) => e.dead)) {
      rec(W).found.push('d' + s.id);
      DL.UI.toast(Ex.KINDS[s.kind].name + ' explorado por completo!', '#7affb0');
      if (DL.Divine) DL.Divine.notify('explore');
      DL.Save.autosave('Segredo explorado');
    }
  };
  Ex.useAltar = function (W) {
    const al = W.level.altar, p = W.player;
    if (!al || al.used || Math.abs(p.cx - al.x) > 22) return false;
    al.used = true;
    rec(W).found.push('a' + W.site.id);
    DL.profile.mats.ess += 2;
    p.hp = p.st.maxHp; p.mp = p.st.maxMp;
    FX.burst(al.x, al.y - 20, { n: 50, colors: ['#e8d79a', '#ffffff', '#5af0ff'], spd: 120, life: 1, grav: -40, size: 2, glow: true });
    if (DL.Divine && DL.Divine.has()) {
      DL.Divine.addPoints(1, 'altar antigo');
      DL.Divine.addFavor(10);
      const Gd = DL.Divine.god();
      DL.Divine.appear(W, ['Este templo era meu, muito antes de Maldrak. Obrigado por purificá-lo.', 'Leve um pouco da força que ainda dorme aqui.']);
      void Gd;
    } else {
      DL.Prog.hero().sp += 1;
      DL.Game.dialog([{ name: 'Altar Antigo', text: 'Uma luz quente atravessa você. (+1 ponto de habilidade, +2 Essências Divinas)', col: '#e8d79a' }]);
    }
    DL.Save.autosave('Altar antigo');
    return true;
  };

  /** Recompensas do chefe lendário. */
  Ex.onSecretBoss = function (W, b) {
    const p = DL.profile, D = b.D, s = W.site;
    W.victory = true;
    for (const e of W.enemies) if (!e.dead) e.die(W);
    W.projs.length = 0;
    W.chaos = null;
    DL.Audio.music(null);
    Sp.after(W, 3, () => {
      if (DL.Game.world !== W) return;
      const first = !p.secretBosses[b.id];
      W.giveXP(D.xp);
      W.dropGold(b.cx, b.cy - 20, U.randi(D.gold[0], D.gold[1]));
      const it = DL.makeItem({ lvl: DL.Prog.hero().lvl + 2, rarity: first ? 5 : 4, type: D.reward.item, cls: p.active });
      if (first) it.name = it.name.replace(/^(\S+)/, '$1') + ' de ' + D.name;
      W.drop(b.cx, b.cy - 20, { kind: 'item', item: it });
      W.drop(b.cx, b.cy - 20, { kind: 'mat', mat: 'ess', value: first ? 5 : 2 });
      W.drop(b.cx, b.cy - 20, { kind: 'mat', mat: 'frag', value: 30 });
      p.stats.secretBosses++;
      DL.Audio.music('victory');
      if (first) {
        p.secretBosses[b.id] = true;
        if (!p.titles.includes(D.reward.title)) p.titles.push(D.reward.title);
        if (DL.Divine && DL.Divine.has()) { DL.Divine.addPoints(2, 'lenda derrotada'); DL.Divine.notify('boss', 2); }
        DL.Game.pushOverlay('results', { win: true, title: 'Lenda derrotada', rows: [['Chefe', D.name], ['Título', D.reward.title], ['Equipamento', it.name], ['Essências', 5], ['Pontos divinos', DL.Divine && DL.Divine.has() ? 2 : 0]] });
      }
      rec(W).found.push('d' + s.id);
      W.level.portal = { x: W.level.pxW / 2, y: 14 * T, kind: 'return', active: true };
      DL.Save.autosave('Chefe lendário derrotado');
    });
  };

  // ---- Desenho ----------------------------------------------------------------------------------------
  Ex.draw = function (g, cam, time, W) {
    for (const b of W.barricades || []) {
      if (b.broken) continue;
      const x = b.x - cam.x, y = b.y - cam.y;
      if (x < -30 || x > DL.VW + 30) continue;
      for (let i = 0; i < 4; i++) P.rect(g, x - 8, y - 32 + i * 8, 16, 6, i % 2 ? '#7a4a22' : '#8a5a2a');
      P.line(g, x - 8, y - 30, x + 8, y - 4, '#5a3a1a', 2);
      P.line(g, x + 8, y - 30, x - 8, y - 4, '#5a3a1a', 2);
      if (b.hp < b.max) P.rect(g, x - 8, y - 36, 16 * b.hp / b.max, 2, '#ffd23f');
    }
    for (const s of W.sites || []) {
      const x = s.x - cam.x, y = s.y - cam.y;
      if (x < -60 || x > DL.VW + 60) continue;
      Ex.drawSite(g, s, x, y, time, W);
    }
    const al = W.level.altar;
    if (al) {
      const x = al.x - cam.x, y = al.y - cam.y;
      P.rect(g, x - 10, y - 12, 20, 12, '#8a8070');
      P.rect(g, x - 12, y - 14, 24, 3, '#c8b090');
      if (!al.used) { P.glow(g, x, y - 20, 18 + Math.sin(time * 4) * 3, '#e8d79a', 0.6); P.circ(g, x, y - 20, 3, '#fff6c2'); FX.light(al.x, al.y - 20, 60, '#e8d79a', 0.5); }
    }
    for (const c of W.level.chests) if (c.hidden) { /* baú escondido até vencer o desafio */ }
  };
  Ex.drawSite = function (g, s, x, y, time, W) {
    const K = Ex.KINDS[s.kind];
    // estrutura
    if (s.kind === 'ruinas' || s.kind === 'templo') {
      const col = s.kind === 'templo' ? '#b8ac8a' : '#8a8070', dark = '#3a3428';
      P.rect(g, x - 18, y - 40, 6, 40, col); P.rect(g, x + 12, y - 40, 6, 40, col);
      P.rect(g, x - 22, y - 46, 44, 7, col);
      if (s.kind === 'templo') P.poly(g, [[x - 24, y - 46], [x, y - 58], [x + 24, y - 46]], col);
      P.rect(g, x - 12, y - 39, 24, 39, dark);
    } else if (s.kind === 'caverna' || s.kind === 'passagem') {
      P.poly(g, [[x - 22, y], [x - 18, y - 30], [x - 6, y - 40], [x + 8, y - 38], [x + 20, y - 26], [x + 22, y]], '#5a5048');
      P.poly(g, [[x - 13, y], [x - 10, y - 24], [x, y - 30], [x + 10, y - 22], [x + 13, y]], '#0c0a0e');
      if (s.kind === 'passagem') for (let i = 0; i < 3; i++) P.rect(g, x - 8 + i * 6, y - 4 - i * 3, 5, 2, '#3a3038');
    } else if (s.kind === 'portal') {
      for (let k = 0; k < 4; k++) {
        g.strokeStyle = U.rgba(k % 2 ? '#ffffff' : '#ff6aff', 0.7); g.lineWidth = 2;
        g.beginPath(); g.ellipse(x, y - 24, 11 - k * 2.5, 22 - k * 4.5, 0, -time * (2 + k), -time * (2 + k) + 4.5); g.stroke();
      }
      P.glow(g, x, y - 24, 30, '#ff6aff', 0.45);
      FX.light(s.x, s.y - 24, 70, '#ff6aff', 0.5);
    } else if (s.kind === 'covil') {
      P.poly(g, [[x - 26, y], [x - 20, y - 44], [x, y - 54], [x + 20, y - 44], [x + 26, y]], '#2a1a1a');
      P.poly(g, [[x - 14, y], [x - 10, y - 32], [x, y - 38], [x + 10, y - 32], [x + 14, y]], '#0a0404');
      for (let i = -1; i <= 1; i++) P.rect(g, x + i * 8 - 1, y - 52 + Math.abs(i) * 6, 3, 6, '#e6e1cf');
      P.glow(g, x, y - 20, 16, '#ff2a1a', 0.3 + 0.15 * Math.sin(time * 3));
    }
    // fechadura
    if (!s.open) {
      if (s.lock === 'crack') {
        P.rect(g, x - 12, y - 39, 24, 39, '#7a7062');
        P.line(g, x - 6, y - 36, x + 2, y - 20, '#2a241c', 1); P.line(g, x + 2, y - 20, x - 3, y - 6, '#2a241c', 1); P.line(g, x + 2, y - 20, x + 9, y - 14, '#2a241c', 1);
        for (let i = 0; i < (s.cracks || 0); i++) P.line(g, x - 10 + i * 7, y - 30, x - 4 + i * 7, y - 10, '#1a140c', 1.5);
      } else {
        const col = s.lock === 'lenda' ? '#ff2a1a' : DL.BARRIERS[s.lock].color;
        const a = 0.45 + 0.15 * Math.sin(time * 4);
        g.fillStyle = U.rgba(col, a);
        if (s.lock === 'agua') { for (let i = 0; i < 6; i++) g.fillRect(x - 12 + i * 4, y - 40 + ((time * 40 + i * 9) % 40), 3, 10); g.fillStyle = U.rgba(col, 0.3); g.fillRect(x - 12, y - 40, 24, 40); }
        else if (s.lock === 'raizes') { P.rect(g, x - 14, y - 2, 28, 2, '#000'); for (let i = 0; i < 5; i++) P.curve(g, [[x - 12 + i * 6, y], [x - 10 + i * 6 + Math.sin(time * 2 + i) * 2, y - 20], [x - 12 + i * 6, y - 38]], '#4a6a2a', 2); }
        else if (s.lock === 'sombra') { g.fillStyle = U.rgba('#120618', 0.85); g.fillRect(x - 12, y - 40, 24, 40); P.glow(g, x, y - 20, 18, col, a); }
        else if (s.lock === 'forja') { P.rect(g, x - 13, y - 40, 26, 40, '#4a3a34'); for (let i = 0; i < 4; i++) P.rect(g, x - 11, y - 36 + i * 10, 22, 1, col); P.glow(g, x, y - 20, 12, col, a * 0.6); }
        else { g.fillRect(x - 12, y - 40, 24, 40); if (Math.random() < 0.15) Sp.jagged && FX.burst(s.x + U.rand(-10, 10), s.y - U.rand(0, 40), { n: 1, colors: [col, '#ffffff'], spd: 40, life: 0.2, grav: 0, size: 1, glow: true }); }
        FX.light(s.x, s.y - 20, 40, col, 0.35);
      }
    } else if (Ex.isDone(W, s)) P.rect(g, x - 2, y - 50, 4, 4, '#7affb0');
    void K;
  };
})();
