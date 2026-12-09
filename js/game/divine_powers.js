/* =========================================================================
 * Jogo: arsenal divino — cinco poderes por deus.
 * Cada herança começa com 3 poderes; o 4º desperta no Grau Divino 2 e o
 * 5º (o poder supremo) no Grau Divino 3.
 *
 * Como usar (teclado / controle):
 *   [R]            poder 1 (o poder clássico do deus)
 *   [↑] + [R]      poder 2
 *   [↓] + [R]      poder 3
 *   no ar + [R]    poder 4 (aéreo)
 *   bloqueando+[R] poder 5 (supremo)
 *   segurar [R] com energia cheia → Ascensão
 * ========================================================================= */
(function () {
  // Teclado: as teclas 1 a 5 lançam os poderes 1 a 5. [R] lança o poder 1 e,
  // segurado com a energia cheia, ativa a Ascensão. No controle vale a combinação acima.
  const U = DL.U, FX = DL.FX, P = DL.Paint, C = DL.Combat, Sp = DL.Spells, T = DL.TILE;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const D = DL.Divine;

  D.SLOTS = [
    { key: '1', pad: 'R', unlock: 1, cost: 35, cd: 1.1 },
    { key: '2', pad: '↑R', unlock: 1, cost: 30, cd: 2.2 },
    { key: '3', pad: '↓R', unlock: 1, cost: 40, cd: 3.2 },
    { key: '4', pad: 'Ar R', unlock: 2, cost: 40, cd: 3.5 },
    { key: '5', pad: 'Bloq R', unlock: 3, cost: 70, cd: 9 },
  ];
  /** Rótulo do comando do poder i: número no teclado, combinação no controle. */
  D.slotLabel = (i) => (DL.Input.last === 'pad' ? D.SLOTS[i].pad.replace('R', DL.Input.label('divine')) : D.SLOTS[i].key);

  // ---- utilidades ----------------------------------------------------------------------------
  const inView = (W, t, pad = 30) => t.cx > W.cam.x - pad && t.cx < W.cam.x + DL.VW + pad;
  const near = (W, p, r) => W.targets().filter((t) => U.dist(t.cx, t.cy, p.cx, p.cy) < r);
  const front = (W, p, r) => W.targets().filter((t) => (U.sign(t.cx - p.cx) === p.face || Math.abs(t.cx - p.cx) < 16) && Math.abs(t.cx - p.cx) < r && Math.abs(t.cy - p.cy) < 100).sort((a, b) => Math.abs(a.cx - p.cx) - Math.abs(b.cx - p.cx));
  const hit = (W, e, dmg, el, p, o = {}) => C.hitEnemy(W, e, Object.assign({ dmg, el, knock: 120, src: 'spell', silent: true, by: p }, o));
  const glowProj = (col, col2, len) => (g, x, y, a) => {
    const dx = Math.cos(a), dy = Math.sin(a), L = len || 10;
    P.glow(g, x, y, 12, col, 0.6);
    P.line(g, x - dx * L, y - dy * L, x + dx * 3, y + dy * 3, col, 3, 'round');
    P.line(g, x - dx * L * 0.6, y - dy * L * 0.6, x + dx * 2, y + dy * 2, col2 || '#ffffff', 1.2, 'round');
  };
  /** Mergulho aéreo genérico: cai rápido e explode ao tocar o chão. */
  function dive(W, p, onLand) {
    p.vy = 520; p.vx = p.face * 60; p.inv = Math.max(p.inv, 0.6);
    const z = { t: 0, landed: false };
    z.update = (dt) => {
      z.t += dt;
      if (p.dead) return false;
      p.vy = Math.max(p.vy, 420);
      if (p.onGround || z.t > 1.2) { onLand(p.cx, p.feet); return false; }
      FX.burst(p.cx, p.cy, { n: 2, colors: ['#ffffff', D.god().color], spd: 30, life: 0.3, grav: -100, size: 2, glow: true });
      return true;
    };
    z.draw = () => {};
    W.effects.push(z);
  }
  /** Aliado temporário que dispara contra o alvo mais próximo (torre, coruja...). */
  function turret(W, p, o) {
    const t = Object.assign({ t: 0, cd: 0.4, life: 8, x: p.cx + p.face * 20, y: p.feet }, o);
    t.update = (dt, W2) => {
      t.t += dt; t.cd -= dt;
      if (o.fly) { t.x = U.lerp(t.x, p.cx - p.face * 18, dt * 4); t.y = U.lerp(t.y, p.y - 18 + Math.sin(t.t * 4) * 3, dt * 4); }
      if (t.cd <= 0) {
        const tg = W2.nearestTarget(t.x, t.y - 10, o.range || 230);
        if (tg) { t.cd = o.rate || 0.6; o.fire(W2, t, tg); }
      }
      return t.t < t.life && !p.dead;
    };
    t.draw = (g, cam, time) => o.draw(g, t.x - cam.x, t.y - cam.y, time, t);
    W.effects.push(t);
    return t;
  }
  const aimAt = (from, tg, spd) => { const a = Math.atan2(tg.cy - from.y, tg.cx - from.x); return { vx: Math.cos(a) * spd, vy: Math.sin(a) * spd }; };

  // ---- os poderes 2 a 5 de cada deus -----------------------------------------------------------
  const PW = (D.POWERS = {});

  PW.zeus = [
    { id: 'lanca_zeus', name: 'Lança de Zeus', desc: 'Arremessa um raio sólido que atravessa tudo e salta entre inimigos ao acertar.',
      cast(W, p, c) {
        Sp.proj(W, { x: p.cx + c.f * 10, y: p.cy - 4, vx: c.f * 460, vy: 0, r: 5, el: 'raio', dmg: c.dmg * 1.8, pierce: 99, life: 0.9, knock: 220, status: { type: 'paralyze', dur: 1, chance: 0.6 },
          onHit: (W2, tg) => D.chain(W2, tg, c.dmg * 0.8, p), drawFn: glowProj('#9ff3ff', '#ffffff', 16) });
        A('thunder', 0.5);
      } },
    { id: 'trovao_terra', name: 'Trovão Terrestre', desc: 'Golpeia o chão: ondas elétricas correm para os dois lados, paralisando.',
      cast(W, p, c) {
        for (const dir of [-1, 1]) Sp.wave(W, { x: p.cx, y: p.feet, dir, spd: 300, dmg: c.dmg * 1.4, el: 'raio', color: '#9ff3ff', life: 0.7 * c.rm, glow: true, status: { type: 'paralyze', dur: 1.4 * c.dm, chance: 1 } });
        Sp.boom(W, p.cx, p.feet - 6, 30, c.dmg, 'raio', 'p', { colors: ['#9ff3ff', '#ffffff'], sfx: 'thunder' });
        FX.shake(5, 0.3);
      } },
    { id: 'tempestade_celeste', name: 'Tempestade Celeste', desc: 'No ar: mergulha como um raio e cinco descargas caem ao redor do impacto.',
      cast(W, p, c) {
        dive(W, p, (x, y) => {
          Sp.boom(W, x, y - 8, 44 * c.rm, c.dmg * 1.6, 'raio', 'p', { colors: ['#9ff3ff', '#ffffff', '#5af0ff'], sfx: 'thunder' });
          for (let i = 0; i < 5; i++) Sp.strike(W, { x: x + (i - 2) * 34 * c.rm, y: Sp.groundBelow(W, x + (i - 2) * 34, y - 20), w: 20, h: 90, delay: 0.1 + i * 0.06, dmg: c.dmg * 1.2, el: 'raio', kind: 'lightning', status: { type: 'paralyze', dur: 1, chance: 0.5 }, sfx: i % 2 ? null : 'thunder' });
          if (DL.Env) DL.Env.lightning(W, x, W.cam.y);
          FX.shake(6, 0.35);
        });
      } },
    { id: 'julgamento_olimpo', name: 'Julgamento do Olimpo', desc: 'Supremo: o céu se abre. Uma cascata de 16 raios varre a tela e a tempestade obedece a você.',
      cast(W, p, c) {
        const x0 = W.cam.x + 20;
        for (let i = 0; i < 16; i++) {
          const x = x0 + (i % 2 ? DL.VW - 40 - (i >> 1) * 28 : (i >> 1) * 28);
          Sp.strike(W, { x, y: Sp.groundBelow(W, x, W.cam.y + 40), w: 26, h: 160, delay: 0.25 + i * 0.07, dmg: c.dmg * 2.2, el: 'raio', kind: 'lightning', status: { type: 'paralyze', dur: 1.5, chance: 0.8 }, sfx: i % 3 ? null : 'thunder', shake: 2 });
        }
        if (DL.Env) { DL.Env.setWeather(W, 'tempestade', 25); DL.Env.lightning(W, p.cx, W.cam.y); }
        FX.flash('#ffffff', 0.3);
        FX.slowmo(0.6, 0.4);
      } },
  ];

  PW.poseidon = [
    { id: 'tridente', name: 'Tridente das Marés', desc: 'Três jatos de água em leque perfuram inimigos e os empurram.',
      cast(W, p, c) {
        for (let i = -1; i <= 1; i++) Sp.proj(W, { x: p.cx + c.f * 8, y: p.cy - 4, vx: c.f * 380 * Math.cos(i * 0.22), vy: 380 * Math.sin(i * 0.22), r: 4, el: 'ar', dmg: c.dmg * 1.1, pierce: 3, life: 0.8 * c.rm, knock: 260, status: { type: 'slow', dur: 2, chance: 1, pow: 0.5 }, drawFn: glowProj('#4ac8ff', '#e0fbff', 12) });
        A('water');
      } },
    { id: 'geiser', name: 'Gêiseres', desc: 'Gêiseres explodem sob os inimigos próximos e os lançam para o alto.',
      cast(W, p, c) {
        const ts = near(W, p, 180 * c.rm).slice(0, 6);
        if (!ts.length) for (let i = 1; i <= 3; i++) ts.push({ cx: p.cx + c.f * i * 40, cy: p.cy, fake: true });
        ts.forEach((t, i) => Sp.after(W, 0.1 * i, () => {
          const x = t.cx, gy = Sp.groundBelow(W, x, t.cy);
          Sp.hitRect(W, { x: x - 12, y: gy - 70, w: 24, h: 70 }, { dmg: c.dmg * 1.5, el: 'ar', knock: 60, src: 'spell', by: p }, 'p');
          if (!t.fake && !t.dead && t.poise < 5) { t.vy = -380; }
          FX.burst(x, gy, { n: 26, colors: ['#4ac8ff', '#e0fbff', '#ffffff'], spd: 260, angle: -Math.PI / 2, spread: 0.35, life: 0.7, grav: 400, size: 2.5 });
          if (DL.Env) DL.Env.splash(W, x, gy, 0.6);
        }));
        A('water');
      } },
    { id: 'redemoinho', name: 'Redemoinho', desc: 'No ar: cria um redemoinho que suga e tritura os inimigos por alguns segundos.',
      cast(W, p, c) {
        const x = p.cx + c.f * 50, y = Sp.groundBelow(W, p.cx + c.f * 50, p.cy);
        Sp.zone(W, { x, y, w: 80 * c.rm, h: 70, life: 3.5 * c.dm, tick: 0.25, dmg: c.dmg * 0.45, el: 'ar', kind: 'tornado', pull: true, owner: 'p', status: { type: 'slow', dur: 1, chance: 1, pow: 0.4 } });
        p.vy = -200;
        A('wind');
      } },
    { id: 'kraken', name: 'Fúria do Kraken', desc: 'Supremo: tentáculos colossais emergem e golpeiam tudo à frente seis vezes.',
      cast(W, p, c) {
        for (let i = 0; i < 6; i++) {
          const x = p.cx + c.f * (40 + i * 34) * c.rm;
          Sp.after(W, 0.15 + i * 0.16, () => {
            const gy = Sp.groundBelow(W, x, p.cy - 10);
            Sp.hitRect(W, { x: x - 16, y: gy - 90, w: 32, h: 90 }, { dmg: c.dmg * 2, el: 'ar', knock: 300, src: 'spell', by: p, status: { type: 'slow', dur: 3, chance: 1, pow: 0.5 } }, 'p');
            FX.shake(4, 0.2); A('water', 0.7);
            Sp.visual(W, 0.6, (g, cam, time, k) => {
              const xx = x - cam.x, yy = gy - cam.y, h = 90 * Math.min(1, (0.6 - k * 0.6) * 6 + 0.2) * k * 1.4;
              g.globalAlpha = Math.min(1, k * 2);
              P.curve(g, [[xx - 8, yy], [xx + Math.sin(time * 6) * 10, yy - h * 0.5], [xx + 6, yy - h]], '#2a6a7a', 9);
              P.curve(g, [[xx - 6, yy], [xx + Math.sin(time * 6) * 10, yy - h * 0.5], [xx + 6, yy - h]], '#4aa0b0', 5);
              for (let j = 1; j < 5; j++) P.circ(g, xx + Math.sin(time * 6) * 8 * (j / 5), yy - h * j / 5, 1.5, '#e0fbff');
              g.globalAlpha = 1;
            });
          });
        }
        if (DL.Env) DL.Env.setWeather(W, 'chuva', 25);
        FX.slowmo(0.5, 0.5);
      } },
  ];

  PW.hades = [
    { id: 'ceifa_almas', name: 'Ceifa de Almas', desc: 'Lança uma foice espectral que atravessa inimigos e devolve vida a cada acerto.',
      cast(W, p, c) {
        Sp.proj(W, { x: p.cx + c.f * 10, y: p.cy - 4, vx: c.f * 300, vy: 0, r: 8, el: 'trevas', dmg: c.dmg * 1.4, pierce: 99, life: 1.1 * c.rm, ghost: true, knock: 100,
          onHit: () => p.heal(p.st.maxHp * 0.03),
          drawFn: (g, x, y, a, time) => { P.glow(g, x, y, 16, '#a45cff', 0.6); g.save(); g.translate(x, y); g.rotate(time * 14); g.strokeStyle = '#d0a0ff'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 1.3); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.stroke(); g.restore(); } });
        A('soul', 0.6);
      } },
    { id: 'maos_tartaro', name: 'Mãos do Tártaro', desc: 'Mãos dos mortos brotam do chão, prendem e esmagam os inimigos ao redor.',
      cast(W, p, c) {
        for (const e of near(W, p, 150 * c.rm)) {
          C.applyStatus(e, { type: 'root', dur: 2.5 * c.dm });
          hit(W, e, c.dmg * 1.3, 'trevas', p, { knock: 0 });
          const x = e.cx, y = e.feet;
          Sp.visual(W, 1.4, (g, cam, time, k) => { const xx = x - cam.x, yy = y - cam.y, h = 16 * Math.min(1, (1.4 - k * 1.4) * 5); g.globalAlpha = Math.min(1, k * 2); for (const s of [-1, 1]) { P.line(g, xx + s * 5, yy, xx + s * 4, yy - h, '#4a2a5a', 3); P.circ(g, xx + s * 4, yy - h, 2.5, '#8a5aa0'); } g.globalAlpha = 1; });
        }
        FX.burst(p.cx, p.feet, { n: 30, colors: ['#a45cff', '#2a0a3a'], spd: 140, life: 0.6, size: 2 });
        A('dark');
      } },
    { id: 'chama_estigia', name: 'Chama Estígia', desc: 'No ar: uma chuva de fogo-fantasma cai em leque, queimando almas.',
      cast(W, p, c) {
        for (let i = 0; i < 9; i++) Sp.after(W, i * 0.04, () => Sp.proj(W, { x: p.cx, y: p.cy, vx: (i - 4) * 50 + c.f * 40, vy: 300, r: 4, el: 'trevas', kind: 'blackfire', dmg: c.dmg * 0.9, life: 1.2, explode: 18, explodeDmg: c.dmg * 0.6, status: { type: 'burn', dur: 3, chance: 0.8, pow: c.dmg * 0.1 } }));
        p.vy = -160;
        A('fire', 0.6);
      } },
    { id: 'exercito_mortos', name: 'Exército dos Mortos', desc: 'Supremo: a escuridão engole o cenário, quatro lobos sombrios surgem e os inimigos ficam aterrorizados (lentos).',
      cast(W, p, c) {
        for (let i = 0; i < 4; i++) W.allies.push(new Sp.ShadowWolf(W, p.cx + (i - 1.5) * 18, p.feet, p));
        for (const e of near(W, p, 300)) C.applyStatus(e, { type: 'slow', dur: 6 * c.dm, pow: 0.45 });
        if (DL.Env) DL.Env.darken(W, 10);
        Sp.boom(W, p.cx, p.cy, 70 * c.rm, c.dmg * 2, 'trevas', 'p', { colors: ['#a45cff', '#2a0a3a', '#ffffff'], sfx: 'soul' });
        FX.slowmo(0.5, 0.45);
      } },
  ];

  PW.ares = [
    { id: 'lanca_sangrenta', name: 'Lança Sangrenta', desc: 'Arremessa uma lança que atravessa a fila de inimigos com força brutal.',
      cast(W, p, c) {
        Sp.proj(W, { x: p.cx + c.f * 10, y: p.cy - 6, vx: c.f * 520, vy: 0, r: 4, dmg: c.dmg * 2, pierce: 99, life: 0.7 * c.rm, knock: 360, drawFn: glowProj('#ff3a2a', '#ffd23f', 18) });
        A('spear');
      } },
    { id: 'terremoto_guerra', name: 'Pisada da Guerra', desc: 'Pisa forte: tremor que atordoa todos no chão por perto.',
      cast(W, p, c) {
        for (const e of near(W, p, 120 * c.rm)) if (e.onGround !== false) { hit(W, e, c.dmg * 1.5, null, p, { knock: 200 }); if (e.stun) e.stun(1.4 * c.dm); }
        Sp.boom(W, p.cx, p.feet - 4, 50 * c.rm, 0, null, 'none', { colors: ['#c08a4a', '#ff3a2a'], sfx: 'earth' });
        FX.shake(7, 0.4);
      } },
    { id: 'meteoro_ares', name: 'Meteoro de Ares', desc: 'No ar: despenca como um meteoro e explode em chamas de guerra.',
      cast(W, p, c) {
        dive(W, p, (x, y) => { Sp.boom(W, x, y - 8, 60 * c.rm, c.dmg * 2.4, 'fogo', 'p', { colors: ['#ff3a2a', '#ffd23f', '#ffffff'] }); FX.shake(8, 0.4); if (DL.Env) DL.Env.burn(W, x, y, 60); });
      } },
    { id: 'campo_batalha', name: 'Campo de Batalha', desc: 'Supremo: lanças fantasmas chovem do céu e você entra em frenesi (+dano e roubo de vida por 10s).',
      cast(W, p, c) {
        p.furyT = Math.max(p.furyT || 0, 10 * c.dm);
        const ts = W.targets().filter((t) => inView(W, t)).slice(0, 10);
        for (let i = 0; i < 12; i++) {
          const x = ts.length ? ts[i % ts.length].cx + U.rand(-10, 10) : p.cx + U.rand(-150, 150);
          Sp.strike(W, { x, y: Sp.groundBelow(W, x, p.cy - 40), w: 14, h: 120, delay: 0.3 + i * 0.07, dmg: c.dmg * 1.6, kind: 'sword', sfx: i % 3 ? null : 'spear', showWarn: true });
        }
        A('roar', 1); FX.slowmo(0.4, 0.45);
      } },
  ];

  PW.atena = [
    { id: 'lanca_sabedoria', name: 'Lança da Sabedoria', desc: 'Lança de luz guiada que persegue o inimigo mais perigoso.',
      cast(W, p, c) {
        Sp.proj(W, { x: p.cx, y: p.cy - 6, vx: c.f * 300, vy: -40, r: 4, el: 'luz', dmg: c.dmg * 2, homing: 8, life: 2, pierce: 1, knock: 200, drawFn: glowProj('#e8d79a', '#ffffff', 16) });
        A('light');
      } },
    { id: 'muralha_sagrada', name: 'Muralha Sagrada', desc: 'Ergue uma muralha de luz à frente que bloqueia projéteis e fere quem a toca.',
      cast(W, p, c) {
        const x = p.cx + c.f * 26, y = p.feet;
        const w = { t: 0, life: 6 * c.dm };
        w.update = (dt, W2) => {
          w.t += dt;
          for (const pr of W2.projs) if (pr.owner !== 'p' && !pr.dead && Math.abs(pr.x - x) < 8 && pr.y > y - 64 && pr.y < y) { pr.owner = 'p'; pr.vx = -pr.vx; pr.dmg *= 1.5; pr.hit = new Set(); }
          if (Math.floor(w.t * 4) !== Math.floor((w.t - dt) * 4)) Sp.hitRect(W2, { x: x - 8, y: y - 64, w: 16, h: 64 }, { dmg: c.dmg * 0.5, el: 'luz', knock: 220, src: 'spell', silent: true, by: p }, 'p');
          FX.light(x, y - 32, 50, '#e8d79a', 0.4);
          return w.t < w.life;
        };
        w.draw = (g, cam, time) => { const xx = x - cam.x, yy = y - cam.y, a = Math.min(1, (w.life - w.t) * 2, w.t * 4); g.globalAlpha = a * 0.7; g.fillStyle = '#e8d79a'; g.fillRect(xx - 4, yy - 64, 8, 64); g.fillStyle = '#ffffff'; g.fillRect(xx - 1, yy - 64, 2, 64); g.globalAlpha = 1; };
        W.effects.push(w);
        A('shield');
      } },
    { id: 'coruja', name: 'Coruja de Atena', desc: 'No ar: invoca a coruja sagrada, que acompanha você disparando penas de luz.',
      cast(W, p, c) {
        turret(W, p, { fly: true, x: p.cx, y: p.y - 18, life: 10 * c.dm, rate: 0.55, range: 240,
          fire: (W2, t, tg) => Sp.proj(W2, Object.assign({ x: t.x, y: t.y, r: 3, el: 'luz', dmg: c.dmg * 0.5, homing: 6, life: 1.5, drawFn: glowProj('#e8d79a', '#ffffff', 7) }, aimAt(t, tg, 300))),
          draw: (g, x, y, time) => { P.glow(g, x, y, 12, '#e8d79a', 0.4); const fl = Math.sin(time * 14) * 3; P.poly(g, [[x - 8, y - fl], [x, y - 2], [x + 8, y - fl], [x, y + 3]], '#c8b890'); P.circ(g, x, y - 3, 3.5, '#e8dcb0'); P.rect(g, x - 2, y - 4, 1, 1, '#ffd23f'); P.rect(g, x + 1, y - 4, 1, 1, '#ffd23f'); } });
        A('light', 0.6);
      } },
    { id: 'estrategia', name: 'Estratégia Divina', desc: 'Supremo: o tempo se dobra à sua mente. Inimigos ficam lentos e todo golpe seu é crítico por 6s.',
      cast(W, p, c) {
        p.timeSlowT = 6 * c.dm;
        p.critAllT = 6 * c.dm;
        FX.flash('#e8d79a', 0.2); FX.slowmo(0.6, 0.35);
        A('divine', 1);
      } },
  ];

  PW.apolo = [
    { id: 'flecha_sol', name: 'Flecha do Sol', desc: 'Dispara uma flecha incandescente que explode em luz solar.',
      cast(W, p, c) {
        Sp.proj(W, { x: p.cx + c.f * 8, y: p.cy - 4, vx: c.f * 420, vy: 0, r: 4, el: 'luz', kind: 'firearrow', dmg: c.dmg * 1.4, life: 1.2, explode: 36 * c.rm, explodeDmg: c.dmg * 1.4, status: { type: 'burn', dur: 3, chance: 0.8, pow: c.dmg * 0.12 } });
        A('arrow');
      } },
    { id: 'coro_curador', name: 'Coro Curador', desc: 'Um círculo de luz cura você e os aliados e remove efeitos negativos.',
      cast(W, p, c) {
        for (const pl of W.allPlayers()) { pl.heal(pl.st.maxHp * 0.25 * c.k); pl.status = {}; }
        Sp.zone(W, { x: p.cx, y: p.feet, w: 100 * c.rm, h: 40, life: 4 * c.dm, tick: 0.5, dmg: c.dmg * 0.3, el: 'luz', kind: 'aura', heal: p.st.maxHp * 0.015, owner: 'p' });
        A('heal');
      } },
    { id: 'chuva_solar', name: 'Chuva Solar', desc: 'No ar: cinco feixes de sol descem sobre o campo de batalha.',
      cast(W, p, c) {
        for (let i = 0; i < 5; i++) {
          const x = p.cx + (i - 2) * 40 * c.rm;
          Sp.strike(W, { x, y: Sp.groundBelow(W, x, p.cy), w: 18, h: 120, delay: 0.15 + i * 0.08, dmg: c.dmg * 1.5, el: 'luz', kind: 'pillar', status: { type: 'burn', dur: 2, chance: 0.6, pow: c.dmg * 0.1 } });
        }
        p.vy = -150;
      } },
    { id: 'supernova', name: 'Supernova', desc: 'Supremo: concentra o sol e explode; inimigos na tela ficam cegos (atordoados) e queimando.',
      cast(W, p, c) {
        Sp.after(W, 0.5, () => {
          Sp.boom(W, p.cx, p.cy, 110 * c.rm, c.dmg * 3, 'luz', 'p', { colors: ['#ffd86b', '#ffffff', '#ff9a3a'], sfx: 'explosion' });
          for (const e of W.targets()) if (inView(W, e)) { if (e.stun) e.stun(2 * c.dm); C.applyStatus(e, { type: 'burn', dur: 4, pow: c.dmg * 0.15 }); }
          FX.flash('#ffffff', 0.5); FX.shake(8, 0.5);
        });
        p.inv = Math.max(p.inv, 0.8);
        FX.slowmo(0.5, 0.4);
        A('light', 1);
      } },
  ];

  PW.artemis = [
    { id: 'tiro_perfurante', name: 'Tiro Perfurante', desc: 'Flecha pesada de prata que atravessa tudo e sempre causa acerto crítico.',
      cast(W, p, c) {
        Sp.proj(W, { x: p.cx + c.f * 8, y: p.cy - 4, vx: c.f * 600, vy: 0, r: 4, el: 'ar', kind: 'bigarrow', dmg: c.dmg * 1.6 * p.st.critDmg, pierce: 99, life: 0.8, knock: 260, crit: true });
        A('arrow', 1);
      } },
    { id: 'armadilha', name: 'Armadilha de Caça', desc: 'Arma uma armadilha que prende o primeiro inimigo e explode em estilhaços de luar.',
      cast(W, p, c) {
        const x = p.cx + c.f * 20, y = p.feet;
        const tr = { t: 0, life: 15, back: true };
        tr.update = (dt, W2) => {
          tr.t += dt;
          for (const e of W2.targets()) if (Math.abs(e.cx - x) < 14 && Math.abs(e.feet - y) < 10) {
            C.applyStatus(e, { type: 'root', dur: 3 * c.dm });
            Sp.boom(W2, x, y - 6, 40 * c.rm, c.dmg * 2.2, 'ar', 'p', { colors: ['#c8d8ff', '#ffffff'], sfx: 'explosion' });
            e.markT = 8;
            return false;
          }
          return tr.t < tr.life;
        };
        tr.draw = (g, cam, time) => { const xx = x - cam.x, yy = y - cam.y; P.line(g, xx - 7, yy - 1, xx + 7, yy - 1, '#8a8a9a', 2); for (let i = -2; i <= 2; i++) P.line(g, xx + i * 3, yy - 1, xx + i * 3.5, yy - 5, '#c8d8ff', 1); if (Math.floor(time * 3) % 2) P.rect(g, xx - 1, yy - 3, 2, 2, '#c8d8ff'); };
        W.effects.push(tr);
        A('block');
      } },
    { id: 'salto_lunar', name: 'Salto Lunar', desc: 'No ar: um mortal para trás disparando uma rajada de flechas para baixo.',
      cast(W, p, c) {
        p.vy = -260; p.vx = -c.f * 160;
        for (let i = 0; i < 7; i++) Sp.after(W, i * 0.05, () => Sp.proj(W, { x: p.cx, y: p.cy, vx: c.f * (120 + i * 30), vy: 300, r: 3, el: 'ar', kind: 'arrow', dmg: c.dmg * 0.8, life: 1, homing: 3 }));
        A('arrow');
      } },
    { id: 'matilha_prata', name: 'Matilha de Prata', desc: 'Supremo: três lobos de prata caçam ao seu lado e todos os inimigos à vista ficam marcados.',
      cast(W, p, c) {
        for (let i = 0; i < 3; i++) { const w = new Sp.ShadowWolf(W, p.cx + (i - 1) * 16, p.feet, p); w.silver = true; w.life = 12 * c.dm; W.allies.push(w); }
        for (const e of W.targets()) if (inView(W, e)) e.markT = 10 * c.dm;
        A('growl', 1); FX.slowmo(0.4, 0.5);
      } },
  ];

  PW.hefesto = [
    { id: 'martelo', name: 'Martelo Arremessado', desc: 'Arremessa o martelo, que gira, esmaga tudo e volta para a sua mão.',
      cast(W, p, c) {
        const pr = Sp.proj(W, { x: p.cx + c.f * 8, y: p.cy - 4, vx: c.f * 340, vy: 0, r: 6, el: 'fogo', dmg: c.dmg * 1.4, pierce: 99, life: 1.4, ghost: true, knock: 240,
          drawFn: (g, x, y, a, time) => { g.save(); g.translate(x, y); g.rotate(time * 16); P.rect(g, -1, -7, 2, 12, '#6a4a2a'); P.rect(g, -6, -9, 12, 6, '#8a8a92'); P.rect(g, -6, -9, 12, 2, '#c8c8d0'); g.restore(); P.glow(g, x, y, 10, '#ff8a2a', 0.35); } });
        const back = { t: 0 };
        back.update = () => { back.t += 1 / 60; if (back.t > 0.55 && !pr.dead) { const dx = p.cx - pr.x, dy = p.cy - pr.y, d = Math.hypot(dx, dy) || 1; pr.vx = dx / d * 380; pr.vy = dy / d * 380; if (d < 14) { pr.dead = true; pr.life = 0; return false; } if (back.t > 0.56 && back.t < 0.58) pr.hit = new Set(); } return !pr.dead && pr.life > 0; };
        back.draw = () => {};
        W.effects.push(back);
        A('hammer');
      } },
    { id: 'torre_bronze', name: 'Torre de Bronze', desc: 'Forja uma torre autômata que dispara rebites incandescentes por 12s.',
      cast(W, p, c) {
        turret(W, p, { x: p.cx + c.f * 22, y: Sp.groundBelow(W, p.cx + c.f * 22, p.cy), life: 12 * c.dm, rate: 0.5, range: 220,
          fire: (W2, t, tg) => { Sp.proj(W2, Object.assign({ x: t.x, y: t.y - 16, r: 3, el: 'fogo', dmg: c.dmg * 0.55, life: 1.2, kind: 'fireball' }, aimAt({ x: t.x, y: t.y - 16 }, tg, 330))); A('hit', 0.3); },
          draw: (g, x, y, time) => { P.rect(g, x - 7, y - 14, 14, 14, '#8a6a3a'); P.rect(g, x - 7, y - 14, 14, 3, '#c8a060'); P.rect(g, x - 4, y - 20, 8, 6, '#6a4a2a'); P.rect(g, x - 2, y - 18, 4, 2, '#ff8a2a'); P.glow(g, x, y - 17, 6, '#ff6a1a', 0.4 + 0.2 * Math.sin(time * 8)); } });
        A('forge');
      } },
    { id: 'bigorna', name: 'Bigorna Celeste', desc: 'No ar: uma bigorna gigante despenca sobre os inimigos abaixo.',
      cast(W, p, c) {
        const x = p.cx + c.f * 30;
        Sp.strike(W, { x, y: Sp.groundBelow(W, x, p.cy), w: 40 * c.rm, h: 60, delay: 0.45, dmg: c.dmg * 3, el: 'terra', kind: 'rock', boomR: 40 * c.rm, boomDmg: c.dmg, showWarn: true, shake: 8, sfx: 'hammer' });
        Sp.visual(W, 0.45, (g, cam, time, k) => { const xx = x - cam.x, yy = Sp.groundBelow(W, x, p.cy) - cam.y - 140 * k; P.rect(g, xx - 14, yy - 12, 28, 8, '#5a5a62'); P.rect(g, xx - 8, yy - 4, 16, 6, '#4a4a52'); P.rect(g, xx - 12, yy + 2, 24, 4, '#3a3a42'); });
        p.vy = -120;
      } },
    { id: 'colosso', name: 'Colosso de Bronze', desc: 'Supremo: o corpo vira bronze (defesa altíssima e escudo por 10s) e um anel de lava irrompe.',
      cast(W, p, c) {
        p.defBuffT = 10 * c.dm; p.bronzeT = 10 * c.dm;
        p.shieldHP = Math.max(p.shieldHP, p.st.maxHp * 0.4); p.shieldT = Math.max(p.shieldT, 10);
        for (let i = 0; i < 10; i++) { const a = i / 10; Sp.after(W, 0.05 * i, () => D.eruption(W, p.cx + Math.cos(a * Math.PI * 2) * 80 * c.rm, p.feet, c.dmg * 1.3, p)); }
        FX.shake(7, 0.5); A('forge', 1); FX.slowmo(0.4, 0.45);
      } },
  ];

  PW.hermes = [
    { id: 'caduceu', name: 'Serpentes do Caduceu', desc: 'Duas serpentes de luz perseguem inimigos e os envenenam.',
      cast(W, p, c) {
        for (const s of [-1, 1]) Sp.proj(W, { x: p.cx, y: p.cy - 4, vx: c.f * 200, vy: s * 120, r: 4, el: 'ar', dmg: c.dmg * 1.1, homing: 7, life: 2.2, status: { type: 'poison', dur: 4, chance: 1, pow: c.dmg * 0.08 },
          drawFn: (g, x, y, a, time) => { P.glow(g, x, y, 10, '#7affb0', 0.5); for (let i = 0; i < 4; i++) P.circ(g, x - Math.cos(a) * i * 3, y - Math.sin(a) * i * 3 + Math.sin(time * 20 + i) * 1.5, 2.2 - i * 0.4, i ? '#4ac87a' : '#d0ffe0'); } });
        A('hiss', 0.6);
      } },
    { id: 'roubo_veloz', name: 'Roubo Veloz', desc: 'Atravessa os inimigos à frente num piscar de olhos, roubando ouro de cada um.',
      cast(W, p, c) {
        const ts = front(W, p, 160 * c.rm);
        for (const e of ts) { hit(W, e, c.dmg * 1.3, 'ar', p); W.dropGold(e.cx, e.cy - 6, 3 + Math.round(e.lvl * 0.8)); }
        p.dashT = 0.2; p.dashV = c.f * 700; p.inv = Math.max(p.inv, 0.4);
        FX.burst(p.cx, p.cy, { n: 20, colors: ['#ffd23f', '#7fd8ff'], spd: 120, life: 0.4, size: 2 });
        A('coin', 0.7); A('dodge');
      } },
    { id: 'sandalias', name: 'Sandálias Aladas', desc: 'No ar: impulso aéreo que dispara lâminas de vento para frente e para baixo.',
      cast(W, p, c) {
        p.vy = -280; p.jumpsLeft = Math.max(p.jumpsLeft || 0, 1);
        for (const [vx, vy] of [[1, 0], [0.7, 0.7], [0.3, 1]]) Sp.proj(W, { x: p.cx, y: p.cy, vx: c.f * vx * 360, vy: vy * 360, r: 4, el: 'ar', dmg: c.dmg * 1.1, pierce: 2, life: 0.7, drawFn: glowProj('#7fd8ff', '#ffffff', 10) });
        A('wind');
      } },
    { id: 'mensageiro_tempo', name: 'Mensageiro do Tempo', desc: 'Supremo: você fica rápido como o pensamento e o mundo desacelera por 6s.',
      cast(W, p, c) {
        p.hasteT = Math.max(p.hasteT || 0, 8 * c.dm); p.timeSlowT = 6 * c.dm;
        FX.flash('#7fd8ff', 0.2); FX.slowmo(0.5, 0.35);
        A('dodge', 1);
      } },
  ];

  PW.demeter = [
    { id: 'espinhos', name: 'Trilha de Espinhos', desc: 'Espinhos brotam do chão em sequência à frente, envenenando.',
      cast(W, p, c) {
        for (let i = 1; i <= 7; i++) { const x = p.cx + c.f * i * 24 * c.rm; Sp.strike(W, { x, y: Sp.groundBelow(W, x, p.cy - 10), w: 18, h: 30, delay: 0.06 * i, dmg: c.dmg * 1.1, el: 'terra', kind: 'spike', status: { type: 'poison', dur: 3, chance: 0.8, pow: c.dmg * 0.08 }, sfx: i % 2 ? null : 'earth' }); }
      } },
    { id: 'jardim', name: 'Jardim Curativo', desc: 'Um jardim floresce ao seu redor: cura forte e contínua por 6s.',
      cast(W, p, c) {
        p.heal(p.st.maxHp * 0.15 * p.st.healMult);
        Sp.zone(W, { x: p.cx, y: p.feet, w: 120 * c.rm, h: 40, life: 6 * c.dm, tick: 0.5, dmg: 0, kind: 'aura', heal: p.st.maxHp * 0.03 * p.st.healMult, owner: 'p' });
        if (DL.Env) DL.Env.grow(W, p.cx, 100);
        A('heal');
      } },
    { id: 'petalas', name: 'Chuva de Pétalas', desc: 'No ar: pétalas afiadas perseguem os inimigos próximos.',
      cast(W, p, c) {
        for (let i = 0; i < 10; i++) Sp.proj(W, { x: p.cx, y: p.cy, vx: Math.cos(i * 0.63) * 160, vy: Math.sin(i * 0.63) * 160, r: 3, el: 'terra', dmg: c.dmg * 0.6, homing: 6, life: 2,
          drawFn: (g, x, y, a, time) => { g.save(); g.translate(x, y); g.rotate(time * 10 + i); P.poly(g, [[0, -3], [2, 0], [0, 3], [-2, 0]], i % 2 ? '#ff8ac8' : '#ffd0e8'); g.restore(); } });
        p.vy = -120; A('roots', 0.6);
      } },
    { id: 'colheita', name: 'Colheita', desc: 'Supremo: drena a vida de todos os inimigos à vista; você é curado pela metade do dano.',
      cast(W, p, c) {
        let total = 0;
        for (const e of W.targets()) if (inView(W, e)) { const d = hit(W, e, c.dmg * 2, 'terra', p, { knock: 0 }) || 0; total += d; D.rootsFx(W, e.cx, e.feet); const x = e.cx, y = e.cy; Sp.visual(W, 0.6, (g, cam, time, k) => { g.globalAlpha = k; P.line(g, x - cam.x, y - cam.y, p.cx - cam.x, p.cy - cam.y, '#7affb0', 1.5); g.globalAlpha = 1; }); }
        p.heal(total * 0.5);
        if (DL.Env) DL.Env.grow(W, p.cx, 160);
        FX.slowmo(0.4, 0.45); A('roots', 1);
      } },
  ];

  // nomes para a interface (poder 1 = poder clássico)
  for (const id of DL.GOD_ORDER) {
    const Gd = DL.GODS[id];
    Gd.powers = [Object.assign({ slot: 0 }, Gd.power)].concat(PW[id].map((x, i) => Object.assign({ slot: i + 1 }, x)));
  }

  D.slotUnlocked = (i) => { const s = D.state(); return !!s && s.rank >= D.SLOTS[i].unlock; };
  D.powersUnlocked = () => D.SLOTS.filter((_, i) => D.slotUnlocked(i)).length;
  /** Qual poder o comando atual seleciona. */
  D.pickSlot = function (p) {
    const inp = p.inp;
    if (p.blocking || p.state === 'block' || inp.down('block')) return 4;
    if (inp.down('up')) return 1;
    if (inp.down('down')) return 2;
    if (!p.onGround) return 3;
    return 0;
  };
  D.slotCost = (p, i) => (i === 0 ? D.powerCost(p) : p.ascT > 0 && D.rank('d4') ? 0 : Math.round(D.SLOTS[i].cost * (D.rank('d3a') ? 0.75 : 1)));

  /** Lança o poder do espaço i (1..4). O espaço 0 usa D.castPower. */
  D.castSlot = function (W, p, G, i, k, echo) {
    if (i === 0) return D.castPower(W, p, G, k, echo);
    const pw = PW[G.id || D.godId()][i - 1];
    const c = { dmg: D.scaleDmg(p) * D.powerMult(p) * k, rm: D.rangeMult(), dm: D.durMult(), f: p.face, echo, k };
    D.mark = true;
    A('divine', 0.7);
    FX.ring(p.cx, p.cy, G.color, 36 * c.rm, 0.45, 3);
    FX.text(p.cx, p.y - 20, pw.name, G.color);
    pw.cast(W, p, c);
    D.mark = false;
  };
})();
