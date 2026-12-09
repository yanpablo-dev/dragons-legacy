/* =========================================================================
 * Interface: telas e sobreposições.
 * Telas (DL.Screens): título, introdução, seleção de herói, galeria,
 *   mapa do mundo, fim de jogo, final e créditos.
 * Sobreposições (DL.Overlays): pausa, menu do herói (inventário,
 *   atributos, habilidades, heróis, missões), configurações, santuário,
 *   loja, diálogo e confirmação.
 * Cada tela/sobreposição: { enter(), update(dt), draw(dt) }.
 * ========================================================================= */
(function () {
  const U = DL.U, UI = DL.UI, I = DL.Input, S = DL.Sprites;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const G = () => DL.Game;
  const Screens = (DL.Screens = {});
  const Overlays = (DL.Overlays = {});

  // =====================================================================
  //  Cenas ilustradas (introdução e final) — desenho procedural em 1280x720
  // =====================================================================
  function sky(c, top, bot) {
    const gr = c.createLinearGradient(0, 0, 0, 720);
    gr.addColorStop(0, top); gr.addColorStop(1, bot);
    c.fillStyle = gr; c.fillRect(0, 0, 1280, 720);
  }
  function mountains(c, col, base, amp, seed) {
    const r = U.rng(seed);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, 720);
    for (let x = 0; x <= 1280; x += 40) c.lineTo(x, base - r() * amp - Math.sin(x * 0.006 + seed) * amp * 0.5);
    c.lineTo(1280, 720); c.fill();
  }
  function crystal(c, x, y, s, col, a = 1) {
    c.save(); c.globalAlpha = a;
    const g = c.createRadialGradient(x, y, 0, x, y, s * 3);
    g.addColorStop(0, U.rgba(col, 0.6)); g.addColorStop(1, U.rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x + s * 0.7, y - s * 0.3); c.lineTo(x + s * 0.5, y + s); c.lineTo(x - s * 0.5, y + s); c.lineTo(x - s * 0.7, y - s * 0.3); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.beginPath(); c.moveTo(x, y - s * 1.6); c.lineTo(x + s * 0.2, y - s * 0.2); c.lineTo(x - s * 0.3, y + s * 0.6); c.lineTo(x - s * 0.7, y - s * 0.3); c.fill();
    c.restore();
  }
  function sprite(c, img, ax, ay, x, y, s, flip) {
    c.imageSmoothingEnabled = false;
    c.save(); c.translate(Math.round(x), Math.round(y)); if (flip) c.scale(-1, 1);
    c.drawImage(img, -ax * s, -ay * s, img.width * s, img.height * s);
    c.restore();
  }
  function drawDragon(c, key, pose, t, x, y, s, flip, alpha = 1) {
    const set = S.mob(key);
    c.globalAlpha = alpha;
    sprite(c, S.mobFrame(key, pose, t, 6), set.ax, set.ay, x, y, s, flip);
    c.globalAlpha = 1;
  }
  const SCENES = {
    crystals(c, t, k) {
      sky(c, '#0a0a20', '#2a1a40');
      mountains(c, '#1a1430', 560, 120, 3);
      mountains(c, '#120c20', 640, 80, 9);
      DL.ELEMENTS.forEach((el, i) => {
        const a = (i / 6) * Math.PI * 2 + t * 0.3;
        crystal(c, 640 + Math.cos(a) * 220, 330 + Math.sin(a) * 90, 26 + Math.sin(t * 2 + i) * 3, DL.ELEM[el].color);
      });
    },
    eyes(c, t) {
      sky(c, '#05020a', '#140810');
      mountains(c, '#0c0610', 520, 160, 5);
      const o = Math.min(1, t / 2.5) * (0.75 + 0.25 * Math.sin(t * 3));
      for (const dx of [-90, 90]) {
        const g = c.createRadialGradient(640 + dx, 380, 0, 640 + dx, 380, 120);
        g.addColorStop(0, U.rgba('#ff2a1a', 0.7 * o)); g.addColorStop(1, 'rgba(255,0,0,0)');
        c.fillStyle = g; c.fillRect(640 + dx - 120, 260, 240, 240);
        c.fillStyle = U.rgba('#ffcc40', o);
        c.beginPath(); c.ellipse(640 + dx, 380, 46, 14, dx > 0 ? -0.2 : 0.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#100000';
        c.fillRect(640 + dx - 4, 368, 8, 24);
      }
    },
    corrupt(c, t) {
      sky(c, '#180818', '#401020');
      mountains(c, '#200a18', 600, 100, 4);
      DL.ELEMENTS.forEach((el, i) => {
        const x = 230 + i * 165, y = 360 + Math.sin(t * 2 + i) * 8;
        const k = U.clamp(t / 3 - i * 0.1, 0, 1);
        crystal(c, x, y, 28, U.mix(DL.ELEM[el].color, '#3a0a3a', k));
        if (k > 0.2) for (let j = 0; j < 4; j++) { c.fillStyle = U.rgba('#a020ff', 0.5); c.fillRect(x - 20 + ((t * 40 + j * 13 + i * 7) % 40), y - 60 - ((t * 60 + j * 21) % 60), 4, 4); }
      });
      drawDragon(c, 'maldrak', 'fly', t, 640, 260, 1.6, false, 0.35);
    },
    monsters(c, t) {
      sky(c, '#100a14', '#3a1a1a');
      mountains(c, '#1a0e14', 520, 140, 8);
      c.fillStyle = '#0a060a'; c.fillRect(0, 600, 1280, 120);
      const list = [['goblin', 200], ['lobo', 380], ['troll', 560], ['esqueleto', 760], ['aranha_gigante', 940], ['orc', 1110]];
      list.forEach(([k, x], i) => {
        const set = S.mob(k);
        c.globalAlpha = 0.9;
        sprite(c, S.mobFrame(k, 'run', t + i * 0.3, 7), set.ax, set.ay, x + Math.sin(t + i) * 10, 600, 3, i % 2 === 0);
        c.globalAlpha = 1;
      });
      c.fillStyle = 'rgba(80,0,0,0.25)'; c.fillRect(0, 0, 1280, 720);
    },
    heroes(c, t) {
      sky(c, '#2a3a6a', '#e0a070');
      mountains(c, '#3a4a6a', 520, 100, 2);
      mountains(c, '#2a3048', 600, 60, 6);
      c.fillStyle = '#2a2a20'; c.fillRect(0, 620, 1280, 100);
      DL.HERO_ORDER.forEach((id, i) => {
        const set = S.heroes[id];
        sprite(c, S.heroFrame(id, 'idle', t + i * 0.2, 5), set.ax, set.ay, 200 + i * 176, 622, 4, false);
      });
    },
    fall(c, t) {
      sky(c, '#200808', '#601a10');
      mountains(c, '#2a0c0c', 560, 120, 11);
      const k = Math.min(1, t / 4);
      drawDragon(c, 'maldrak3', 'dead', Math.min(t, 1.5), 640, 520 + k * 60, 2.4, false, 1 - k * 0.6);
      for (let i = 0; i < 30; i++) { c.fillStyle = U.rgba(i % 2 ? '#ffd23f' : '#ff6a1a', 0.6); c.fillRect((i * 97 + t * 50) % 1280, 720 - ((t * 80 + i * 53) % 720), 3, 3); }
    },
    sunrise(c, t) {
      const k = Math.min(1, t / 5);
      sky(c, U.mix('#1a2a5a', '#6ab0f0', k), U.mix('#ff8a4a', '#fff0c0', k));
      const sy = 560 - k * 200;
      const g = c.createRadialGradient(640, sy, 0, 640, sy, 300);
      g.addColorStop(0, 'rgba(255,240,180,0.9)'); g.addColorStop(0.2, 'rgba(255,220,140,0.5)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
      c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(640, sy, 60, 0, Math.PI * 2); c.fill();
      mountains(c, '#4a7a5a', 560, 100, 2);
      mountains(c, '#2e5a3a', 640, 60, 6);
    },
  };
  /** Exibe slides com texto em máquina de escrever. */
  class Slides {
    constructor(slides, onDone, music) { this.slides = slides; this.onDone = onDone; this.music = music; }
    enter() { this.i = 0; this.t = 0; this.chars = 0; this.fade = 0; if (this.music) DL.Audio.music(this.music); }
    update(dt) {
      this.t += dt; this.chars += dt * 38;
      const s = this.slides[this.i];
      if (I.pressed('back')) { A('back'); I.consumeAll(); return this.onDone(); }
      if (I.pressed('confirm') || I.mouse.clicked) {
        I.consumeAll();
        if (this.chars < s.text.length) this.chars = s.text.length;
        else this.next();
      }
      if (this.chars > s.text.length + 160) this.next();
    }
    next() {
      A('menu');
      this.i++; this.t = 0; this.chars = 0;
      if (this.i >= this.slides.length) { this.i = this.slides.length - 1; this.onDone(); }
    }
    draw() {
      const c = UI.ctx, s = this.slides[this.i];
      (SCENES[s.scene] || SCENES.crystals)(c, this.t);
      const a = Math.min(1, this.t * 1.5);
      c.fillStyle = U.rgba('#000000', 1 - a); c.fillRect(0, 0, 1280, 720);
      // barras de cinema
      c.fillStyle = '#000'; c.fillRect(0, 0, 1280, 56); c.fillRect(0, 610, 1280, 110);
      UI.para(s.text.slice(0, Math.floor(this.chars)), 140, 630, 1000, { size: 24, col: '#f4ead0', align: 'left' });
      UI.text('[' + I.label('confirm') + '] avançar   [' + I.label('back') + '] pular', 1260, 30, { size: 14, align: 'right', fam: UI.FONT_B, col: '#8a7a6a' });
      for (let k = 0; k < this.slides.length; k++) { c.fillStyle = k === this.i ? UI.GOLD : '#4a3a3a'; c.fillRect(640 - this.slides.length * 12 + k * 24, 34, 16, 4); }
    }
  }

  // =====================================================================
  //  Tela de título
  // =====================================================================
  function titleBackdrop(c, t) {
    sky(c, '#0a0618', '#5a1a20');
    const g = c.createRadialGradient(640, 640, 0, 640, 640, 700);
    g.addColorStop(0, 'rgba(255,90,30,0.35)'); g.addColorStop(1, 'rgba(255,90,30,0)');
    c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
    // estrelas
    const r = U.rng(42);
    for (let i = 0; i < 90; i++) { c.fillStyle = U.rgba('#ffffff', 0.3 + 0.5 * Math.abs(Math.sin(t + i))); c.fillRect(r() * 1280, r() * 330, 2, 2); }
    mountains(c, '#2a1020', 470, 150, 1);
    drawDragon(c, 'maldrak', 'fly', t, 960 + Math.sin(t * 0.5) * 30, 470 + Math.sin(t * 0.8) * 16, 1.6, false, 0.92);
    mountains(c, '#1a0a14', 560, 110, 3);
    mountains(c, '#0e060c', 650, 70, 7);
  }
  function logo(y) {
    UI.text("DRAGON'S LEGACY", 640, y, { size: 78, align: 'center', col: '#ffd890', glow: '#ff6a1a', glowR: 30, lw: 10 });
    UI.text('A Lenda dos Seis Elementos', 640, y + 64, { size: 28, align: 'center', col: '#e6c8a0', lw: 5 });
    DL.ELEMENTS.forEach((el, i) => crystal(UI.ctx, 640 - 150 + i * 60, y + 108, 9 + Math.sin(UI.t * 3 + i) * 1.5, DL.ELEM[el].color));
  }

  Screens.title = {
    enter() {
      DL.Audio.music('title');
      I.combat = false;
      const has = DL.Save.has();
      const sum = DL.Save.summary();
      this.menu = new UI.ListMenu([
        { label: 'Novo Jogo', desc: 'Comece a lenda desde o início.', action: () => (has ? G().confirm('Começar um novo jogo apaga o progresso salvo. Continuar?', () => G().newGame()) : G().newGame()) },
        { label: 'Continuar', disabled: !has, desc: sum ? `${sum.hero} · Nível ${sum.lvl} · ${sum.region} · ${fmtTime(sum.time)}` : 'Nenhum jogo salvo.', action: () => G().continueGame() },
        { label: 'Multijogador', desc: 'Co-op com até 4 PCs na mesma rede.', action: () => G().pushOverlay('coop') },
        { label: 'Heróis', desc: 'Conheça os seis heróis lendários.', action: () => G().setScreen('gallery') },
        { label: 'Configurações', desc: 'Volume, tela, efeitos e controles.', action: () => G().pushOverlay('settings') },
        { label: 'Créditos', desc: 'Quem forjou esta lenda.', action: () => G().setScreen('credits') },
      ], { x: 640, y: 330, w: 380, h: 46, gap: 10, sel: has ? 1 : 0 });
    },
    update() { this.menu.update(); },
    draw(dt) {
      titleBackdrop(UI.ctx, UI.t);
      UI.drawEmbers(dt);
      logo(130);
      this.menu.draw();
      UI.text('Teclado, mouse ou controle · ' + (I.padName ? 'Controle conectado' : 'Pressione qualquer botão do controle para usá-lo'), 640, 700, { size: 13, align: 'center', fam: UI.FONT_B, col: '#8a7a6a', weight: '400' });
      UI.text('v1.0', 1266, 700, { size: 12, align: 'right', fam: UI.FONT_B, col: '#6a5a5a' });
    },
  };
  function fmtTime(s) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + 'h ' : '') + m + 'min'; }

  // =====================================================================
  //  Galeria / seleção de heróis
  // =====================================================================
  function heroCard(id, x, y, sel, locked) {
    const c = UI.ctx, H = DL.HEROES[id];
    UI.panel(x, y, 190, 270, { alpha: sel ? 0.98 : 0.8, top: sel ? '#3a2030' : '#2a2030' });
    const set = S.heroes[id];
    if (locked) c.filter = 'brightness(0.15)';
    sprite(c, S.heroFrame(id, sel && !locked ? 'run' : 'idle', UI.t, 9), set.ax, set.ay, x + 95, y + 190, 4, false);
    c.filter = 'none';
    UI.text(locked ? '???' : H.name, x + 95, y + 222, { size: 17, align: 'center', col: sel ? '#fff4d0' : UI.GOLD, maxW: 176 });
    UI.text(locked ? H.unlock.text : H.title, x + 95, y + 246, { size: 12, align: 'center', fam: UI.FONT_B, weight: '400', col: '#c8b8a0', maxW: 176 });
    if (sel) { c.strokeStyle = '#fff4d0'; c.lineWidth = 3; c.strokeRect(x - 4, y - 4, 198, 278); }
  }
  function heroDetail(id, x, y, w) {
    const H = DL.HEROES[id];
    UI.panel(x, y, w, 220, { alpha: 0.9 });
    UI.text(H.name + ' — ' + H.title, x + 24, y + 30, { size: 22, col: UI.GOLD });
    const b = H.base;
    const rows = [['Vida', b.hp, 170], ['Mana', b.mp, 120], ['Força', b.str, 18], ['Magia', b.mag, 18], ['Defesa', b.def, 15], ['Velocidade', b.spd, 1.3]];
    rows.forEach(([n, v, m], i) => {
      const yy = y + 62 + i * 24;
      UI.text(n, x + 24, yy, { size: 14, fam: UI.FONT_B, col: '#c8b8a0' });
      UI.bar(x + 120, yy - 6, 150, 12, v, m, ['#d0303a', '#3a6aff', '#ff8a3a', '#b77aff', '#8a9aaa', '#7affb0'][i]);
    });
    const tx = x + 300, tw = w - 324;
    UI.text('Especial: ' + H.special.name, tx, y + 62, { size: 15, col: '#9ff3ff' });
    UI.para(H.special.desc, tx, y + 74, tw, { size: 14 });
    UI.text('Ultimate: ' + H.ultimate.name, tx, y + 122, { size: 15, col: '#ffd23f' });
    UI.para(H.ultimate.desc, tx, y + 134, tw, { size: 14 });
    UI.text('Estilo: ' + { melee: 'corpo a corpo', ranged: 'à distância', caster: 'mágico' }[H.style] + ' · Afinidade: ' + DL.ELEM[H.affinity].name, tx, y + 190, { size: 13, fam: UI.FONT_B, col: '#c8b8a0' });
  }
  function makeHeroPicker(select) {
    return {
      enter() { this.sel = 0; if (!select) DL.Audio.music('title'); },
      update() {
        const n = DL.HERO_ORDER.length;
        if (I.pressed('left')) { this.sel = (this.sel + n - 1) % n; A('menu'); }
        if (I.pressed('right')) { this.sel = (this.sel + 1) % n; A('menu'); }
        if (I.mouse.moved || I.mouse.clicked) DL.HERO_ORDER.forEach((id, i) => { if (UI.hit(22 + i * 208, 110, 190, 270)) { if (this.sel !== i) A('menu'); this.sel = i; } });
        const id = DL.HERO_ORDER[this.sel];
        if (select && (I.pressed('confirm') || (I.mouse.clicked && UI.hit(22 + this.sel * 208, 110, 190, 270)))) {
          I.consumeAll();
          if (DL.HEROES[id].unlock.start) { A('select'); G().startNewProfile(id); } else A('error');
        }
        if (I.pressed('back')) { A('back'); I.consumeAll(); G().setScreen('title'); }
      },
      draw(dt) {
        titleBackdrop(UI.ctx, UI.t);
        UI.ctx.fillStyle = 'rgba(0,0,0,0.45)'; UI.ctx.fillRect(0, 0, 1280, 720);
        UI.drawEmbers(dt);
        UI.text(select ? 'Escolha seu herói' : 'Os Heróis Lendários', 640, 56, { size: 40, align: 'center', col: UI.GOLD });
        DL.HERO_ORDER.forEach((id, i) => heroCard(id, 22 + i * 208, 110, i === this.sel, select && !DL.HEROES[id].unlock.start));
        heroDetail(DL.HERO_ORDER[this.sel], 60, 420, 1160);
        const id = DL.HERO_ORDER[this.sel];
        const msg = select ? (DL.HEROES[id].unlock.start ? `[${I.label('confirm')}] Escolher   [${I.label('back')}] Voltar   — os outros heróis se juntam a você durante a jornada` : 'Este herói é desbloqueado durante a campanha: ' + DL.HEROES[id].unlock.text) : `[←/→] Navegar   [${I.label('back')}] Voltar`;
        UI.text(msg, 640, 680, { size: 15, align: 'center', fam: UI.FONT_B, col: '#d8c8a8' });
      },
    };
  }
  Screens.gallery = makeHeroPicker(false);
  Screens.heroselect = makeHeroPicker(true);

  Screens.intro = new Slides(DL.STORY.intro, () => G().setScreen('heroselect'), 'title');
  Screens.ending = new Slides(DL.STORY.ending, () => G().setScreen('credits'), 'victory');

  // =====================================================================
  //  Créditos
  // =====================================================================
  Screens.credits = {
    enter() { this.y = 760; if (!(DL.profile && DL.profile.finished)) DL.Audio.music('title'); else setTimeout(() => DL.Audio.music('title'), 6000); },
    update(dt) {
      this.y -= dt * (I.down('confirm') ? 160 : 45);
      if (I.pressed('back') || this.y < -DL.STORY.credits.length * 110 - 200) { I.consumeAll(); G().setScreen('title'); }
    },
    draw(dt) {
      titleBackdrop(UI.ctx, UI.t);
      UI.ctx.fillStyle = 'rgba(0,0,0,0.6)'; UI.ctx.fillRect(0, 0, 1280, 720);
      UI.drawEmbers(dt, '#ffd23f');
      DL.STORY.credits.forEach(([a, b], i) => {
        const y = this.y + i * 110;
        if (y < -60 || y > 780) return;
        UI.text(a, 640, y, { size: i === 0 ? 48 : 22, align: 'center', col: UI.GOLD });
        UI.text(b, 640, y + (i === 0 ? 48 : 32), { size: i === 0 ? 24 : 18, align: 'center', fam: UI.FONT_B, col: '#f4ead0' });
      });
      if (DL.profile && DL.profile.finished) {
        const st = DL.profile.stats;
        UI.text(`Inimigos derrotados: ${st.kills} · Chefes: ${st.bosses} · Baús: ${st.chests} · Quedas: ${st.deaths} · Tempo: ${fmtTime(st.time)}`, 640, 700, { size: 14, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
      }
    },
  };

  // =====================================================================
  //  Mapa do mundo
  // =====================================================================
  const NODES = [[150, 560], [300, 430], [470, 520], [610, 380], [790, 470], [930, 320], [1080, 430], [1120, 200]];
  Screens.worldmap = {
    enter() {
      I.combat = false;
      DL.Audio.music('title');
      const p = DL.profile;
      this.sel = U.clamp((p.region || 1) - 1, 0, 7);
      this.anim = 0;
    },
    update(dt) {
      this.anim += dt;
      const regs = DL.profile.regions;
      const ok = (i) => regs[i + 1].unlocked;
      const move = (d) => { let j = this.sel + d; if (j >= 0 && j < 8 && ok(j)) { this.sel = j; A('menu'); } };
      if (I.pressed('right') || I.pressed('up')) move(1);
      if (I.pressed('left') || I.pressed('down')) move(-1);
      if (I.mouse.moved || I.mouse.clicked) NODES.forEach(([x, y], i) => { if (ok(i) && U.dist(I.mouse.x, I.mouse.y, x, y) < 34) { if (this.sel !== i) A('menu'); this.sel = i; } });
      if (I.pressed('confirm') || (I.mouse.clicked && U.dist(I.mouse.x, I.mouse.y, NODES[this.sel][0], NODES[this.sel][1]) < 34)) {
        I.consumeAll(); A('portal');
        const id = this.sel + 1;
        const cp = DL.profile.checkpoint;
        G().enterRegion(id, cp && cp.region === id ? { shrine: cp.shrine } : {});
        return;
      }
      if (I.pressed('inventory')) { I.consumeAll(); G().pushOverlay('heromenu'); }
      if (I.pressed('pause') || I.pressed('back')) { I.consumeAll(); G().pushOverlay('mapmenu'); }
    },
    draw(dt) {
      const c = UI.ctx;
      // pergaminho
      sky(c, '#3a2a1a', '#1a120a');
      c.fillStyle = '#d8c090'; c.fillRect(40, 70, 1200, 580);
      const gr = c.createRadialGradient(640, 360, 200, 640, 360, 760);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,50,10,0.55)');
      c.fillStyle = gr; c.fillRect(40, 70, 1200, 580);
      c.strokeStyle = '#6a4a20'; c.lineWidth = 6; c.strokeRect(40, 70, 1200, 580);
      // terreno estilizado
      const r = U.rng(9);
      for (let i = 0; i < 70; i++) {
        const x = 70 + r() * 1140, y = 100 + r() * 520, k = r();
        c.fillStyle = k < 0.5 ? 'rgba(60,90,40,0.35)' : 'rgba(90,70,50,0.35)';
        if (k < 0.5) { c.beginPath(); c.arc(x, y, 6 + r() * 6, 0, Math.PI * 2); c.fill(); }
        else { c.beginPath(); c.moveTo(x - 12, y + 8); c.lineTo(x, y - 12); c.lineTo(x + 12, y + 8); c.fill(); }
      }
      // caminhos
      const regs = DL.profile.regions;
      c.setLineDash([10, 8]); c.lineWidth = 4;
      for (let i = 0; i < 7; i++) {
        c.strokeStyle = regs[i + 2].unlocked ? '#7a3a1a' : 'rgba(90,60,40,0.35)';
        c.beginPath(); c.moveTo(NODES[i][0], NODES[i][1]); c.lineTo(NODES[i + 1][0], NODES[i + 1][1]); c.stroke();
      }
      c.setLineDash([]);
      // nós
      DL.REGIONS.forEach((R, i) => {
        const [x, y] = NODES[i], rec = regs[R.id];
        const sel = i === this.sel;
        const col = !rec.unlocked ? '#6a5a4a' : R.id === 8 ? '#a01a1a' : rec.done ? '#3a8a3a' : '#c07a1a';
        if (sel) { c.fillStyle = U.rgba('#fff4a0', 0.35 + 0.2 * Math.sin(this.anim * 5)); c.beginPath(); c.arc(x, y, 40, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#2a1a0a'; c.beginPath(); c.arc(x, y, 27, 0, Math.PI * 2); c.fill();
        c.fillStyle = col; c.beginPath(); c.arc(x, y, 23, 0, Math.PI * 2); c.fill();
        if (rec.unlocked) {
          const bk = DL.BOSSES[R.boss];
          if (bk.crystal) crystal(c, x, y + 2, 9, rec.done ? DL.ELEM[bk.crystal].color : '#5a3a5a');
          else UI.text(R.id === 1 ? '⌂' : '☠', x, y + 2, { size: 22, align: 'center', col: '#fff4d0' });
        } else UI.text('?', x, y + 2, { size: 22, align: 'center', col: '#3a2a1a', stroke: false });
        if (rec.done) UI.text('✓', x + 22, y - 22, { size: 20, align: 'center', col: '#7affb0' });
        UI.text(rec.unlocked ? R.name : '???', x, y + 44, { size: 15, align: 'center', col: sel ? '#3a0a0a' : '#4a2a10', stroke: false });
      });
      // herói no nó atual
      const [hx, hy] = NODES[this.sel];
      const id = DL.profile.active, set = S.heroes[id];
      sprite(c, S.heroFrame(id, 'idle', UI.t, 5), set.ax, set.ay, hx, hy - 22 + Math.sin(UI.t * 4) * 3, 2, false);
      // painel de informações
      const R = DL.REGIONS[this.sel], rec = regs[R.id];
      UI.panel(40, 6, 1200, 58, { alpha: 0.95 });
      UI.text(R.name + ' — ' + R.sub, 70, 35, { size: 22, col: UI.GOLD });
      const bossName = DL.BOSSES[R.boss].name;
      UI.text(`Níveis ${R.lvl[0]}–${R.lvl[1]} · Chefe: ${bossName}${rec.done ? ' (derrotado)' : ''} · Baús ${rec.chests.length}/4${rec.secret ? ' · Tesouro ✓' : ''}`, 1210, 35, { size: 15, align: 'right', fam: UI.FONT_B, col: '#e8d8b8' });
      UI.panel(40, 656, 1200, 58, { alpha: 0.95 });
      const p = DL.profile, h = DL.Prog.hero();
      UI.icon(S.portrait(id), 60, 664, 1.4);
      UI.text(`${DL.HEROES[id].name} Nv ${h.lvl}`, 112, 685, { size: 17, col: '#fff4d0' });
      UI.icon(S.icons.ouro, 330, 672, 1.6);
      UI.text(U.fmt(p.gold), 360, 685, { size: 17, fam: UI.FONT_B, col: '#ffd23f' });
      DL.ELEMENTS.forEach((el, i) => crystal(c, 470 + i * 34, 688, 7, p.crystals[el] ? DL.ELEM[el].color : '#3a2a3a'));
      UI.text(`[${I.label('confirm')}] Entrar   [${I.label('inventory')}] Herói   [${I.label('pause')}] Menu`, 1220, 685, { size: 15, align: 'right', fam: UI.FONT_B, col: '#d8c8a8' });
    },
  };

  // =====================================================================
  //  Sobreposições
  // =====================================================================
  function dim(a = 0.6) { UI.ctx.fillStyle = 'rgba(6,3,8,' + a + ')'; UI.ctx.fillRect(0, 0, 1280, 720); }

  /** Menu genérico em painel (pausa, santuário, menu do mapa, fim de jogo). */
  function listOverlay(title, itemsFn, o = {}) {
    return {
      enter() {
        this.menu = new UI.ListMenu(itemsFn.call(this).filter(Boolean), { x: 640, y: o.y || 250, w: o.w || 400, h: o.h || 48, gap: o.gap || 12, size: o.size, onBack: o.noBack ? null : () => G().popOverlay() });
      },
      update() { this.menu.update(); },
      draw() {
        dim(o.dim || 0.6);
        const n = this.menu.items.length;
        const top = (o.y || 250) - 80;
        const pw = (o.w || 400) + 100;
        UI.panel(640 - pw / 2, top, pw, n * ((o.h || 48) + (o.gap || 12)) + 130, { title });
        if (o.sub) UI.text(typeof o.sub === 'function' ? o.sub() : o.sub, 640, top + 42, { size: 16, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
        this.menu.draw();
      },
    };
  }

  Overlays.pause = listOverlay('Pausa', function () {
    const W = G().world;
    const boss = W && W.mode === 'boss';
    return [
      { label: 'Continuar', action: () => G().popOverlay() },
      { label: 'Herói e Inventário', action: () => G().pushOverlay('heromenu') },
      { label: 'Configurações', action: () => G().pushOverlay('settings') },
      { label: DL.Net.role === 'host' ? 'Co-op: ' + (DL.Net.count() + 1) + ' jogadores' : 'Abrir co-op na rede', disabled: !DL.Net.available(), desc: DL.Net.role === 'host' ? 'Amigos entram por ' + DL.Net.address() : DL.Net.available() ? 'Amigos na mesma rede entram pelo navegador.' : 'Abra o jogo pelo Jogar.bat para usar o co-op.', action: () => { if (DL.Net.role !== 'host') DL.Net.host(); G().popOverlay(); } },
      { label: boss ? 'Fugir da batalha' : 'Mapa do mundo', desc: boss ? 'Volta à região (o chefe se recupera).' : 'O progresso é salvo.', action: () => { G().closeOverlays(); if (boss) G().enterRegion(W.R.id, { shrine: 1 }); else G().toWorldMap(); } },
      { label: 'Salvar e sair', desc: 'Salva e volta à tela de título.', action: () => { DL.Save.write(); G().closeOverlays(); G().setScreen('title'); } },
    ];
  }, { sub: () => (G().world ? G().world.R.name : '') });

  Overlays.mapmenu = listOverlay('Menu', function () {
    return [
      { label: 'Voltar ao mapa', action: () => G().popOverlay() },
      { label: 'Herói e Inventário', action: () => G().pushOverlay('heromenu') },
      { label: 'Configurações', action: () => G().pushOverlay('settings') },
      { label: 'Salvar e sair', action: () => { DL.Save.write(); G().closeOverlays(); G().setScreen('title'); } },
    ];
  });

  Overlays.shrine = listOverlay('Santuário', function () {
    return [
      { label: 'Continuar a jornada', desc: 'Vida e mana restauradas. Jogo salvo.', action: () => G().popOverlay() },
      { label: 'Trocar de herói', disabled: DL.Prog.unlockedHeroes().length < 2, desc: DL.Prog.unlockedHeroes().length < 2 ? 'Novos heróis se juntam ao derrotar chefes.' : 'Escolha outro herói do grupo.', action: () => G().pushOverlay('heromenu', { tab: 3 }) },
      { label: 'Loja do santuário', desc: 'Compre poções e elixires.', action: () => G().pushOverlay('shop') },
      { label: 'Mercador de equipamentos', desc: 'Armas, armaduras e acessórios (o estoque muda).', action: () => G().pushOverlay('merchant') },
      { label: 'Forja', desc: 'Melhore, desmonte e fabrique equipamentos.', action: () => G().pushOverlay('forge') },
      DL.DivineUI.shrineEntry(),
      { label: 'Inventário e atributos', action: () => G().pushOverlay('heromenu') },
      { label: 'Viajar pelo mapa', desc: 'Voltar ao mapa de Eldoria.', action: () => { G().closeOverlays(); G().toWorldMap(); } },
    ];
  }, { sub: 'Vida e mana restauradas · Jogo salvo', y: 190, h: 40, gap: 8, w: 460, size: 19 });

  Overlays.gameover = {
    enter() {
      this.t = 0;
      DL.Audio.music(null);
      this.menu = new UI.ListMenu([
        { label: 'Renascer no santuário', desc: 'Perde 10% do ouro.', action: () => G().respawn() },
        { label: 'Mapa do mundo', action: () => { G().closeOverlays(); G().toWorldMap(); } },
        { label: 'Tela de título', action: () => { DL.Save.write(); G().closeOverlays(); G().setScreen('title'); } },
      ], { x: 640, y: 380, w: 400, h: 50, gap: 14 });
    },
    update(dt) { this.t += dt; if (this.t > 1) this.menu.update(); },
    draw() {
      const a = Math.min(1, this.t);
      UI.ctx.fillStyle = 'rgba(40,0,0,' + 0.7 * a + ')'; UI.ctx.fillRect(0, 0, 1280, 720);
      UI.text('VOCÊ CAIU', 640, 230, { size: 80, align: 'center', col: '#ff4a3a', glow: '#ff0000', alpha: a, lw: 8 });
      UI.text('A lenda ainda não terminou...', 640, 300, { size: 22, align: 'center', fam: UI.FONT_B, col: '#f4ead0', alpha: a });
      if (this.t > 1) this.menu.draw();
    },
  };

  // ---- Diálogo -------------------------------------------------------------------------------
  Overlays.dialog = {
    pauses: true,
    enter(o) {
      this.lines = o.lines; this.cb = o.cb; this.cine = !!o.cine; this.pauses = !o.cine;
      this.i = 0; this.chars = 0; this.t = 0;
    },
    update(dt) {
      this.t += dt;
      const L = this.lines[this.i];
      this.chars += dt * 52;
      if (Math.floor(this.chars) % 3 === 0 && this.chars < L.text.length) { /* bip leve opcional */ }
      if (I.pressed('confirm') || I.pressed('interact') || I.mouse.clicked) {
        I.consumeAll();
        if (this.chars < L.text.length) this.chars = L.text.length;
        else {
          A('menu', 0.6);
          this.i++; this.chars = 0;
          if (this.i >= this.lines.length) { G().popOverlay(this); if (this.cb) this.cb(); }
        }
      }
      if (I.pressed('back') && !this.cine) { I.consumeAll(); G().popOverlay(this); if (this.cb) this.cb(); }
    },
    draw() {
      const c = UI.ctx;
      const L = this.lines[Math.min(this.i, this.lines.length - 1)];
      if (this.cine) {
        const k = Math.min(1, this.t * 3);
        c.fillStyle = '#000'; c.fillRect(0, 0, 1280, 70 * k); c.fillRect(0, 720 - 70 * k, 1280, 70 * k);
      }
      const x = 150, y = 500, w = 980, h = 160;
      UI.panel(x, y, w, h, { alpha: 0.95 });
      let tx = x + 30;
      // retrato
      const px = x + 22, py = y + 22;
      if (L.npc || L.portrait) {
        c.fillStyle = '#0c080e'; c.fillRect(px, py, 116, 116);
        c.strokeStyle = UI.GOLD; c.lineWidth = 2; c.strokeRect(px, py, 116, 116);
        c.save(); c.beginPath(); c.rect(px, py, 116, 116); c.clip();
        if (L.npc && L.npc.startsWith('deus_') && DL.GodArt) { c.fillStyle = U.rgba(L.col || '#ffffff', 0.12); c.fillRect(px, py, 116, 116); DL.GodArt.drawUI(c, L.npc.slice(5), px + 58, py + 250, 3.6, 'idle'); }
        else if (L.npc) { const set = S.mob(L.npc); sprite(c, S.mobFrame(L.npc, 'idle', UI.t, 2), set.ax, set.ay, px + 58, py + 180, 4, false); }
        else UI.icon(S.portrait(L.portrait), px + 3, py + 3, 3.66);
        c.restore();
        tx = px + 140;
      } else if (G().world && G().world.boss && L.name === G().world.boss.name) {
        c.save(); c.beginPath(); c.rect(px, py, 116, 116); c.clip();
        c.fillStyle = '#1a0808'; c.fillRect(px, py, 116, 116);
        const B = G().world.boss;
        const key = B.sprite;
        const set = S.mob(key);
        const s = B.look ? 1 : 3;
        sprite(c, S.mobFrame(key, 'idle', UI.t, 4), set.ax, set.ay, px + 58, py + (B.look ? 180 : 190), s, true);
        c.restore();
        c.strokeStyle = '#ff6a4a'; c.lineWidth = 2; c.strokeRect(px, py, 116, 116);
        tx = px + 140;
      }
      UI.text(L.name || '', tx, y + 34, { size: 22, col: L.col || UI.GOLD });
      UI.para(L.text.slice(0, Math.floor(this.chars)), tx, y + 56, x + w - tx - 30, { size: 19, col: '#f4ead0' });
      if (this.chars >= L.text.length && Math.sin(UI.t * 8) > 0) UI.text('▼', x + w - 34, y + h - 24, { size: 16, col: UI.GOLD });
      UI.text((this.i + 1) + '/' + this.lines.length, x + w - 24, y + 24, { size: 12, align: 'right', fam: UI.FONT_B, col: '#8a7a6a' });
    },
  };

  // ---- Confirmação --------------------------------------------------------------------------
  Overlays.confirm = {
    enter(o) {
      this.text = o.text;
      this.menu = new UI.ListMenu([
        { label: 'Sim', action: () => { G().popOverlay(this); o.yes(); } },
        { label: 'Não', action: () => { G().popOverlay(this); if (o.no) o.no(); } },
      ], { x: 640, y: 350, w: 260, h: 46, gap: 12, sel: 1, onBack: () => G().popOverlay(this) });
    },
    update() { this.menu.update(); },
    draw() {
      dim(0.55);
      UI.panel(340, 220, 600, 260, { title: 'Confirmar' });
      UI.para(this.text, 380, 258, 520, { size: 19, align: 'center' });
      this.menu.draw();
    },
  };

  // ---- Loja ---------------------------------------------------------------------------------
  Overlays.shop = {
    enter() {
      const mk = (k) => ({
        get label() { return DL.POTIONS[k].name + ' — ' + DL.POTIONS[k].price + ' ouro (tem ' + DL.profile.potions[k] + ')'; },
        desc: DL.POTIONS[k].desc,
        action: () => {
          const P = DL.POTIONS[k];
          if (DL.profile.gold < P.price) { A('error'); UI.toast('Ouro insuficiente', '#ff6a6a'); return; }
          if (DL.profile.potions[k] >= 9) { A('error'); UI.toast('Limite de 9 unidades', '#ff6a6a'); return; }
          DL.profile.gold -= P.price; DL.profile.potions[k]++; A('coin'); UI.toast('Comprou ' + P.name, '#7affb0');
        },
      });
      this.menu = new UI.ListMenu([mk('vida'), mk('mana'), mk('elixir'), { label: 'Voltar', action: () => G().popOverlay() }], { x: 640, y: 260, w: 620, h: 50, gap: 12, size: 19, onBack: () => G().popOverlay() });
    },
    update() { this.menu.update(); },
    draw() {
      dim(0.6);
      UI.panel(280, 150, 720, 420, { title: 'Loja' });
      UI.icon(S.icons.ouro, 330, 190, 2);
      UI.text(U.fmt(DL.profile.gold) + ' ouro', 370, 206, { size: 20, fam: UI.FONT_B, col: '#ffd23f' });
      ['vida', 'mana', 'elixir'].forEach((k, i) => UI.icon(S.icons[DL.POTIONS[k].icon], 300, 266 + i * 62, 2));
      this.menu.draw();
    },
  };

  // ---- Configurações -------------------------------------------------------------------------
  Overlays.settings = {
    enter() {
      this.sel = 0;
      this.showControls = false;
    },
    rows() {
      const s = DL.settings;
      const fs = !!document.fullscreenElement;
      return [
        { label: 'Música', val: Math.round(s.music * 100) + '%', adj: (d) => { s.music = U.clamp(Math.round((s.music + d * 0.1) * 10) / 10, 0, 1); } },
        { label: 'Efeitos sonoros', val: Math.round(s.sfx * 100) + '%', adj: (d) => { s.sfx = U.clamp(Math.round((s.sfx + d * 0.1) * 10) / 10, 0, 1); A('hit'); } },
        { label: 'Tremor de tela', val: s.shake ? 'Ligado' : 'Desligado', adj: () => { s.shake = !s.shake; } },
        { label: 'Números de dano', val: s.numbers ? 'Ligado' : 'Desligado', adj: () => { s.numbers = !s.numbers; } },
        { label: 'Mostrar FPS', val: s.fps ? 'Ligado' : 'Desligado', adj: () => { s.fps = !s.fps; } },
        { label: 'Tela cheia', val: fs ? 'Ligada' : 'Desligada', adj: () => G().toggleFullscreen() },
        { label: 'Controles', val: '›', adj: () => { this.showControls = true; } },
        { label: 'Voltar', val: '', adj: () => G().popOverlay(this), back: true },
      ];
    },
    update() {
      if (this.showControls) { if (I.pressed('back') || I.pressed('confirm') || I.mouse.clicked) { I.consumeAll(); A('back'); this.showControls = false; } return; }
      const rows = this.rows(), n = rows.length;
      if (I.pressed('up')) { this.sel = (this.sel + n - 1) % n; A('menu'); }
      if (I.pressed('down')) { this.sel = (this.sel + 1) % n; A('menu'); }
      if (I.mouse.moved) rows.forEach((r, i) => { if (UI.hit(320, 140 + i * 44, 640, 38)) this.sel = i; });
      const r = rows[this.sel];
      const d = I.pressed('left') ? -1 : I.pressed('right') ? 1 : 0;
      if (d && !r.back) { r.adj(d); DL.Save.saveSettings(); A('menu'); }
      if (I.pressed('confirm') || (I.mouse.clicked && UI.hit(320, 140 + this.sel * 44, 640, 38))) { I.consumeAll(); A('select'); r.adj(1); DL.Save.saveSettings(); }
      else if (I.pressed('back')) { I.consumeAll(); A('back'); G().popOverlay(this); }
    },
    draw() {
      dim(0.65);
      if (this.showControls) return drawControls();
      UI.panel(290, 70, 700, 620, { title: 'Configurações' });
      this.rows().forEach((r, i) => {
        const y = 140 + i * 44, sel = i === this.sel;
        UI.button(320, y, 640, 38, '', sel, false);
        UI.text(r.label, 350, y + 20, { size: 18, col: sel ? '#fff4d0' : '#d8c8a8' });
        UI.text((r.val && sel && !r.back && r.val !== '›' ? '◄ ' + r.val + ' ►' : r.val), 930, y + 20, { size: 17, align: 'right', fam: UI.FONT_B, col: UI.GOLD });
      });
    },
  };
  function drawControls() {
    UI.panel(90, 60, 1100, 610, { title: 'Controles' });
    const rows = [
      ['Mover', 'A / D ou ← / →', 'Analógico / D-pad'],
      ['Pular (2x com Ar)', 'Espaço / W', 'A'],
      ['Ataque (combo)', 'J ou clique esquerdo', 'X'],
      ['Golpe forte', 'K ou clique direito', 'Y'],
      ['Esquiva', 'Shift / L', 'B'],
      ['Bloquear / perfeito', 'S / ↓ (segurar)', 'LT'],
      ['Descer de plataforma', '↓ + Espaço', '▼ + A'],
      ['Especial', 'U', 'LB'],
      ['Ultimate', 'I', 'RT'],
      ['Magia elemental', 'O', 'RB'],
      ['Combinação elemental', 'P', 'L3'],
      ['Trocar elemento', 'Q / E ou 1–6', 'Analógico direito / R3'],
      ['Poderes divinos 1 a 5', '1 2 3 4 5', 'LB+RB (↑ ↓ ar bloq)'],
      ['Ascensão (segurar)', 'R', 'LB + RB'],
      ['Execução', 'K perto de inimigo atordoado', 'Y'],
      ['Ataque mergulhado (no ar)', '↓ + J ou K', '▼ + X ou Y'],
      ['Interagir', 'F', 'D-pad ▲'],
      ['Poção de vida / mana', 'H / G', 'D-pad ▼'],
      ['Herói / inventário', 'B ou Tab', 'Back'],
      ['Missões', 'M', '—'],
      ['Pausa', 'Esc', 'Start'],
    ];
    UI.text('Ação', 140, 118, { size: 17, col: UI.GOLD });
    UI.text('Teclado e mouse', 560, 118, { size: 17, col: UI.GOLD });
    UI.text('Controle', 900, 118, { size: 17, col: UI.GOLD });
    rows.forEach(([a, k, p], i) => {
      const y = 146 + i * 24.5;
      if (i % 2 === 0) { UI.ctx.fillStyle = 'rgba(255,255,255,0.04)'; UI.ctx.fillRect(120, y - 11, 1040, 23); }
      UI.text(a, 140, y, { size: 16, fam: UI.FONT_B, col: '#f4ead0' });
      UI.text(k, 560, y, { size: 16, fam: UI.FONT_B, col: '#d8c8a8' });
      UI.text(p, 900, y, { size: 16, fam: UI.FONT_B, col: '#d8c8a8' });
    });
    UI.text('Menus: setas/D-pad navegam · Enter/A confirma · Esc/B volta · Q/E ou LB/RB trocam abas · X/Y vende item', 640, 650, { size: 14, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
  }

  // ---- Menu do herói (abas) ---------------------------------------------------------------------
  const TABS = ['Inventário', 'Atributos', 'Habilidades', 'Heróis', 'Missões', 'Divindade'];
  const TW = 185;
  Overlays.heromenu = {
    enter(o = {}) {
      this.tab = o.tab || 0;
      this.inv = 0; this.area = 'inv'; this.eq = 0;
      this.attr = 0; this.sk = { c: 0, r: 0 }; this.hero = 0;
    },
    get id() { return DL.profile.active; },
    update() {
      if (I.pressed('tabPrev')) { this.tab = (this.tab + TABS.length - 1) % TABS.length; A('menu'); }
      if (I.pressed('tabNext')) { this.tab = (this.tab + 1) % TABS.length; A('menu'); }
      if (I.mouse.clicked) TABS.forEach((t, i) => { if (UI.hit(90 + i * TW, 64, TW - 10, 40)) { this.tab = i; A('menu'); I.mouse.clicked = false; } });
      if (I.pressed('back') || I.pressed('inventory') || I.pressed('pause')) { I.consumeAll(); A('back'); G().popOverlay(this); if (G().world) G().world.player.refresh(); return; }
      [this.updInv, this.updAttr, this.updSkill, this.updHeroes, () => {}, DL.DivineUI.update][this.tab].call(this);
    },
    draw() {
      dim(0.72);
      UI.panel(60, 50, 1160, 640);
      TABS.forEach((t, i) => {
        const x = 90 + i * TW, sel = i === this.tab;
        UI.ctx.fillStyle = sel ? '#5a2230' : '#24181e'; UI.ctx.fillRect(x, 64, TW - 10, 40);
        UI.ctx.strokeStyle = sel ? UI.GOLD : UI.GOLD2; UI.ctx.lineWidth = 2; UI.ctx.strokeRect(x, 64, TW - 10, 40);
        UI.text(t, x + (TW - 10) / 2, 85, { size: 18, align: 'center', col: sel ? '#fff4d0' : '#a89880', maxW: TW - 20 });
      });
      UI.text('Q', 74, 85, { size: 14, align: 'center', fam: UI.FONT_B, col: UI.GOLD });
      UI.text('E', 1206, 85, { size: 14, align: 'center', fam: UI.FONT_B, col: UI.GOLD });
      [this.drawInv, this.drawAttr, this.drawSkill, this.drawHeroes, this.drawQuests, DL.DivineUI.draw][this.tab].call(this);
    },

    // -- inventário --
    invRect(i) { return { x: 96 + (i % 8) * 66, y: 250 + Math.floor(i / 8) * 66, s: 60 }; },
    eqRect(i) { return { x: 96 + i * 66, y: 150, s: 60 }; },
    curItem() {
      const p = DL.profile;
      if (this.area === 'eq') return DL.Prog.hero().equip[DL.SLOTS[this.eq].id];
      return p.inv[this.inv];
    },
    updInv() {
      const p = DL.profile;
      if (this.area === 'inv') {
        if (I.pressed('left') && this.inv % 8 > 0) { this.inv--; A('menu'); }
        if (I.pressed('right') && this.inv % 8 < 7) { this.inv++; A('menu'); }
        if (I.pressed('down') && this.inv < 40) { this.inv += 8; A('menu'); }
        if (I.pressed('up')) { if (this.inv >= 8) this.inv -= 8; else { this.area = 'eq'; this.eq = this.inv % 8; } A('menu'); }
      } else {
        if (I.pressed('left') && this.eq > 0) { this.eq--; A('menu'); }
        if (I.pressed('right') && this.eq < DL.SLOTS.length - 1) { this.eq++; A('menu'); }
        if (I.pressed('down')) { this.area = 'inv'; this.inv = this.eq; A('menu'); }
      }
      let act = I.pressed('confirm');
      if (I.mouse.clicked) {
        for (let i = 0; i < 48; i++) { const r = this.invRect(i); if (UI.hit(r.x, r.y, r.s, r.s)) { if (this.area === 'inv' && this.inv === i) act = true; this.area = 'inv'; this.inv = i; A('menu'); } }
        for (let i = 0; i < DL.SLOTS.length; i++) { const r = this.eqRect(i); if (UI.hit(r.x, r.y, r.s, r.s)) { if (this.area === 'eq' && this.eq === i) act = true; this.area = 'eq'; this.eq = i; A('menu'); } }
      }
      if (act) {
        I.consumeAll();
        if (this.area === 'eq') {
          if (DL.Prog.unequip(this.id, DL.SLOTS[this.eq].id)) A('pickup'); else A('error');
        } else {
          const it = p.inv[this.inv];
          if (!it) A('error');
          else if (!DL.Prog.canEquip(this.id, it)) { A('error'); UI.toast('Esta arma é de outro herói (' + DL.HEROES[it.cls].name + ')', '#ff6a6a'); }
          else if (it.divine && DL.Divine && it.divine !== DL.Divine.godId() && (!DL.Divine.state() || it.divine !== DL.Divine.state().secondary)) { A('error'); UI.toast('Só quem herdou o poder de ' + DL.GODS[it.divine].name + ' pode empunhar isto.', '#ff6a6a'); }
          else { DL.Prog.equip(this.id, it); A('pickup'); }
        }
        if (G().world) G().world.player.refresh();
      }
      if (I.pressed('sell') || I.mouse.rclicked) {
        const it = this.area === 'inv' ? p.inv[this.inv] : null;
        if (it) { const v = DL.Prog.sell(it); A('coin'); UI.toast('Vendeu ' + it.name + ' por ' + v + ' ouro', '#ffd23f'); }
        else A('error');
      }
    },
    drawItemTip(it, x, y, w, cmp) {
      const R = DL.RARITY[it.rarity];
      UI.text(DL.itemLabel(it), x, y, { size: 20, col: R.color, maxW: w, glow: it.rarity >= 5 ? R.color : undefined });
      UI.text(R.name + ' · ' + DL.SLOTS.find((s) => s.id === it.type).name + ' · Nv ' + it.lvl + (it.cls ? ' · ' + DL.HEROES[it.cls].name : it.type === 'arma' ? ' · Qualquer herói' : ''), x, y + 26, { size: 14, fam: UI.FONT_B, col: '#c8b8a0', maxW: w });
      let yy = y + 56;
      if (it.fxDesc) { UI.para((it.divine ? 'Dádiva de ' + DL.GODS[it.divine].name + ': ' : '') + it.fxDesc, x, yy - 8, w, { size: 14, col: '#5af0ff' }); yy += 46; }
      for (const k in it.stats) {
        const d = cmp ? it.stats[k] - ((cmp.stats && cmp.stats[k]) || 0) : 0;
        UI.text(DL.STAT_NAMES[k] || k, x, yy, { size: 16, fam: UI.FONT_B, col: '#f4ead0' });
        UI.text(DL.fmtStat(k, it.stats[k]), x + w - 70, yy, { size: 16, align: 'right', fam: UI.FONT_B, col: '#ffffff' });
        if (cmp !== undefined && Math.abs(d) > 0.0001) UI.text((d > 0 ? '▲' : '▼'), x + w, yy, { size: 14, align: 'right', col: d > 0 ? '#6aff8a' : '#ff6a6a' });
        yy += 24;
      }
      if (it.el) { UI.text('Elemento: ' + DL.ELEM[it.el].name, x, yy, { size: 15, fam: UI.FONT_B, col: DL.ELEM[it.el].color }); yy += 24; }
      UI.text('Valor: ' + it.value + ' ouro', x, yy + 6, { size: 14, fam: UI.FONT_B, col: '#ffd23f' });
      return yy + 30;
    },
    drawInv() {
      const p = DL.profile, h = DL.Prog.hero(), id = this.id;
      UI.text('Equipamento de ' + DL.HEROES[id].name, 96, 126, { size: 17, col: UI.GOLD });
      DL.SLOTS.forEach((sl, i) => {
        const r = this.eqRect(i), it = h.equip[sl.id];
        UI.slot(r.x, r.y, r.s, this.area === 'eq' && this.eq === i, it ? DL.RARITY[it.rarity].color : null);
        if (it) { UI.icon(S.icons[it.icon], r.x + 6, r.y + 6, 3); if (it.up) UI.text('+' + it.up, r.x + r.s - 4, r.y + r.s - 10, { size: 12, align: 'right', fam: UI.FONT_B, col: '#ffd23f' }); }
        else UI.text(sl.name, r.x + r.s / 2, r.y + r.s / 2, { size: 11, align: 'center', fam: UI.FONT_B, col: '#5a4a50', maxW: r.s - 4 });
      });
      UI.text('Mochila ' + p.inv.length + '/' + DL.Prog.INV_MAX + '   ·   Fragmentos ' + p.mats.frag + '   ·   Essências ' + p.mats.ess, 96, 236, { size: 15, fam: UI.FONT_B, col: '#c8b8a0' });
      for (let i = 0; i < 48; i++) {
        const r = this.invRect(i), it = p.inv[i];
        UI.slot(r.x, r.y, r.s, this.area === 'inv' && this.inv === i, it ? DL.RARITY[it.rarity].color : null);
        if (it) {
          UI.icon(S.icons[it.icon], r.x + 6, r.y + 6, 3, DL.Prog.canEquip(id, it) ? 1 : 0.35);
          const cur = h.equip[it.type];
          if (DL.Prog.canEquip(id, it) && DL.Prog.itemScore(it) > DL.Prog.itemScore(cur)) UI.text('▲', r.x + r.s - 8, r.y + 10, { size: 12, align: 'center', col: '#6aff8a' });
        }
      }
      // detalhes
      const x = 650, w = 520;
      UI.ctx.fillStyle = 'rgba(0,0,0,0.25)'; UI.ctx.fillRect(x - 16, 120, w + 32, 550);
      const it = this.curItem();
      if (it) {
        const usable = DL.Prog.canEquip(id, it);
        const cur = this.area === 'inv' && usable ? h.equip[it.type] : undefined;
        let y = this.drawItemTip(it, x, 146, w, this.area === 'inv' && usable ? cur || null : undefined);
        if (!usable) UI.text('Só pode ser usada por: ' + DL.HEROES[it.cls].name, x, y + 10, { size: 15, fam: UI.FONT_B, col: '#ff8a6a' });
        else if (this.area === 'inv' && cur) {
          UI.text('Equipado atualmente:', x, y + 10, { size: 14, fam: UI.FONT_B, col: '#8a7a6a' });
          this.drawItemTip(cur, x, y + 40, w);
        }
      } else {
        const st = DL.Prog.stats(id);
        UI.text('Atributos de combate', x, 146, { size: 20, col: UI.GOLD });
        const rows = [['Vida máxima', st.maxHp], ['Mana máxima', st.maxMp], ['Ataque', Math.round(st.str)], ['Poder mágico', Math.round(st.mag)], ['Defesa', Math.round(st.def)], ['Crítico', Math.round(st.crit * 100) + '%'], ['Dano crítico', Math.round(st.critDmg * 100) + '%'], ['Velocidade', Math.round(st.spd * 100) + '%'], ['Regeneração', st.hpRegen.toFixed(1) + '/s'], ['Resistência elemental', Math.round(st.res * 100) + '%']];
        rows.forEach(([n, v], i) => { UI.text(n, x, 186 + i * 28, { size: 16, fam: UI.FONT_B }); UI.text(String(v), x + w, 186 + i * 28, { size: 16, align: 'right', fam: UI.FONT_B, col: '#fff4d0' }); });
      }
      UI.text(`[${I.label('confirm')}] ${this.area === 'eq' ? 'Desequipar' : 'Equipar'}   [X / clique direito] Vender   Ouro: ${U.fmt(p.gold)}`, 640, 672, { size: 15, align: 'center', fam: UI.FONT_B, col: '#d8c8a8' });
    },

    // -- atributos --
    updAttr() {
      const n = DL.ATTRS.length;
      if (I.pressed('up')) { this.attr = (this.attr + n - 1) % n; A('menu'); }
      if (I.pressed('down')) { this.attr = (this.attr + 1) % n; A('menu'); }
      let go = I.pressed('confirm') || I.pressed('right');
      if (I.mouse.clicked) DL.ATTRS.forEach((a, i) => { if (UI.hit(120, 170 + i * 76, 520, 64)) { if (this.attr === i) go = true; this.attr = i; } });
      if (go) {
        I.consumeAll();
        if (DL.Prog.addAttr(this.id, DL.ATTRS[this.attr].id)) { A('levelup', 0.4); if (G().world) G().world.player.refresh(); } else A('error');
      }
    },
    drawAttr() {
      const h = DL.Prog.hero();
      UI.text('Pontos disponíveis: ' + h.ap, 120, 140, { size: 20, col: h.ap ? '#ffd23f' : '#8a7a6a' });
      DL.ATTRS.forEach((a, i) => {
        const y = 170 + i * 76, sel = i === this.attr;
        UI.button(120, y, 520, 64, '', sel, false);
        UI.text(a.name, 150, y + 22, { size: 20, col: sel ? '#fff4d0' : '#d8c8a8' });
        UI.text(a.desc, 150, y + 46, { size: 14, fam: UI.FONT_B, weight: '400', col: '#a89880' });
        UI.text(String(h.attrs[a.id]), 600, y + 32, { size: 28, align: 'right', col: UI.GOLD });
      });
      const st = DL.Prog.stats(this.id), x = 720;
      UI.text('Resultado', x, 140, { size: 20, col: UI.GOLD });
      const rows = [['Nível', h.lvl], ['XP', h.xp + ' / ' + DL.Prog.xpNext(h.lvl)], ['Vida máxima', st.maxHp], ['Mana máxima', st.maxMp], ['Ataque', Math.round(st.str)], ['Poder mágico', Math.round(st.mag)], ['Defesa', Math.round(st.def)], ['Crítico', Math.round(st.crit * 100) + '%'], ['Velocidade', Math.round(st.spd * 100) + '%'], ['Regen. de mana', st.mpRegen.toFixed(1) + '/s']];
      rows.forEach(([n, v], i) => { UI.text(n, x, 180 + i * 32, { size: 17, fam: UI.FONT_B }); UI.text(String(v), x + 420, 180 + i * 32, { size: 17, align: 'right', fam: UI.FONT_B, col: '#fff4d0' }); });
      UI.text('Cada nível concede 3 pontos de atributo e 1 de habilidade.', 640, 660, { size: 15, align: 'center', fam: UI.FONT_B, col: '#a89880' });
    },

    // -- habilidades --
    nodeRect(c, r) { return { x: 110 + c * 360, y: 170 + r * 108, w: 320, h: 88 }; },
    updSkill() {
      const s = this.sk;
      if (I.pressed('left')) { s.c = (s.c + 2) % 3; A('menu'); }
      if (I.pressed('right')) { s.c = (s.c + 1) % 3; A('menu'); }
      if (I.pressed('up')) { s.r = (s.r + 3) % 4; A('menu'); }
      if (I.pressed('down')) { s.r = (s.r + 1) % 4; A('menu'); }
      let go = I.pressed('confirm');
      if (I.mouse.clicked) for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) { const R = this.nodeRect(c, r); if (UI.hit(R.x, R.y, R.w, R.h)) { if (s.c === c && s.r === r) go = true; s.c = c; s.r = r; } }
      if (go) {
        I.consumeAll();
        const node = DL.SKILLTREE[s.c].nodes[s.r].id;
        const why = DL.Prog.cantLearn(this.id, node);
        if (!why) { DL.Prog.learn(this.id, node); A('levelup', 0.5); if (G().world) G().world.player.refresh(); }
        else { A('error'); UI.toast(why, '#ff6a6a'); }
      }
    },
    drawSkill() {
      const h = DL.Prog.hero(), c = UI.ctx;
      UI.text('Pontos de habilidade: ' + h.sp, 110, 136, { size: 20, col: h.sp ? '#ffd23f' : '#8a7a6a' });
      DL.SKILLTREE.forEach((br, ci) => {
        const x0 = this.nodeRect(ci, 0).x;
        UI.text(br.name, x0 + 160, 160, { size: 18, align: 'center', col: br.color });
        br.nodes.forEach((nd, ri) => {
          const R = this.nodeRect(ci, ri), info = DL.Prog.nodeInfo(this.id, nd.id);
          const rank = h.skills[nd.id] || 0, sel = this.sk.c === ci && this.sk.r === ri;
          const why = DL.Prog.cantLearn(this.id, nd.id);
          if (ri < 3) { c.fillStyle = rank ? br.color : '#3a2a34'; c.fillRect(R.x + R.w / 2 - 2, R.y + R.h, 4, 20); }
          c.fillStyle = rank ? U.rgba(br.color, 0.22) : '#16101a'; c.fillRect(R.x, R.y + 12, R.w, R.h - 12);
          c.strokeStyle = sel ? '#fff4d0' : rank ? br.color : '#4a3a44'; c.lineWidth = sel ? 3 : 2; c.strokeRect(R.x, R.y + 12, R.w, R.h - 12);
          UI.text(info.name, R.x + 12, R.y + 32, { size: 16, col: rank ? '#fff4d0' : why && why !== 'Sem pontos de habilidade' && why !== 'Nível máximo' ? '#7a6a70' : '#d8c8a8', maxW: R.w - 70 });
          UI.text(rank + '/' + nd.max, R.x + R.w - 12, R.y + 32, { size: 16, align: 'right', col: br.color });
          UI.text('Nv ' + nd.lvl, R.x + R.w - 12, R.y + 74, { size: 12, align: 'right', fam: UI.FONT_B, col: h.lvl >= nd.lvl ? '#8a7a6a' : '#ff6a6a' });
        });
      });
      const nd = DL.SKILLTREE[this.sk.c].nodes[this.sk.r], info = DL.Prog.nodeInfo(this.id, nd.id);
      const why = DL.Prog.cantLearn(this.id, nd.id);
      UI.text(info.name + (nd.mastery ? ' (Maestria de ' + DL.HEROES[this.id].name + ')' : ''), 110, 616, { size: 18, col: UI.GOLD });
      UI.text(info.desc + (why ? '  — ' + why : '  — [' + I.label('confirm') + '] aprender'), 110, 646, { size: 15, fam: UI.FONT_B, col: why ? '#c8b8a0' : '#7affb0', maxW: 1060 });
    },

    // -- heróis --
    updHeroes() {
      const list = DL.HERO_ORDER, n = list.length;
      if (I.pressed('left') || I.pressed('up')) { this.hero = (this.hero + n - 1) % n; A('menu'); }
      if (I.pressed('right') || I.pressed('down')) { this.hero = (this.hero + 1) % n; A('menu'); }
      let go = I.pressed('confirm');
      if (I.mouse.clicked) list.forEach((id, i) => { const x = 96 + (i % 3) * 360, y = 130 + Math.floor(i / 3) * 260; if (UI.hit(x, y, 340, 240)) { if (this.hero === i) go = true; this.hero = i; } });
      if (go) {
        I.consumeAll();
        const id = list[this.hero], W = G().world;
        if (!DL.profile.heroes[id].unlocked) { A('error'); return; }
        if (id === DL.profile.active) { A('error'); return; }
        if (W && W.mode === 'boss') { A('error'); UI.toast('Não é possível trocar de herói durante a batalha contra o chefe.', '#ff6a6a'); return; }
        if (W) W.switchHero(id); else DL.profile.active = id;
        A('select');
        UI.toast(DL.HEROES[id].name + ' assume a liderança!', '#7affb0');
      }
    },
    drawHeroes() {
      DL.HERO_ORDER.forEach((id, i) => {
        const x = 96 + (i % 3) * 360, y = 130 + Math.floor(i / 3) * 260;
        const rec = DL.profile.heroes[id], H = DL.HEROES[id], sel = i === this.hero;
        const act = id === DL.profile.active;
        UI.ctx.fillStyle = act ? 'rgba(122,255,176,0.08)' : 'rgba(0,0,0,0.25)'; UI.ctx.fillRect(x, y, 340, 240);
        UI.ctx.strokeStyle = sel ? '#fff4d0' : act ? '#7affb0' : UI.GOLD2; UI.ctx.lineWidth = sel ? 3 : 2; UI.ctx.strokeRect(x, y, 340, 240);
        const set = S.heroes[id];
        if (!rec.unlocked) UI.ctx.filter = 'brightness(0.12)';
        sprite(UI.ctx, S.heroFrame(id, sel && rec.unlocked ? 'run' : 'idle', UI.t, 9), set.ax, set.ay, x + 80, y + 190, 3.6, false);
        UI.ctx.filter = 'none';
        UI.text(rec.unlocked ? H.name : '???', x + 160, y + 34, { size: 20, col: act ? '#7affb0' : UI.GOLD, maxW: 170 });
        if (rec.unlocked) {
          UI.text('Nível ' + rec.lvl, x + 160, y + 64, { size: 16, fam: UI.FONT_B });
          UI.text(H.special.name, x + 160, y + 94, { size: 13, fam: UI.FONT_B, col: '#9ff3ff', maxW: 170 });
          UI.text(H.ultimate.name, x + 160, y + 118, { size: 13, fam: UI.FONT_B, col: '#ffd23f', maxW: 170 });
          if (rec.ap || rec.sp) UI.text('Pontos: ' + rec.ap + ' atr · ' + rec.sp + ' hab', x + 160, y + 146, { size: 13, fam: UI.FONT_B, col: '#ffd23f' });
          UI.text(act ? 'LÍDER ATUAL' : '[' + I.label('confirm') + '] Liderar', x + 160, y + 212, { size: 14, col: act ? '#7affb0' : '#d8c8a8' });
        } else UI.para('Bloqueado: ' + H.unlock.text, x + 160, y + 70, 170, { size: 14, col: '#a89880' });
      });
    },

    // -- missões --
    drawQuests() {
      const W = G().world;
      let y = 150;
      if (W) {
        UI.text(W.R.name, 120, y, { size: 24, col: UI.GOLD }); y += 40;
        for (const q of W.quests()) {
          UI.text((q.done ? '✓ ' : '○ ') + q.text + (q.prog ? '  (' + q.prog + ')' : ''), 140, y, { size: 19, fam: UI.FONT_B, col: q.done ? '#6ad07a' : q.main ? '#ffe0a0' : '#f4ead0' });
          y += 34;
        }
        y += 20;
      }
      UI.text('Jornada', 120, y, { size: 24, col: UI.GOLD }); y += 36;
      DL.REGIONS.forEach((R) => {
        const rec = DL.profile.regions[R.id];
        const col = rec.done ? '#6ad07a' : rec.unlocked ? '#f4ead0' : '#5a4a50';
        UI.text((rec.done ? '✓ ' : rec.unlocked ? '○ ' : '🔒 ') + (rec.unlocked ? R.name : '???'), 140, y, { size: 17, fam: UI.FONT_B, col });
        if (rec.unlocked) UI.text(`Chefe: ${DL.BOSSES[R.boss].name} · Baús ${rec.chests.length}/4 · Abates ${rec.kills} · Tesouro ${rec.secret ? '✓' : '—'}`, 1150, y, { size: 15, align: 'right', fam: UI.FONT_B, col: '#c8b8a0' });
        y += 30;
      });
      UI.text('Objetivo final: purificar os seis cristais e derrotar MALDRAK no seu covil.', 640, 668, { size: 15, align: 'center', fam: UI.FONT_B, col: '#ff8a6a' });
    },
  };
})();
