/* =========================================================================
 * Núcleo do jogo (DL.Game): inicialização, laço principal, resolução
 * adaptável, máquina de estados (telas e sobreposições) e transições
 * entre regiões, chefes, mapa, fim de jogo e final.
 * ========================================================================= */
(function () {
  const U = DL.U, I = DL.Input, UI = DL.UI, S = DL.Sprites, FX = DL.FX;
  const G = (DL.Game = { screen: null, screenName: '', overlays: [], world: null, fadeA: 0, fadeFn: null, card: null });

  let canvas, ctx, low, lowCtx;
  let scale = 1, ox = 0, oy = 0, dpr = 1;
  let last = 0, fpsAcc = 0, fpsN = 0, fps = 60;

  // ---- Resolução adaptável --------------------------------------------------------------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / DL.UIW, canvas.height / DL.UIH);
    ox = Math.floor((canvas.width - DL.UIW * scale) / 2);
    oy = Math.floor((canvas.height - DL.UIH * scale) / 2);
    G.view = { ox, oy, scale };
  }
  G.toUI = (px, py) => ({ x: (px - ox) / scale, y: (py - oy) / scale });
  /** Mundo (pixels da fase) → coordenadas da interface 1280x720. */
  G.toScreenUI = (wx, wy) => {
    const cam = (G.world && G.world.drawCam) || { x: 0, y: 0 };
    const r = DL.Cinema ? DL.Cinema.src(cam) : { x: 0, y: 0, z: 1 };
    return { x: (wx - cam.x - r.x) * r.z * (DL.UIW / DL.VW), y: (wy - cam.y - r.y) * r.z * (DL.UIH / DL.VH) };
  };
  G.toggleFullscreen = function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => UI.toast('Tela cheia indisponível', '#ff6a6a'));
  };

  // ---- Telas e sobreposições ---------------------------------------------------------------
  G.setScreen = function (name, arg) {
    G.overlays = [];
    G.screenName = name;
    G.screen = DL.Screens[name] || null;
    if (name !== 'play') { G.world = null; I.combat = false; }
    if (G.screen && G.screen.enter) G.screen.enter(arg);
    I.consumeAll();
  };
  G.pushOverlay = function (name, arg) {
    const proto = DL.Overlays[name];
    const ov = Object.create(proto);
    ov.name = name;
    G.overlays.push(ov);
    if (ov.enter) ov.enter(arg || {});
    I.consumeAll();
    return ov;
  };
  /** Remove a sobreposição indicada (ou a do topo). */
  G.popOverlay = function (ov) {
    if (ov) { const i = G.overlays.indexOf(ov); if (i >= 0) G.overlays.splice(i, 1); }
    else G.overlays.pop();
    I.consumeAll();
  };
  G.closeOverlays = function () { G.overlays = []; I.consumeAll(); };
  G.top = () => G.overlays[G.overlays.length - 1];

  /** Transição com escurecimento. */
  G.fade = function (fn) {
    if (G.fadeFn) return;
    G.fadeFn = fn; G.fadeDir = 1;
  };

  // ---- API usada pelo mundo -------------------------------------------------------------------
  G.dialog = function (lines, onDone, cine) {
    if (!lines || !lines.length) { if (onDone) onDone(); return; }
    G.pushOverlay('dialog', { lines, cb: onDone, cine });
  };
  G.confirm = function (text, yes, no) { G.pushOverlay('confirm', { text, yes, no }); };
  G.openShrine = function () { G.pushOverlay('shrine'); };
  G.gameOver = function () { G.pushOverlay('gameover'); };

  // ---- Fluxo do jogo ----------------------------------------------------------------------------
  G.newGame = function () { G.fade(() => G.setScreen('intro')); };
  G.startNewProfile = function (hero) {
    DL.profile = DL.Prog.newProfile(hero);
    DL.Save.write();
    G.fade(() => G.enterRegion(1));
  };
  G.continueGame = function () {
    const p = DL.Save.load();
    if (!p) return UI.toast('Não foi possível carregar o jogo salvo', '#ff6a6a');
    DL.profile = p;
    G.fade(() => {
      const cp = p.checkpoint;
      if (cp && p.regions[cp.region] && p.regions[cp.region].unlocked && !p.finished) G.enterRegion(cp.region, { shrine: cp.shrine });
      else G.toWorldMap(true);
    });
  };
  G.enterRegion = function (id, opts = {}) {
    const R = DL.region(id);
    const first = !DL.profile.regions[id].visited;
    DL.profile.region = id;
    G.overlays = [];
    G.screenName = 'play';
    G.screen = DL.Screens.play;
    G.world = new DL.World(id, 'field', opts);
    I.combat = true;
    I.consumeAll();
    G.card = { title: R.name, sub: R.sub, t: 3.2 };
    if (first && id > 1) setTimeout(() => { if (G.world && G.world.R.id === id && !G.top()) G.dialog([{ name: R.name, text: DL.STORY.regionIntro[id], col: '#9ff3ff' }]); }, 1400);
    if (first && id === 1) setTimeout(() => { if (G.world && !G.top()) G.dialog([{ name: 'Narrador', text: 'Eldoria precisa de você. Fale com o Ancião Thalor (o senhor com o ponto de exclamação) para começar.', col: '#9ff3ff' }]); }, 1200);
    DL.Save.write();
  };
  G.enterBoss = function () {
    const W = G.world, p = W.player;
    const opts = { hp: p.hp / p.st.maxHp, mp: p.mp / p.st.maxMp, ult: p.ult };
    const id = W.R.id;
    G.fade(() => {
      G.overlays = [];
      G.world = new DL.World(id, 'boss', opts);
      I.combat = true;
      G.card = null;
    });
  };
  G.toWorldMap = function (noFade) {
    DL.Save.write();
    const go = () => G.setScreen('worldmap');
    if (noFade === true) go(); else G.fade(go);
  };
  G.respawn = function () {
    const W = G.world, p = DL.profile;
    const lost = Math.floor(p.gold * 0.1);
    p.gold -= lost;
    if (lost) UI.toast('Perdeu ' + lost + ' de ouro', '#ffd23f');
    const id = W ? W.R.id : p.region;
    const cp = p.checkpoint;
    const shrine = cp && cp.region === id ? cp.shrine : W && W.mode === 'boss' ? 1 : 0;
    G.fade(() => G.enterRegion(id, { shrine }));
  };
  G.startEnding = function () {
    DL.Save.write();
    G.fade(() => G.setScreen('ending'));
  };

  // ---- Tela de jogo -------------------------------------------------------------------------------
  DL.Screens.play = {
    update(dt) {
      const W = G.world;
      const top = G.top();
      if (top) return;
      if (I.pressed('pause')) { DL.Audio.sfx('menu'); return G.pushOverlay('pause'); }
      if (I.pressed('inventory')) { DL.Audio.sfx('menu'); return G.pushOverlay('heromenu'); }
      if (I.pressed('map')) { DL.Audio.sfx('menu'); return G.pushOverlay('heromenu', { tab: 4 }); }
      W.update(dt);
      DL.Cinema.update(dt);
    },
    draw(dt) {
      const W = G.world;
      W.render(lowCtx);
      // mundo pixelado ampliado
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const r = DL.Cinema.src(W.drawCam);
      ctx.drawImage(low, r.x, r.y, r.w, r.h, ox, oy, DL.UIW * scale, DL.UIH * scale);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      FX.drawTexts(ctx, G.toScreenUI, 1);
      if (G.card) {
        G.card.t -= dt;
        const a = Math.min(1, G.card.t, (3.2 - G.card.t) * 2);
        if (G.card.t <= 0) G.card = null;
        else {
          UI.text(G.card.title, 640, 200, { size: 54, align: 'center', col: UI.GOLD, alpha: Math.max(0, a), lw: 8 });
          UI.text(G.card.sub, 640, 250, { size: 22, align: 'center', fam: UI.FONT_B, alpha: Math.max(0, a) });
        }
      }
      if (!G.top() || G.top().name !== 'gameover') DL.HUD.draw(W, dt);
    },
  };

  // ---- Laço principal ---------------------------------------------------------------------------
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    UI.t += dt;
    I.update();
    if (DL.Net && DL.Net.update) try { DL.Net.update(dt); } catch (e) { console.error(e); }

    // transição
    if (G.fadeFn) {
      G.fadeA += dt * 3.5 * G.fadeDir;
      if (G.fadeDir > 0 && G.fadeA >= 1) { G.fadeA = 1; const f = G.fadeFn; G.fadeDir = -1; try { f(); } catch (e) { console.error(e); } }
      if (G.fadeDir < 0 && G.fadeA <= 0) { G.fadeA = 0; G.fadeFn = null; }
    }
    // atualização (a sobreposição do topo recebe a entrada)
    try {
      const top = G.top();
      if (!G.fadeFn || G.fadeDir < 0) {
        if (top) {
          top.update(dt);
          if (G.screenName === 'play' && G.world && top.pauses === false) G.world.update(dt);
        } else if (G.screen) G.screen.update(dt);
      }
    } catch (e) { console.error(e); }

    // desenho
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    try {
      if (G.screen) G.screen.draw(dt);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      for (const ov of G.overlays) ov.draw(dt);
      UI.drawToasts(dt);
      if (DL.Net && DL.Net.drawUI) DL.Net.drawUI(dt);
    } catch (e) { console.error(e); }
    if (G.fadeA > 0) { ctx.fillStyle = 'rgba(0,0,0,' + G.fadeA + ')'; ctx.fillRect(0, 0, DL.UIW, DL.UIH); }
    if (DL.settings.fps) UI.text(fps + ' FPS', 1270, 712, { size: 13, align: 'right', fam: UI.FONT_B, col: '#7affb0' });
    I.endFrame();
  }

  // ---- Atalhos de depuração (?debug=1) ------------------------------------------------------------
  function debugKeys(e) {
    if (!DL.DEBUG || !DL.profile) return;
    const W = G.world;
    if (e.code === 'F2') { // tudo liberado
      for (const R of DL.REGIONS) DL.profile.regions[R.id].unlocked = true;
      for (const el of DL.ELEMENTS) DL.Prog.purifyCrystal(el);
      for (const id of DL.HERO_ORDER) DL.Prog.unlockHero(id);
      UI.toast('[debug] regiões, elementos e heróis liberados', '#9ff3ff');
    }
    if (e.code === 'F3' && W) { const h = DL.Prog.hero(); for (let i = 0; i < 5; i++) { h.lvl++; h.ap += 3; h.sp++; } W.player.refresh(); UI.toast('[debug] +5 níveis', '#9ff3ff'); }
    if (e.code === 'F4' && W) { if (W.mode === 'field') G.enterBoss(); else if (W.boss) W.boss.hp = Math.max(1, W.boss.hp - W.boss.maxHp * 0.2); }
    if (e.code === 'F6' && W) { W.player.hp = W.player.st.maxHp; W.player.mp = W.player.st.maxMp; W.player.ult = 100; }
    if (e.code === 'F7') { DL.profile.regions[8].unlocked = true; G.enterRegion(8); }
    if (['F2', 'F3', 'F4', 'F6', 'F7'].includes(e.code)) e.preventDefault();
  }

  // ---- Inicialização -------------------------------------------------------------------------------
  G.boot = async function () {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    UI.ctx = ctx;
    low = document.createElement('canvas');
    low.width = DL.VW; low.height = DL.VH;
    lowCtx = low.getContext('2d');
    lowCtx.imageSmoothingEnabled = false;
    resize();
    window.addEventListener('resize', resize);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', debugKeys);
    I.bindCanvas(canvas, G.toUI);
    const status = document.getElementById('loading-status');
    const step = (t) => { if (status) status.textContent = t; return new Promise((r) => setTimeout(r, 16)); };
    await step('Carregando fontes...');
    try { await Promise.race([Promise.all([document.fonts.load('700 20px Cinzel'), document.fonts.load('900 20px Cinzel')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fontes de reserva */ }
    await step('Forjando heróis e monstros...');
    S.buildAll();
    await step('Preparando Eldoria...');
    DL.Save.loadSettings();
    G.canvas = canvas; G.low = low;
    const ld = document.getElementById('loading');
    if (ld) ld.remove();
    G.setScreen('title');
    if (DL.Net && DL.Net.init) DL.Net.init();
    last = performance.now();
    requestAnimationFrame(frame);
  };
  window.addEventListener('load', () => G.boot().catch((e) => {
    console.error(e);
    const s = document.getElementById('loading-status');
    if (s) s.textContent = 'Erro ao iniciar: ' + e.message;
  }));
})();
