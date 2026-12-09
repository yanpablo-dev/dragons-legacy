/* =========================================================================
 * Modo administrador (DL.Admin) — ferramenta do criador do jogo.
 * Ativação: abrir o jogo com ?adm=1 no endereço (ou "Jogar (ADM).bat").
 * F8 abre o painel. Permite trocar de deus a qualquer momento, liberar
 * todos os 5 poderes e a árvore divina, energia infinita, sem recarga,
 * invencibilidade, níveis, ouro, itens divinos e atalhos de teste.
 * Fora do modo ADM nada disto existe para o jogador.
 * ========================================================================= */
(function () {
  const U = DL.U, UI = DL.UI, I = DL.Input;
  const G = () => DL.Game;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const Adm = (DL.Admin = { on: /[?&]adm=1/.test(location.search) || DL.DEBUG, infEnergy: false, noCd: false, god: false, oneHit: false });

  // ---- efeitos contínuos ----
  const baseUpd = DL.Divine.update;
  DL.Divine.update = function (W, p, dt) {
    if (Adm.on && p === W.player) {
      if (Adm.infEnergy && DL.Divine.has()) p.divE = DL.Divine.ENERGY_MAX;
      if (Adm.noCd) { p.divCd = 0; if (p.divCds) p.divCds.fill(0); p.specialCd = 0; p.spellCd = 0; p.comboCd = 0; p.mp = p.st.maxMp; p.ult = 100; }
      if (Adm.god) { p.hp = p.st.maxHp; if (p.dead) { p.dead = false; p.state = 'normal'; } }
    }
    return baseUpd.call(this, W, p, dt);
  };
  const baseHit = DL.Combat.hitEnemy;
  DL.Combat.hitEnemy = function (W, e, info) {
    if (Adm.on && Adm.oneHit && e && !e.dead && !e.invuln && (!info.by || info.by === W.player)) info = Object.assign({}, info, { dmg: e.hp * 50 + 1e5 });
    return baseHit.call(this, W, e, info);
  };

  // ---- ações ----
  Adm.setGod = function (id) {
    const p = DL.profile, old = p.divine;
    p.divine = null;
    DL.Divine.choose(id);
    const s = DL.Divine.state();
    if (old) { s.rank = old.rank; s.favor = old.favor; s.pts = old.pts; s.nodes = Object.assign({}, old.nodes); s.trials = old.trials.slice(); s.rewards = old.rewards.slice(); s.secondary = old.secondary !== id ? old.secondary : null; }
    const W = G().world;
    if (W) { W.player.refresh(); W.player.divE = DL.Divine.ENERGY_MAX; }
    UI.toast('[ADM] Herdeiro de ' + DL.GODS[id].name, DL.GODS[id].color);
  };
  Adm.maxDivine = function () {
    if (!DL.Divine.has()) Adm.setGod('zeus');
    const s = DL.Divine.state();
    s.rank = 5; s.trials = [true, true, true, true]; s.favor = 120; s.pts = Math.max(s.pts, 0);
    for (const path of DL.DIVINE_TREE) for (const tier of path.tiers) {
      const nodes = [].concat(tier);
      // ramos exclusivos: escolhe o primeiro
      const pick = nodes.length > 1 && nodes[0].excl ? [nodes[0]] : nodes;
      for (const n of pick) s.nodes[n.id] = n.max || 1;
    }
    const W = G().world;
    if (W) { W.player.refresh(); W.player.divE = DL.Divine.ENERGY_MAX; }
    UI.toast('[ADM] Grau Divino 5, 5 poderes e árvore completa', '#5af0ff');
  };
  Adm.unlockAll = function () {
    const p = DL.profile;
    for (const R of DL.REGIONS) { p.regions[R.id].unlocked = true; }
    for (const el of DL.ELEMENTS) DL.Prog.purifyCrystal(el);
    for (const id of DL.HERO_ORDER) DL.Prog.unlockHero(id);
    UI.toast('[ADM] Regiões, elementos e heróis liberados', '#9ff3ff');
  };
  Adm.levels = function (n) {
    const h = DL.Prog.hero();
    for (let i = 0; i < n && h.lvl < 60; i++) { h.lvl++; h.ap += 3; h.sp++; }
    if (DL.Divine.has()) DL.Divine.state().pts += Math.ceil(n / 2);
    const W = G().world; if (W) W.player.refresh();
    UI.toast('[ADM] Nível ' + h.lvl, '#7affb0');
  };
  Adm.divineItems = function () {
    const lvl = DL.Prog.hero().lvl;
    for (const id of DL.GOD_ORDER) DL.Prog.addItem(DL.makeDivineItem(id, lvl));
    UI.toast('[ADM] 10 itens divinos no inventário', '#5af0ff');
  };
  Adm.castAll = function () {
    const W = G().world;
    if (!W || !DL.Divine.has()) return;
    const p = W.player, Gd = DL.Divine.god();
    for (let i = 0; i < 5; i++) DL.Spells.after(W, i * 1.2, () => { if (!p.dead) DL.Divine.castSlot(W, p, Gd, i, 1); });
  };

  // ---- painel ----
  const ON = (b) => (b ? 'LIGADO' : 'desligado');
  function items() {
    const W = G().world, has = DL.profile && DL.Divine.has();
    const Gd = has ? DL.Divine.god() : null;
    const list = [
      { label: 'Trocar de deus', val: Gd ? Gd.name : '—', act: () => { const i = Gd ? DL.GOD_ORDER.indexOf(Gd.id || DL.Divine.godId()) : -1; Adm.setGod(DL.GOD_ORDER[(i + 1) % DL.GOD_ORDER.length]); }, alt: () => { const i = Gd ? DL.GOD_ORDER.indexOf(DL.Divine.godId()) : 0; Adm.setGod(DL.GOD_ORDER[(i + DL.GOD_ORDER.length - 1) % DL.GOD_ORDER.length]); } },
      { label: 'Liberar todos os poderes', val: has ? 'Grau ' + DL.Divine.state().rank : '', act: Adm.maxDivine },
      { label: 'Energia divina infinita', val: ON(Adm.infEnergy), act: () => (Adm.infEnergy = !Adm.infEnergy) },
      { label: 'Sem recarga (poderes e magias)', val: ON(Adm.noCd), act: () => (Adm.noCd = !Adm.noCd) },
      { label: 'Invencível', val: ON(Adm.god), act: () => (Adm.god = !Adm.god) },
      { label: 'Golpe fatal (mata com 1 hit)', val: ON(Adm.oneHit), act: () => (Adm.oneHit = !Adm.oneHit) },
      { label: 'Testar os 5 poderes em sequência', val: '', act: () => { G().popOverlay(); Adm.castAll(); }, need: W && has },
      { label: 'Ascensão agora', val: '', act: () => { G().popOverlay(); W.player.divE = DL.Divine.ENERGY_MAX; DL.Divine.ascend(W, W.player); }, need: W && has && !W.player.dead },
      { label: '+10 níveis', val: 'Nv ' + (DL.profile ? DL.Prog.hero().lvl : 0), act: () => Adm.levels(10) },
      { label: '+10.000 de ouro e materiais', val: '', act: () => { DL.profile.gold += 10000; DL.profile.mats.frag += 200; DL.profile.mats.ess += 50; UI.toast('[ADM] Ouro e materiais', '#ffd23f'); } },
      { label: 'Itens divinos de todos os deuses', val: '', act: Adm.divineItems },
      { label: 'Liberar regiões, heróis e elementos', val: '', act: Adm.unlockAll },
      { label: 'Ir para o chefe da região', val: '', act: () => { G().popOverlay(); G().enterBoss(W.R.id); }, need: W && W.mode === 'field' },
      { label: 'Abrir todos os segredos da região', val: '', act: () => { for (const s of W.sites || []) DL.Explore.open(W, s); W.revealT = 120; UI.toast('[ADM] Segredos abertos', '#7affe0'); }, need: W && W.mode === 'field' },
    ];
    return list.map((x) => Object.assign(x, { disabled: x.need === false || x.need === null || (x.need === undefined ? !DL.profile : !x.need) }));
  }
  DL.Overlays.admin = {
    pauses: true,
    enter() { this.sel = 0; this.list = items(); this.t = 0; },
    rect(i) { return { x: 150 + (i % 2) * 500, y: 150 + Math.floor(i / 2) * 56, w: 480, h: 48 }; },
    update(dt) {
      this.t += dt;
      const n = this.list.length;
      const mv = (d) => { this.sel = (this.sel + d + n) % n; A('menu'); };
      if (I.pressed('down')) mv(2);
      if (I.pressed('up')) mv(-2);
      if (I.pressed('right')) mv(1);
      if (I.pressed('left')) mv(-1);
      let go = I.pressed('confirm');
      if (I.mouse.moved || I.mouse.clicked) this.list.forEach((it, i) => { const r = this.rect(i); if (UI.hit(r.x, r.y, r.w, r.h)) { if (I.mouse.clicked && this.sel === i) go = true; this.sel = i; } });
      if (I.pressed('back') || (this.t > 0.2 && I.pressed('pause'))) { I.consumeAll(); G().popOverlay(this); return; }
      if (go && this.t > 0.15) {
        const it = this.list[this.sel];
        I.consumeAll();
        if (!it || it.disabled) { A('error'); return; }
        A('select');
        it.act();
        if (G().top() === this) this.list = items();
      }
    },
    draw() {
      const c = UI.ctx;
      c.fillStyle = 'rgba(4,2,8,0.82)'; c.fillRect(0, 0, 1280, 720);
      UI.panel(120, 60, 1040, 600, { title: 'Painel do Administrador' });
      UI.text('Modo ADM · F8 abre/fecha · ←→↑↓ navegar · Enter ativar', 640, 118, { size: 15, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
      this.list.forEach((it, i) => {
        const r = this.rect(i), sel = i === this.sel;
        c.fillStyle = sel ? 'rgba(90,240,255,0.16)' : 'rgba(0,0,0,0.4)'; c.fillRect(r.x, r.y, r.w, r.h);
        c.strokeStyle = sel ? '#5af0ff' : '#3a2a34'; c.lineWidth = sel ? 2 : 1; c.strokeRect(r.x, r.y, r.w, r.h);
        UI.text(it.label, r.x + 14, r.y + 25, { size: 16, fam: UI.FONT_B, col: it.disabled ? '#5a4a54' : '#fff4d0', maxW: 300 });
        if (it.val) UI.text(it.val, r.x + r.w - 14, r.y + 25, { size: 15, fam: UI.FONT_B, align: 'right', col: it.val === 'LIGADO' ? '#7affb0' : it.val === 'desligado' ? '#8a7a70' : '#5af0ff' });
      });
      UI.text('“Trocar de deus” avança pelos 10 deuses a cada Enter. Poderes: teclas 1 a 5 · Ascensão: segurar R', 640, 640, { size: 13, align: 'center', fam: UI.FONT_B, col: '#8a7a70' });
    },
  };

  // ---- tecla F8 ----
  window.addEventListener('keydown', (e) => {
    if (!Adm.on || e.code !== 'F8') return;
    e.preventDefault();
    const ov = G().top && G().top();
    if (ov && ov.name === 'admin') { G().popOverlay(ov); return; }
    if (!DL.profile) { UI.toast('[ADM] Comece ou carregue um jogo primeiro', '#ff6a6a'); return; }
    G().pushOverlay('admin');
  }, true);
  // indicador discreto na tela
  const baseHud = DL.HUD.draw;
  DL.HUD.draw = function (W, dt) {
    baseHud.call(this, W, dt);
    if (!Adm.on || Adm.quiet) return;
    const flags = [Adm.infEnergy && '∞ energia', Adm.noCd && 'sem recarga', Adm.god && 'invencível', Adm.oneHit && 'golpe fatal'].filter(Boolean);
    UI.text('ADM [F8]' + (flags.length ? ' · ' + flags.join(' · ') : ''), 640, 712, { size: 12, align: 'center', fam: UI.FONT_B, col: '#5af0ff', alpha: 0.75 });
  };
})();
