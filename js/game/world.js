/* =========================================================================
 * Jogo: o mundo em execução — junta fase, herói, inimigos, chefe,
 * projéteis, efeitos, aliados e itens no chão. Trata interações (baús,
 * santuários, NPCs, portais), saque, XP, missões e eventos de chefe.
 * A interface (diálogos/menus) é acionada via DL.Game.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, S = DL.Sprites, Sp = DL.Spells, T = DL.TILE, I = DL.Input;
  const A = (n, v) => DL.Audio.sfx(n, v);

  class World {
    constructor(regionId, mode, opts = {}) {
      this.R = DL.region(regionId);
      this.mode = mode;
      this.rec = DL.profile.regions[regionId];
      this.site = opts.site || null;
      this.level = new DL.Level(this.R, mode, this.site);
      this.enemies = []; this.projs = []; this.effects = []; this.pickups = []; this.allies = [];
      this.boss = null; this.time = 0; this.cam = { x: 0, y: 0 }; this.hint = null; this.banner = null; this.ultBanner = null;
      this.stats = { dealt: 0, taken: 0, parries: 0, kills: 0, ults: 0, combos: 0, perfect: 0, executions: 0, divine: 0 };
      this.startedAt = 0; this.revealT = 0; this.enemySlow = 1; this.diffMult = DL.profile.ngp ? 1 + 0.25 * DL.profile.ngp : 1;
      if (DL.Cinema) DL.Cinema.reset();
      this.cutscene = false; this.safeZone = null; this.victory = false; this.ambT = 0;
      FX.reset();
      let sp = this.level.spawn;
      if (opts.shrine !== undefined && this.level.shrines[opts.shrine]) { const s = this.level.shrines[opts.shrine]; sp = { x: s.x - 6, y: s.y }; }
      if (opts.at !== undefined && mode === 'field') { const tx = Math.floor(opts.at / T); sp = { x: opts.at - 18, y: this.level.groundRow(tx) * T }; }
      this.player = this.host = new DL.Player(this, DL.profile.active, sp.x, sp.y);
      if (opts.hp) { this.player.hp = Math.max(1, Math.round(this.player.st.maxHp * opts.hp)); this.player.mp = this.player.st.maxMp * (opts.mp || 1); this.player.ult = opts.ult || 0; }
      if (opts.divE) this.player.divE = opts.divE;
      if (DL.Explore) DL.Explore.setup(this);
      this.lastShrine = opts.shrine || 0;
      this.guests = []; // heróis de outros PCs (co-op em rede local)
      if (DL.Net && DL.Net.attach) DL.Net.attach(this);
      this.ensurePet();
      for (const s of this.level.spawns) this.spawnEnemy(s.type, s.x, s.y, s.lvl, s.elite);
      this.snapCam();
      if (mode === 'boss') this.startBossIntro();
      else if (mode === 'secret' && this.site.kind === 'covil') this.startBossIntro(this.site.boss);
      else if (mode === 'secret') DL.Audio.music(this.site.kind === 'templo' && DL.Divine && DL.Divine.has() ? 'temple_' + DL.Divine.godId() : this.site.kind === 'portal' ? 'boss' : this.R.music);
      else {
        DL.Audio.music(this.R.music);
        this.rec.visited = true;
      }
      if (DL.Env) DL.Env.setup(this);
      if (DL.Events) DL.Events.setup(this);
    }

    ensurePet() {
      this.allies = this.allies.filter((a) => a.kind !== 'pet');
      for (const pl of this.allPlayers(true)) if (pl.H.pet) this.allies.push(new Sp.Pet(this, pl));
    }
    switchHero(id) {
      DL.profile.active = id;
      const p = this.player;
      const ult = p.ult;
      p.setHero(id, false);
      p.ult = ult;
      p.state = 'normal'; p.atk = null;
      this.ensurePet();
      FX.burst(p.cx, p.cy, { n: 30, colors: ['#ffffff', '#ffd23f'], spd: 90, life: 0.6, grav: 0, size: 2, glow: true });
      A('portal', 0.6);
    }

    /** Todos os heróis no mundo (anfitrião + convidados). */
    allPlayers(withDead) {
      const host = this.host || this.player;
      const out = withDead || !host.dead ? [host] : [];
      for (const g of this.guests) if (withDead || !g.dead) out.push(g);
      return out;
    }
    /** Herói vivo mais próximo de um ponto (alvo dos inimigos). */
    nearestPlayer(x, y) {
      let best = this.host || this.player, bd = Infinity;
      for (const pl of this.allPlayers()) { const d = Math.abs(pl.cx - x) + Math.abs(pl.cy - y) * 0.5; if (d < bd) { bd = d; best = pl; } }
      return best;
    }
    /** Adiciona um herói convidado controlado por outro PC. */
    addGuest(id, heroId, inp, name, color) {
      const host = this.host || this.player;
      const g = new DL.Player(this, heroId, host.cx + 10, host.feet);
      g.inp = inp; g.isGuest = true; g.netId = id; g.netName = name; g.netColor = color;
      g.inv = 1.5;
      this.guests.push(g);
      this.ensurePet();
      return g;
    }
    removeGuest(id) {
      this.guests = this.guests.filter((g) => g.netId !== id);
      this.ensurePet();
    }

    targets() {
      const out = [];
      for (const e of this.enemies) if (!e.dead) out.push(e);
      if (this.boss && !this.boss.dead && !this.boss.intro && !this.boss.invuln) out.push(this.boss);
      return out;
    }
    nearestTarget(x, y, maxD) {
      let best = null, bd = maxD;
      for (const t of this.targets()) { const d = U.dist(x, y, t.cx, t.cy); if (d < bd) { bd = d; best = t; } }
      return best;
    }
    spawnEnemy(type, x, y, lvl, elite) {
      if (!DL.ENEMIES[type]) return null;
      const e = new DL.Enemy(this, type, x, y, lvl, elite);
      this.enemies.push(e);
      return e;
    }

    // ---- Chefe -----------------------------------------------------------------------------
    startBossIntro(secretId) {
      const R = this.R, L = this.level;
      const lvl = R.lvl[1] + 1 + (secretId ? 4 : 0);
      const bossId = secretId || R.boss;
      this.boss = new DL.Boss(this, bossId, L.bossSpawn.x, L.bossSpawn.y, lvl);
      if (this.boss.hover) this.boss.y -= 20;
      DL.Audio.music(null);
      this.cutscene = true;
      this.introT = 0;
      this.bossHpStart = this.player.hp;
      if (DL.Cinema) DL.Cinema.focus(this, this.boss.cx, this.boss.cy, 1.35, 2.6, true);
      const lines = secretId ? DL.BOSSES[secretId].intro : DL.STORY.bossIntro[R.boss] || [];
      setTimeout(() => A('roar', 1), 400);
      DL.Game.dialog(lines.map((t) => ({ name: this.boss.name, text: t, portrait: null, col: '#ff6a4a' })), () => {
        this.cutscene = false;
        this.boss.intro = false;
        this.banner = { title: this.boss.name, sub: this.boss.title, t: 2.6, col: '#ff6a4a' };
        DL.Audio.music(secretId ? 'legend' : R.bossMusic);
        FX.shake(6, 0.6);
      }, true);
    }

    // ---- Eventos -------------------------------------------------------------------------------
    onEnemyKilled(e) {
      const p = DL.profile;
      this.stats.kills++;
      p.stats.kills++;
      if (this.mode === 'field') this.rec.kills++;
      this.giveXP(e.xp);
      // ouro
      const gm = (this.player.st.goldMult || 1) * (1 + 0.3 * (p.ngp || 0));
      const g = Math.round(U.randi(e.D.gold[0], e.D.gold[1]) * (1 + e.lvl * 0.15) * (e.elite ? 3 : 1) * gm);
      // fragmentos de forja
      if (Math.random() < 0.18 + e.D.tier * 0.04 + (e.elite ? 0.6 : 0)) this.drop(e.cx, e.cy, { kind: 'mat', mat: 'frag', value: 1 + (e.elite ? 2 : 0) + Math.floor(e.D.tier / 2) });
      if (DL.Events) DL.Events.onKill(this, e);
      this.dropGold(e.cx, e.cy, g);
      // poções e itens
      if (Math.random() < 0.06 + (e.elite ? 0.3 : 0)) this.drop(e.cx, e.cy, { kind: 'potion', ptype: Math.random() < 0.6 ? 'vida' : 'mana' });
      const ich = [0, 0.05, 0.1, 0.17, 0.25][e.D.tier] + (e.elite ? 0.6 : 0);
      if (Math.random() < ich) this.drop(e.cx, e.cy, { kind: 'item', item: DL.makeItem({ lvl: e.lvl, bonus: e.elite ? 0.9 : 0.15 * e.D.tier, cls: Math.random() < 0.7 ? p.active : undefined }) });
      this.checkQuests();
    }
    giveXP(xp) {
      const gained = DL.Prog.addXP(xp);
      const pl = this.player;
      FX.text(pl.cx, pl.y - 20, '+' + Math.round(xp) + ' XP', '#7affb0');
      if (gained > 0) {
        pl.refresh();
        pl.hp = pl.st.maxHp; pl.mp = pl.st.maxMp;
        const lvl = pl.level;
        A('levelup');
        FX.burst(pl.cx, pl.cy, { n: 50, colors: ['#ffd23f', '#ffffff', '#7affb0'], spd: 140, life: 1, grav: -40, size: 2, glow: true });
        FX.ring(pl.cx, pl.cy, '#ffd23f', 50, 0.6, 3);
        this.banner = { title: 'NÍVEL ' + lvl + '!', sub: '+3 pontos de atributo · +1 ponto de habilidade', t: 2.6, col: '#ffd23f' };
        if (lvl === DL.ULT_LEVEL) DL.UI.toast('ULTIMATE DESPERTOU! ' + pl.H.ultimate.name + ' (' + I.label('ultimate') + ')', '#ffd23f');
        if (lvl === DL.COMBO_LEVEL) DL.UI.toast('Combinações elementais liberadas! (' + I.label('combo') + ')', '#ff9aff');
      }
    }
    dropGold(x, y, amount) {
      const n = Math.min(8, Math.max(1, Math.ceil(amount / 8)));
      for (let i = 0; i < n; i++) this.drop(x, y, { kind: 'gold', value: Math.ceil(amount / n) });
    }
    drop(x, y, o) {
      this.pickups.push(Object.assign({ x, y, vx: U.rand(-60, 60), vy: U.rand(-220, -140), t: 0, w: 8, h: 8 }, o));
    }

    onBossKilled(b) {
      if (this.mode === 'secret') return DL.Explore.onSecretBoss(this, b);
      const p = DL.profile, R = this.R;
      this.victory = true;
      DL.Audio.music(null);
      FX.flash('#ffffff', 0.6);
      for (const e of this.enemies) if (!e.dead) e.die(this);
      this.projs.length = 0;
      setTimeout(() => {
        if (DL.Game.world !== this) return;
        this.giveXP(b.D.xp);
        this.dropGold(b.cx, b.cy - 20, U.randi(b.D.gold[0], b.D.gold[1]));
        const first = !this.rec.done;
        this.drop(b.cx, b.cy - 20, { kind: 'item', item: DL.makeItem({ lvl: b.lvl, rarity: first ? Math.max(3, DL.rollRarity(2)) : DL.rollRarity(1.2), cls: p.active }) });
        this.drop(b.cx, b.cy - 20, { kind: 'potion', ptype: 'elixir' });
        p.stats.bosses++;
        DL.Audio.music('victory');
        const msgs = [];
        // estilo, deus e pontos divinos
        const sr = DL.Style ? DL.Style.reward(this) : null;
        if (sr && sr.gold) { p.gold += sr.gold; DL.UI.toast('Ranking de estilo ' + sr.rank.n + ' — bônus de ' + sr.gold + ' ouro', sr.rank.col); }
        p.mats.frag += 4 + R.id * 2;
        if (b.D.ess || R.id >= 4) p.mats.ess += 1;
        if (DL.Divine && DL.Divine.has()) {
          DL.Divine.notify('boss');
          if (this.stats.taken <= this.player.st.maxHp * 0.1) DL.Divine.notify('bossNoHit');
          if (first) DL.Divine.addPoints(1, 'chefe derrotado');
        }
        if (R.boss === 'maldrak') {
          this.rec.done = true;
          p.finished = true;
          DL.Save.write();
          setTimeout(() => DL.Game.startEnding(), 2500);
          return;
        }
        if (first) {
          this.rec.done = true;
          const next = DL.profile.regions[R.id + 1];
          if (next) next.unlocked = true;
          if (b.D.crystal) { DL.Prog.purifyCrystal(b.D.crystal); msgs.push({ name: 'Cristal Elemental', text: DL.STORY.crystal[b.D.crystal], col: DL.ELEM[b.D.crystal].color }); this.player.refresh(); }
          if (R.unlockHero && DL.Prog.unlockHero(R.unlockHero)) {
            const H = DL.HEROES[R.unlockHero];
            msgs.push({ name: 'Novo herói!', text: H.name + ' — ' + H.title + ' se juntou à sua causa! Troque de herói em qualquer santuário.', col: '#7affb0', portrait: R.unlockHero });
          }
          if (next) msgs.push({ name: 'Mapa de Eldoria', text: 'Uma nova região foi revelada: ' + DL.region(R.id + 1).name + '. Use o portal para voltar ao mapa.', col: '#9ff3ff' });
        }
        this.level.portal = { x: this.level.pxW / 2, y: 14 * T, kind: 'exit', active: true };
        DL.Save.autosave('Chefe derrotado');
        const after = () => { if (DL.Divine && DL.Divine.needsChoice()) DL.Game.pushOverlay('pantheon', { world: this }); };
        if (msgs.length) DL.Game.dialog(msgs, after); else after();
      }, 2600);
    }

    onPlayerDeath(pl) {
      DL.profile.stats.deaths++;
      if (DL.Divine && DL.Divine.has() && Math.random() < 0.6) DL.Divine.say(DL.Divine.god().lines.hurt, true);
      // co-op: só é fim de jogo quando todos caem; os caídos renascem junto a um aliado
      if (this.allPlayers().length > 0) {
        pl.reviveT = 8;
        DL.UI.toast((pl.netName || DL.HEROES[pl.id].name) + ' caiu! Renasce em 8s se um aliado sobreviver.', '#ff8a6a');
        return;
      }
      setTimeout(() => { if (DL.Game.world === this && this.allPlayers().length === 0) DL.Game.gameOver(); }, 2200);
    }
    /** Renasce heróis caídos (co-op) perto de um aliado vivo. */
    updateRevives(dt) {
      const alive = this.allPlayers();
      if (!alive.length) return;
      for (const pl of this.allPlayers(true)) {
        if (!pl.dead || pl.reviveT === undefined) continue;
        pl.reviveT -= dt;
        if (pl.reviveT > 0) continue;
        const a = alive[0];
        pl.dead = false; pl.state = 'normal'; pl.reviveT = undefined; pl.status = {};
        pl.x = a.x; pl.y = a.y - 4; pl.vx = pl.vy = 0;
        pl.hp = Math.round(pl.st.maxHp * 0.5); pl.inv = 2;
        FX.burst(pl.cx, pl.cy, { n: 30, colors: ['#ffffff', '#7affb0'], spd: 90, life: 0.7, grav: -40, size: 2, glow: true });
        A('heal');
      }
    }

    // ---- Missões ----------------------------------------------------------------------------------
    quests() {
      const r = this.rec, R = this.R, f = DL.profile.flags;
      const q = [];
      if (R.id === 1) q.push({ text: 'Fale com o Ancião Thalor', done: !!f.talkedElder });
      q.push({ text: 'Derrote ' + DL.BOSSES[R.boss].name, done: r.done, main: true });
      q.push({ text: 'Derrote 20 inimigos', done: r.kills >= 20, prog: Math.min(20, r.kills) + '/20' });
      const nCh = r.chests.filter((i) => i < 4).length;
      q.push({ text: 'Abra os baús da região', done: nCh >= 4, prog: nCh + '/4' });
      if (this.mode === 'secret') q.unshift({ text: 'Explore: ' + DL.Explore.KINDS[this.site.kind].name, done: DL.Explore.isDone(this, this.site), main: true });
      const sites = (DL.Explore && this.mode === 'field' && this.sites) || [];
      if (sites.length) q.push({ text: 'Segredos da região', done: sites.every((s) => DL.Explore.isDone(this, s)), prog: sites.filter((s) => DL.Explore.isDone(this, s)).length + '/' + sites.length });
      q.push({ text: 'Encontre o tesouro escondido', done: r.secret });
      if (DL.Quests) DL.Quests.list(this, q);
      if (DL.Divine && DL.Divine.has()) {
        const m = DL.Divine.state().mission;
        if (m && !m.done) q.push({ text: DL.Divine.god().name + ': ' + m.text, prog: m.prog + '/' + m.n, divine: true });
      }
      return q;
    }
    checkQuests() {
      const r = this.rec, f = DL.profile.flags, R = this.R;
      if (r.kills >= 20 && !f['qk' + R.id]) {
        f['qk' + R.id] = true;
        const gold = 40 * R.id;
        DL.profile.gold += gold;
        DL.UI.toast('Missão concluída: Caçador da região! +' + gold + ' ouro', '#7affb0');
        this.giveXP(30 * R.lvl[1]);
      }
      if (r.chests.filter((i) => i < 4).length >= 4 && !f['qc' + R.id]) {
        f['qc' + R.id] = true;
        const it = DL.makeItem({ lvl: R.lvl[1], rarity: Math.max(2, DL.rollRarity(1)), cls: DL.profile.active });
        if (DL.Prog.addItem(it)) DL.UI.toast('Missão concluída: Saqueador! Recompensa: ' + it.name, DL.RARITY[it.rarity].color);
      }
    }

    // ---- Interação -----------------------------------------------------------------------------------
    interact() {
      const p = this.player, L = this.level;
      const near = (o, r = 26) => Math.abs(p.cx - o.x) < r && Math.abs(p.feet - o.y) < 40;
      for (const n of L.npcs) if (near(n, 24)) return this.talk(n);
      for (const c of L.chests) if (!c.opened && !c.hidden && near(c, 20)) return this.openChest(c);
      if (DL.Explore && DL.Explore.interact(this)) return;
      if (DL.Explore && DL.Explore.useAltar(this)) return;
      if (DL.Events && DL.Events.interact(this)) return;
      for (const s of L.signs) if (near(s, 18)) return DL.Game.dialog([{ name: 'Placa', text: s.text }]);
      for (const s of L.shrines) if (near(s)) return this.useShrine(s);
      if (L.portal && L.portal.active && near(L.portal, 24)) {
        A('portal');
        if (L.portal.kind === 'boss') {
          if (this.rec.done && this.R.id !== 8) return DL.Game.confirm('Enfrentar ' + DL.BOSSES[this.R.boss].name + ' novamente?', () => DL.Game.enterBoss());
          return DL.Game.enterBoss();
        }
        if (L.portal.kind === 'return') return DL.Explore.leave(this);
        return DL.Game.toWorldMap();
      }
    }
    talk(n) {
      if (n.onTalk) { n.face = U.sign(this.player.cx - n.x) || n.face; return n.onTalk(this, n); }
      const N = DL.STORY.npcs[n.key];
      n.face = U.sign(this.player.cx - n.x);
      const fmt = (s) => s.replace(/\{(\w+)\}/g, (m, a) => '[' + I.label(a) + ']');
      DL.Game.dialog(N.lines.map((t) => ({ name: N.name, text: fmt(t), npc: n.key })), () => {
        if (N.quest === 'talk' && !DL.profile.flags.talkedElder) {
          DL.profile.flags.talkedElder = true;
          DL.profile.potions.vida += 2;
          DL.UI.toast('Missão concluída! Recebeu 2 Poções de Vida', '#7affb0');
        }
      });
    }
    openChest(c) {
      c.opened = true;
      this.rec.chests.push(c.id);
      DL.profile.stats.chests++;
      A('chest');
      if (DL.Divine) DL.Divine.notify('chest');
      this.drop(c.x, c.y - 10, { kind: 'mat', mat: 'frag', value: 2 + c.tier * 3 });
      FX.burst(c.x, c.y - 8, { n: 30, colors: c.tier === 2 ? ['#ffd23f', '#ffffff', '#ff9aff'] : ['#ffd23f', '#ffffff'], spd: 120, life: 0.8, grav: 100, size: 2, glow: true });
      const lvl = this.R.lvl[1];
      this.dropGold(c.x, c.y - 10, U.randi(10, 25) * lvl * (c.tier + 1));
      const bonus = [0.4, 0.9, 2.5][c.tier];
      const it = DL.makeItem({ lvl, bonus, cls: Math.random() < 0.7 ? DL.profile.active : undefined });
      if (c.tier === 2 && it.rarity < 2) { const it2 = DL.makeItem({ lvl, rarity: 2 + (Math.random() < 0.4 ? 1 : 0), cls: DL.profile.active }); this.drop(c.x, c.y - 10, { kind: 'item', item: it2 }); }
      else this.drop(c.x, c.y - 10, { kind: 'item', item: it });
      if (Math.random() < 0.5) this.drop(c.x, c.y - 10, { kind: 'potion', ptype: Math.random() < 0.7 ? 'vida' : 'mana' });
      if (c.secret) DL.UI.toast('Baú secreto encontrado!', '#ffd23f');
      this.checkQuests();
    }
    useShrine(s) {
      const p = this.player;
      p.hp = p.st.maxHp; p.mp = p.st.maxMp;
      p.status = {};
      this.lastShrine = s.id;
      DL.profile.region = this.R.id;
      DL.profile.checkpoint = { region: this.R.id, shrine: s.id };
      A('save');
      FX.burst(s.x, s.y - 20, { n: 30, colors: ['#9ff3ff', '#ffffff'], spd: 80, life: 0.9, grav: -40, size: 2, glow: true });
      if (DL.Save.write()) { DL.Save.autoMsg = 'Jogo salvo no santuário'; DL.Save.autoT = 2.2; }
      DL.Game.openShrine();
    }

    // ---- Atualização ------------------------------------------------------------------------------------
    update(dt) {
      const slowK = FX.tickSlow(dt);
      const sdt = (FX.hitstop > 0 ? dt * 0.08 : dt) * slowK;
      if (FX.hitstop > 0) FX.hitstop -= dt;
      if (this.revealT > 0) this.revealT -= dt;
      const eSlow = this.enemySlow; this.enemySlow = 1;
      if (DL.Divine && DL.Divine.pending && !this.cutscene && !DL.Game.top()) { const pd = DL.Divine.pending; DL.Divine.pending = null; DL.Divine.appear(this, pd.lines); }
      if (DL.Style) DL.Style.update(this, dt);
      if (DL.Env) DL.Env.update(this, sdt);
      if (DL.Events) DL.Events.update(this, sdt);
      if (DL.Explore) DL.Explore.update(this, sdt);
      if (DL.Music) DL.Music.update(this, dt);
      this.time += sdt;
      DL.profile.stats.time += dt;
      const p = this.player;
      this.hint = null;
      if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
      if (this.ultBanner) { this.ultBanner.t -= dt; if (this.ultBanner.t <= 0) this.ultBanner = null; }
      if (!this.cutscene && !p.dead && I.pressed('interact')) this.interact();
      p.update(sdt, this);
      // convidados: durante a atualização de cada um, ele é "o jogador" do mundo
      this.host = p;
      for (const g of this.guests) { this.player = g; g.update(sdt, this); }
      this.player = p;
      if (this.guests.length) { this.updateRevives(sdt); this.leash(); }
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const tg = this.nearestPlayer(e.cx, e.cy);
        if (Math.abs(e.cx - tg.cx) > 560 && !e.aggro && !e.dead) continue; // fora da tela: dorme
        this.player = tg;
        const alive = e.update(sdt * eSlow, this);
        this.player = p;
        if (!alive) this.enemies.splice(i, 1);
      }
      if (this.boss) {
        this.player = this.nearestPlayer(this.boss.cx, this.boss.cy);
        const alive = this.boss.update(sdt * eSlow, this);
        this.player = p;
        if (!alive) this.boss = null;
      }
      for (let i = this.allies.length - 1; i >= 0; i--) if (!this.allies[i].update(sdt, this)) this.allies.splice(i, 1);
      for (let i = this.projs.length - 1; i >= 0; i--) { const pr = this.projs[i]; if (pr && !pr.update(this, sdt) && this.projs[i] === pr) this.projs.splice(i, 1); }
      for (let i = this.effects.length - 1; i >= 0; i--) { const ef = this.effects[i]; if (ef && !ef.update(sdt, this) && this.effects[i] === ef) this.effects.splice(i, 1); }
      this.updatePickups(sdt);
      // relíquia escondida
      const rl = this.level.relic;
      if (rl && !rl.taken && Math.abs(p.cx - rl.x) < 12 && Math.abs(p.cy - rl.y) < 22) {
        rl.taken = true; this.rec.secret = true;
        DL.Prog.hero().sp += 1;
        A('levelup');
        FX.burst(rl.x, rl.y, { n: 40, colors: ['#ffffff', '#fff6c2', '#9ff3ff'], spd: 120, life: 0.9, grav: 0, size: 2, glow: true });
        DL.UI.toast('Tesouro escondido! Fragmento de Sabedoria: +1 ponto de habilidade', '#fff6c2');
      }
      this.ambient(sdt);
      FX.update(sdt);
      this.updateCam(dt);
    }

    updatePickups(dt) {
      const p = this.player;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const k = this.pickups[i];
        k.t += dt;
        const d = U.dist(k.x, k.y, p.cx, p.cy);
        if (k.t > 0.5 && d < 60 && !p.dead && k.kind === 'gold') {
          k.vx += (p.cx - k.x) * 12 * dt; k.vy += (p.cy - k.y) * 12 * dt;
          k.x += k.vx * dt; k.y += k.vy * dt;
        } else {
          k.vy += 700 * dt;
          k.x += k.vx * dt;
          const ny = k.y + k.vy * dt;
          const tx = Math.floor(k.x / T), ty = Math.floor((ny + 4) / T);
          if (k.vy > 0 && (this.level.solid(tx, ty) || this.level.plat(tx, ty))) { k.y = ty * T - 4; k.vy *= -0.3; k.vx *= 0.6; if (Math.abs(k.vy) < 30) k.vy = 0; }
          else k.y = ny;
          if (this.level.solid(Math.floor(k.x / T), Math.floor(k.y / T))) k.vx *= -0.5;
        }
        if (k.y > this.level.pxH + 20) { this.pickups.splice(i, 1); continue; }
        if (k.t > 0.35 && d < 14 && !p.dead) {
          if (k.kind === 'gold') { DL.profile.gold += k.value; A('coin', 0.5); FX.text(k.x, k.y - 6, '+' + k.value, '#ffd23f'); if (DL.Divine) DL.Divine.notify('gold', k.value); }
          else if (k.kind === 'mat') { DL.profile.mats[k.mat] = (DL.profile.mats[k.mat] || 0) + k.value; A('pickup', 0.5); FX.text(k.x, k.y - 6, '+' + k.value + (k.mat === 'ess' ? ' Essência' : ' Fragmento'), k.mat === 'ess' ? '#5af0ff' : '#c6d0dc'); }
          else if (k.kind === 'potion') { DL.profile.potions[k.ptype]++; A('pickup'); FX.text(k.x, k.y - 6, DL.POTIONS[k.ptype].name, '#ff8a8a'); }
          else if (k.kind === 'item') {
            if (!DL.Prog.addItem(k.item)) { if (k.t > 2) { k.t = 0.4; DL.UI.toast('Inventário cheio! Venda itens no inventário.', '#ff6a6a'); } continue; }
            A('pickup');
            DL.UI.toast('Obteve: ' + k.item.name + ' (' + DL.RARITY[k.item.rarity].name + ')', DL.RARITY[k.item.rarity].color);
          }
          this.pickups.splice(i, 1);
        }
      }
    }

    ambient(dt) {
      const R = this.R, c = this.cam;
      this.ambT += dt;
      const rate = { leaves: 2, fireflies: 3, wind: 4, embers: 8, snow: 14, ash: 6, motes: 6 }[R.ambient] || 0;
      if (Math.random() < rate * dt) {
        const x = c.x + Math.random() * DL.VW, y = c.y + Math.random() * DL.VH;
        switch (R.ambient) {
          case 'leaves': FX.burst(x, c.y - 4, { n: 1, colors: ['#7ac04a', '#c0a040', '#5a9a3a'], spd: 20, life: 6, grav: 12, size: 2, drag: 0.2 }); break;
          case 'fireflies': FX.burst(x, y, { n: 1, colors: ['#d0ff8a', '#ffff9a'], spd: 10, life: 3, grav: -3, size: 1, glow: true }); break;
          case 'wind': FX.burst(c.x + DL.VW, y, { n: 1, color: 'rgba(255,255,255,0.5)', spd: 200, spdMin: 150, angle: Math.PI, spread: 0.1, life: 3, grav: 0, size: 1 }); break;
          case 'embers': FX.burst(x, c.y + DL.VH, { n: 1, colors: ['#ff6a1a', '#ffd23f'], spd: 30, life: 4, grav: -25, size: 1, glow: true }); break;
          case 'snow': FX.burst(x, c.y - 4, { n: 1, colors: ['#ffffff', '#e0f0ff'], spd: 20, life: 8, grav: 15, size: 1, drag: 0.3 }); break;
          case 'ash': FX.burst(x, c.y - 4, { n: 1, colors: ['#6a6070', '#8a8090'], spd: 15, life: 8, grav: 10, size: 1, drag: 0.3 }); break;
          case 'motes': FX.burst(x, y, { n: 1, colors: ['#c04cff', '#ff3a9a'], spd: 8, life: 4, grav: -6, size: 1, glow: true }); break;
        }
      }
    }

    snapCam() {
      const p = this.player;
      this.cam.x = U.clamp(p.cx - DL.VW / 2, 0, Math.max(0, this.level.pxW - DL.VW));
      this.cam.y = U.clamp(p.cy - DL.VH * 0.6, 0, Math.max(0, this.level.pxH - DL.VH));
    }
    /** Mantém o grupo junto: convidados muito longe são puxados para perto do anfitrião. */
    leash() {
      const h = this.player;
      for (const g of this.guests) {
        if (g.dead) continue;
        if (Math.abs(g.cx - h.cx) > DL.VW * 0.9 || g.y > this.level.pxH) { g.x = h.x; g.y = h.y - 4; g.vx = g.vy = 0; g.inv = 1; }
      }
    }
    groupCenter() {
      const ps = this.allPlayers();
      if (!ps.length || !this.guests.length) return { x: this.player.cx, y: this.player.cy, face: this.player.face };
      let x = 0, y = 0;
      for (const pl of ps) { x += pl.cx; y += pl.cy; }
      return { x: x / ps.length, y: y / ps.length, face: 0 };
    }
    updateCam(dt) {
      const p = this.groupCenter();
      let tx = p.x - DL.VW / 2 + p.face * 36;
      let ty = p.y - DL.VH * 0.6;
      if (this.boss && this.boss.intro) tx = (p.x + this.boss.cx) / 2 - DL.VW / 2;
      tx = U.clamp(tx, 0, Math.max(0, this.level.pxW - DL.VW));
      ty = U.clamp(ty, 0, Math.max(0, this.level.pxH - DL.VH));
      this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 5);
      this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 5);
    }

    // ---- Desenho ----------------------------------------------------------------------------------------
    render(g) {
      const sh = FX.shakeOffset();
      const cam = { x: Math.round(this.cam.x + sh.x), y: Math.round(this.cam.y + sh.y) };
      const L = this.level, t = this.time;
      L.drawBg(g, cam);
      if (DL.Scenery) DL.Scenery.drawBack(g, cam, t, L);
      L.drawDecor(g, cam, t);
      L.drawTiles(g, cam, t);
      if (DL.Env) DL.Env.drawBack(g, cam, t, this);
      L.drawObjects(g, cam, t, this);
      if (DL.Scenery) DL.Scenery.drawMid(g, cam, t, L);
      if (DL.Explore) DL.Explore.draw(g, cam, t, this);
      if (this.safeZone) {
        const x = this.safeZone.x - cam.x, y = 14 * T - cam.y;
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = U.rgba('#fff6c2', 0.25 + 0.1 * Math.sin(t * 10));
        g.fillRect(x - this.safeZone.r, 0, this.safeZone.r * 2, y);
        g.globalCompositeOperation = 'source-over';
        P.rect(g, x - this.safeZone.r, y - 2, this.safeZone.r * 2, 2, '#ffffff');
      }
      for (const k of this.pickups) this.drawPickup(g, k, cam, t);
      for (const e of this.effects) if (e.back) e.draw(g, cam, t);
      if (this.boss) this.boss.draw(g, cam, t);
      for (const e of this.enemies) { const x = e.cx - cam.x; if (x > -80 && x < DL.VW + 80) e.draw(g, cam, t); }
      for (const a of this.allies) a.draw(g, cam, t);
      for (const gp of this.guests) gp.draw(g, cam, t);
      this.player.draw(g, cam, t);
      // marcadores dos jogadores no co-op
      if (this.guests.length) for (const pl of this.allPlayers(true)) {
        const col = pl.netColor || '#7affb0';
        const mx = Math.round(pl.cx - cam.x), my = Math.round(pl.y - cam.y - 12);
        P.poly(g, [[mx - 3, my - 3], [mx + 3, my - 3], [mx, my + 1]], col);
      }
      for (const pr of this.projs) pr.draw(g, cam, t);
      for (const e of this.effects) if (!e.back) e.draw(g, cam, t);
      if (DL.Style) DL.Style.drawWorld(g, cam, this, t);
      FX.draw(g, cam);
      if (DL.Scenery) DL.Scenery.drawFront(g, cam, t, L, this);
      if (DL.Env) DL.Env.drawFront(g, cam, t, this);
      if (DL.Scenery) DL.Scenery.drawRays(g, cam, t, L, this);
      FX.drawLighting(g, cam, DL.Env ? DL.Env.darkness(this) : this.R.dark, '#05030a');
      if (FX.tint) { g.fillStyle = U.rgba(FX.tint.col, FX.tint.a); g.fillRect(0, 0, DL.VW, DL.VH); }
      if (DL.Scenery) DL.Scenery.drawVignette(g);
      if (this.boss && this.boss.id === 'maldrak' && this.boss.phase === 3 && !this.boss.dead) {
        g.fillStyle = U.rgba('#ff0000', 0.06 + 0.04 * Math.sin(t * 4));
        g.fillRect(0, 0, DL.VW, DL.VH);
      }
      if (FX.flashT > 0) { g.fillStyle = U.rgba(FX.flashCol, (FX.flashT / FX.flashMax) * 0.6); g.fillRect(0, 0, DL.VW, DL.VH); }
      this.drawCam = cam;
    }
    drawPickup(g, k, cam, t) {
      const x = k.x - cam.x, y = k.y - cam.y;
      if (x < -20 || x > DL.VW + 20) return;
      if (k.kind === 'gold') {
        const w = Math.abs(Math.cos(t * 6 + k.x)) * 3 + 1;
        P.rect(g, x - w / 2, y - 3, w, 6, '#ffcf3a');
        P.rect(g, x - w / 2, y - 3, Math.max(1, w / 2), 6, '#fff0a0');
      } else if (k.kind === 'potion') {
        g.drawImage(S.icons[DL.POTIONS[k.ptype].icon], Math.round(x - 8), Math.round(y - 12));
      } else if (k.kind === 'mat') {
        g.drawImage(S.icons[k.mat === 'ess' ? 'essencia' : 'fragmento'], Math.round(x - 8), Math.round(y - 12));
        FX.light(k.x, k.y - 6, 18, k.mat === 'ess' ? '#5af0ff' : '#c6d0dc', 0.3);
      } else if (k.kind === 'item') {
        const col = DL.RARITY[k.item.rarity].color;
        if (k.item.rarity >= 2) { g.fillStyle = U.rgba(col, 0.25 + 0.1 * Math.sin(t * 5)); g.fillRect(Math.round(x - 2), Math.round(y - 60), 4, 56); }
        P.glow(g, x, y - 6, 14, col, 0.5);
        g.drawImage(S.icons[k.item.icon], Math.round(x - 8), Math.round(y - 14));
        FX.light(k.x, k.y - 6, 26, col, 0.4);
      }
    }
  }
  DL.World = World;
})();
