/* =========================================================================
 * Jogo: chefes. Cada chefe tem um repertório de golpes (padrões) que muda
 * por fase. Os golpes são montados por "fábricas" (slam, investida,
 * rajada, chuva, sopro, feixe, invocação...). MALDRAK possui 3 fases:
 * 1) terra: fogo negro, garras, investidas e rajadas;
 * 2) voo: destrói a arena, invoca monstros, ataques de área;
 * 3) fúria: olhos vermelhos, seis elementos corrompidos e o ataque final.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, S = DL.Sprites, C = DL.Combat, Sp = DL.Spells, T = DL.TILE;
  const A = (n, v) => DL.Audio.sfx(n, v);

  // ---- Fábricas de golpes ----------------------------------------------------------------
  const M = {};
  /** Golpe corpo a corpo com caixa de acerto (e ondas de choque opcionais). */
  M.slam = (o) => ({
    name: o.name || 'slam', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.faceP(W); b.pose = o.pose || 'heavy'; b.poseT = 0; d.hit = new Set(); if (o.approach) d.appr = true; },
    update(b, W, dt, t, d) {
      const wu = (o.windup || 0.7) * b.speedMul;
      if (d.appr && t < wu) { const dx = W.player.cx - b.cx; if (Math.abs(dx) > (o.reach || 60)) b.vx = U.sign(dx) * b.walk; else b.vx = 0; b.faceP(W); }
      else b.vx = 0;
      b.tele = t < wu;
      if (t >= wu && !d.done) {
        d.done = true;
        const [bx, by, bw, bh] = o.box;
        const R = { x: b.face > 0 ? b.cx + bx : b.cx - bx - bw, y: b.feet + by, w: bw, h: bh };
        Sp.hitRect(W, R, { dmg: b.dmg * (o.mult || 1), knock: o.knock || 300, src: b, status: o.status, el: o.el }, 'e', d.hit);
        A(o.sfx || 'swingHeavy');
        FX.shake(o.shake || 5, 0.3);
        if (o.waves) {
          A('earth');
          FX.dust(b.cx + b.face * bw * 0.5, b.feet, 18);
          for (const dir of o.waves === 2 ? [-1, 1] : [b.face]) Sp.wave(W, { x: b.cx + dir * 20, y: b.feet, dir, spd: o.waveSpd || 240, dmg: b.dmg * 0.7, owner: 'e', w: 16, h: o.waveH || 16, life: 1.6, color: o.waveCol || '#a89070', el: o.el });
        }
        if (o.after) o.after(b, W);
      }
      return t >= wu + (o.recover || 0.6);
    },
  });
  /** Investida até a parede (pule por cima, fique na plataforma ou esquive). */
  M.charge = (o) => ({
    name: 'charge', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.faceP(W); b.pose = o.pose || 'roar'; d.hit = new Set(); d.st = 0; A('roar', 0.6); },
    update(b, W, dt, t, d) {
      const wu = (o.windup || 0.8) * b.speedMul;
      if (t < wu) { b.vx = 0; b.tele = true; return false; }
      b.tele = false;
      b.pose = o.runPose || 'run';
      b.vx = b.face * (o.spd || 260) / b.speedMul;
      const hb = b.hurtbox();
      const R = { x: hb.x, y: b.feet - (o.h || hb.h * 0.6), w: hb.w, h: o.h || hb.h * 0.6 };
      Sp.hitRect(W, R, { dmg: b.dmg * (o.mult || 1.1), knock: 380, src: b }, 'e', d.hit);
      if (Math.random() < 0.6) FX.dust(b.cx - b.face * hb.w / 2, b.feet, 2);
      if (b.hitWall || t > wu + (o.dur || 2.5)) {
        if (b.hitWall) { FX.shake(6, 0.4); A('earth'); if (o.rocks) for (let i = 0; i < o.rocks; i++) { const x = U.rand(W.level.pxW * 0.15, W.level.pxW * 0.85); Sp.strike(W, { owner: 'e', x, y: 14 * T, w: 18, h: 30, delay: 0.5 + i * 0.12, dmg: b.dmg * 0.6, kind: 'rock', boomR: 18, sfx: null }); } }
        b.vx = 0;
        b.faceP(W);
        return true;
      }
      return false;
    },
  });
  /** Rajada de projéteis. */
  M.volley = (o) => ({
    name: o.name || 'volley', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.faceP(W); b.pose = o.pose || 'cast'; d.n = 0; },
    update(b, W, dt, t, d) {
      b.vx = 0;
      const wu = (o.windup || 0.6) * b.speedMul;
      b.tele = t < wu;
      const iv = o.interval || 0.15;
      while (t >= wu + d.n * iv && d.n < (o.n || 3)) {
        const src = b.mouth();
        const p = W.player;
        let a = Math.atan2(p.cy - src.y, p.cx - src.x);
        if (o.spread) a += (d.n - ((o.n || 3) - 1) / 2) * o.spread;
        if (o.arc) {
          const tt = 0.9, vx = (p.cx + U.rand(-50, 50) - src.x) / tt, vy = (p.cy - src.y - 0.5 * 600 * tt * tt) / tt;
          Sp.proj(W, { owner: 'e', x: src.x, y: src.y, vx, vy, grav: 600, r: o.r || 6, kind: o.kind, el: o.el, dmg: b.dmg * (o.mult || 0.7), life: 3, status: o.status, src: b, explode: o.explode || 0, explodeDmg: b.dmg * 0.5 });
        } else {
          Sp.proj(W, { owner: 'e', x: src.x, y: src.y, vx: Math.cos(a) * (o.spd || 200), vy: Math.sin(a) * (o.spd || 200), r: o.r || 5, kind: o.kind, el: o.el, dmg: b.dmg * (o.mult || 0.7), life: 3.5, homing: o.homing || 0, status: o.status, src: b, ghost: !!o.ghost, explode: o.explode || 0, explodeDmg: b.dmg * 0.5 });
        }
        A(o.sfx || 'magic', 0.5);
        d.n++;
      }
      return t >= wu + (o.n || 3) * iv + (o.recover || 0.5);
    },
  });
  /** Chuva de golpes telegrafados (meteoros, raios, estalactites, pilares). */
  M.rain = (o) => ({
    name: o.name || 'rain', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.pose = o.pose || 'roar'; d.n = 0; A(o.startSfx || 'roar', 0.6); },
    update(b, W, dt, t, d) {
      b.vx = 0;
      const iv = o.interval || 0.2;
      const wu = o.windup || 0.5;
      b.tele = t < wu;
      while (t >= wu + d.n * iv && d.n < o.n) {
        const p = W.player;
        const x = o.target === 'player' || (o.target === 'mix' && d.n % 2 === 0) ? p.cx + U.rand(-30, 30) : U.rand(W.level.pxW * 0.06, W.level.pxW * 0.94);
        const y = Sp.groundBelow(W, x, o.fromY || 0);
        Sp.strike(W, { owner: 'e', x, y, w: o.sw || 22, h: o.sh || 60, delay: o.delay || 0.8, dmg: b.dmg * (o.mult || 0.8), kind: o.kind, el: o.el, status: o.status, boomR: 20, sfx: d.n % 2 ? null : undefined, after: 0.3, shake: o.kind === 'meteor' ? 2 : 0 });
        if (o.floor) Sp.after(W, o.delay || 0.8, () => Sp.zone(W, { owner: 'e', x, y, w: 34, h: 10, life: o.floor, tick: 0.4, dmg: b.dmg * 0.25, kind: o.floorKind || 'flames', el: o.el, status: o.floorStatus }));
        d.n++;
      }
      return t >= wu + o.n * iv + (o.recover || 0.8);
    },
  });
  /** Sopro contínuo (fogo, gelo, fogo negro). */
  M.breath = (o) => ({
    name: 'breath', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.faceP(W); b.pose = 'roar'; A('roar', 0.5); d.acc = 0; d.ang = o.angle0 || 0.35; },
    update(b, W, dt, t, d) {
      b.vx = 0;
      const wu = (o.windup || 0.8) * b.speedMul;
      b.tele = t < wu;
      if (t < wu) return false;
      b.pose = 'breath';
      const dur = o.dur || 1.8;
      const k = (t - wu) / dur;
      d.acc += dt;
      const src = b.mouth();
      const ang = U.lerp(o.angle0 || 0.35, o.angle1 || 0.9, o.sweep ? k : 0.5);
      if (d.acc > 0.05) {
        d.acc = 0;
        const a = b.face > 0 ? ang : Math.PI - ang;
        Sp.proj(W, { owner: 'e', x: src.x, y: src.y, vx: Math.cos(a) * 260 + U.rand(-20, 20), vy: Math.sin(a) * 260 + U.rand(-20, 20), r: 6, kind: o.kind || 'fireball', el: o.el, dmg: b.dmg * (o.mult || 0.35), life: 1.2, status: o.status, src: b, ghost: true });
        if (Math.random() < 0.4) A('fire', 0.3);
      }
      FX.light(src.x, src.y, 80, o.kind === 'icebolt' ? '#bff4ff' : '#ff6a1f', 0.7);
      if (t >= wu + dur) { b.pose = 'idle'; return t >= wu + dur + (o.recover || 0.6); }
      return false;
    },
  });
  /** Feixe horizontal (laser do olho, foice sombria). */
  M.beam = (o) => ({
    name: 'beam', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.faceP(W); b.pose = o.pose || 'cast'; d.fired = 0; d.heights = o.heights || [o.height || 30]; },
    update(b, W, dt, t, d) {
      b.vx = 0;
      const wu = (o.windup || 0.9) * b.speedMul;
      const gap = o.gap || 1.0;
      const i = d.fired;
      if (i < d.heights.length) {
        const tt = wu + i * gap;
        const y = b.feet - d.heights[i];
        // aviso
        if (t > tt - wu * 0.9 && t < tt) Sp.visual(W, dt * 1.1, (g, cam) => { g.fillStyle = 'rgba(255,40,40,0.25)'; g.fillRect(0, y - cam.y - 5, DL.VW, 10); });
        if (t >= tt) {
          d.fired++;
          const src = b.mouth();
          Sp.beam(W, { owner: 'e', x: src.x, y, dir: b.face, len: 640, thick: o.thick || 12, life: 0.45, dmg: b.dmg * (o.mult || 1), el: o.el, color: o.color || '#ff3a3a', unblockable: false });
          A(o.sfx || 'lightning', 0.7);
          FX.shake(3, 0.2);
        }
      }
      b.tele = t < wu;
      return t >= wu + d.heights.length * gap + 0.4;
    },
  });
  /** Invocação de lacaios. */
  M.summon = (o) => ({
    name: 'summon', w: o.w || 0.7, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.pose = 'roar'; A('roar', 0.5); d.done = false; },
    update(b, W, dt, t, d) {
      b.vx = 0;
      b.tele = t < 0.8;
      if (t >= 0.8 && !d.done) {
        d.done = true;
        const alive = W.enemies.filter((e) => !e.dead).length;
        const n = Math.max(0, Math.min(o.n, (o.max || 6) - alive));
        for (let i = 0; i < n; i++) {
          const x = U.rand(W.level.pxW * 0.15, W.level.pxW * 0.85);
          const type = Array.isArray(o.type) ? U.choice(o.type) : o.type;
          const e = W.spawnEnemy(type, x, DL.ENEMIES[type].flying ? 9 * T : 14 * T, Math.max(1, b.lvl - 2));
          if (e) { e.aggro = true; FX.burst(x, 13 * T, { n: 16, colors: ['#8a3cff', '#ff3a6a'], spd: 70, life: 0.6, size: 2, grav: -20, glow: true }); }
        }
        A('dark', 0.6);
      }
      return t > 1.5;
    },
  });
  /** Salto esmagador na posição do jogador. */
  M.leap = (o) => ({
    name: 'leap', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.faceP(W); b.pose = 'heavy'; d.st = 0; d.hit = new Set(); },
    update(b, W, dt, t, d) {
      const wu = 0.5 * b.speedMul;
      if (d.st === 0) { b.vx = 0; b.tele = true; if (t >= wu) { d.st = 1; const dx = W.player.cx - b.cx; b.vy = -(o.jump || 480); b.vx = dx / 1.0; b.onGround = false; A('jump', 0.8); } return false; }
      b.tele = false;
      if (d.st === 1 && t > wu + 0.15 && b.onGround) {
        d.st = 2; b.vx = 0; d.land = t;
        FX.shake(7, 0.4); A('earth'); FX.dust(b.cx, b.feet, 20);
        const hb = b.hurtbox();
        Sp.hitRect(W, { x: hb.x - 10, y: b.feet - 30, w: hb.w + 20, h: 30 }, { dmg: b.dmg * (o.mult || 1.2), knock: 340, src: b }, 'e', d.hit);
        for (const dir of [-1, 1]) Sp.wave(W, { x: b.cx + dir * hb.w / 2, y: b.feet, dir, spd: 260, dmg: b.dmg * 0.7, owner: 'e', w: 16, h: o.waveH || 16, life: 1.6, color: o.waveCol || '#a89070' });
        if (o.after) o.after(b, W);
      }
      return d.st === 2 && t > d.land + 0.7;
    },
  });
  /** Teletransporte (mago). */
  M.teleport = (o) => ({
    name: 'teleport', w: o.w || 0.6, phase: o.phase,
    start(b, W, d) { d.done = false; },
    update(b, W, dt, t, d) {
      if (t > 0.3 && !d.done) {
        d.done = true;
        FX.burst(b.cx, b.cy, { n: 30, colors: ['#8a3cff', '#2a0a3a', '#ff3a6a'], spd: 120, life: 0.6, grav: 0, size: 2, glow: true });
        const p = W.player;
        const side = p.cx < W.level.pxW / 2 ? 1 : -1;
        b.x = U.clamp(p.cx + side * U.rand(120, 200), 40, W.level.pxW - 40 - b.w);
        b.faceP(W);
        FX.burst(b.cx, b.cy, { n: 30, colors: ['#8a3cff', '#2a0a3a', '#ff3a6a'], spd: 120, life: 0.6, grav: 0, size: 2, glow: true });
        A('dark', 0.6);
      }
      return t > 0.6;
    },
  });
  /** Voo (dragões): sobe, sobrevoa e lança projéteis/mergulha. */
  M.flight = (o) => ({
    name: 'flight', w: o.w || 1, phase: o.phase, maxPhase: o.maxPhase,
    start(b, W, d) { b.flyMode = true; b.pose = 'fly'; d.n = 0; d.dir = b.cx < W.level.pxW / 2 ? 1 : -1; A('roar', 0.5); d.hit = new Set(); },
    update(b, W, dt, t, d) {
      const L = W.level;
      const ty = (o.alt || 60);
      b.y = U.lerp(b.y, ty + Math.sin(t * 3) * 8, Math.min(1, dt * 2));
      b.vx = d.dir * (o.spd || 120);
      b.face = d.dir;
      if ((d.dir > 0 && b.x + b.w > L.pxW - 30) || (d.dir < 0 && b.x < 30)) { d.dir *= -1; d.n++; }
      if (o.shots && Math.random() < dt * o.shots) {
        const src = b.mouth();
        const p = W.player;
        const a = Math.atan2(p.cy - src.y, p.cx - src.x);
        Sp.proj(W, { owner: 'e', x: src.x, y: src.y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, r: 6, kind: o.kind || 'fireball', el: o.el, dmg: b.dmg * 0.6, life: 3, status: o.status, src: b, explode: 22, explodeDmg: b.dmg * 0.4 });
        A('fire', 0.4);
      }
      if (o.drop && Math.random() < dt * o.drop) {
        const x = b.cx + U.rand(-40, 40);
        Sp.strike(W, { owner: 'e', x, y: Sp.groundBelow(W, x, b.feet), w: 22, h: 40, delay: 0.7, dmg: b.dmg * 0.6, kind: o.dropKind || 'meteor', el: o.el, sfx: null, boomR: 18 });
      }
      if (d.n >= (o.passes || 2) || t > 8) { b.flyMode = false; return true; }
      return false;
    },
  });

  // ---- Repertório de cada chefe ---------------------------------------------------------
  const MOVES = {
    gorlak: [
      M.slam({ box: [0, -64, 64, 66], mult: 1, windup: 0.6, approach: true, reach: 50, pose: 'atk1', sfx: 'swingHeavy', shake: 3 }),
      M.charge({ spd: 250, mult: 1.1, windup: 0.7, w: 0.8 }),
      M.leap({ mult: 1.2, jump: 420, w: 0.7 }),
      M.volley({ kind: 'spark', n: 3, spread: 0.18, spd: 230, mult: 0.6, pose: 'atk1', sfx: 'swing', w: 0.6 }),
      M.summon({ type: 'goblin', n: 2, max: 3, w: 0.5, phase: 2 }),
    ],
    aranha_rainha: [
      M.charge({ spd: 300, mult: 1, windup: 0.6, dur: 1.2, pose: 'atk', runPose: 'run' }),
      M.volley({ kind: 'web', n: 3, spread: 0.25, spd: 200, mult: 0.5, pose: 'atk', status: { type: 'slow', dur: 3, chance: 1, pow: 0.4 }, sfx: 'squeak' }),
      M.summon({ type: 'aranha', n: 3, max: 5, w: 0.6 }),
      M.rain({ kind: 'icicle', n: 8, interval: 0.15, mult: 0.6, target: 'mix', status: { type: 'poison', dur: 4, chance: 0.7, pow: 5 }, pose: 'atk', startSfx: 'squeak', w: 0.8 }),
      M.leap({ mult: 1.3, jump: 520, phase: 2 }),
      M.volley({ kind: 'venom', n: 6, spread: 0.12, spd: 230, mult: 0.45, arc: true, pose: 'atk', status: { type: 'poison', dur: 4, chance: 0.8, pow: 5 }, sfx: 'squeak', phase: 2 }),
    ],
    rei_troll: [
      M.slam({ box: [-10, -100, 100, 104], mult: 1.1, windup: 0.85, approach: true, reach: 70, waves: 2, waveH: 18 }),
      M.charge({ spd: 230, mult: 1.2, windup: 0.9, rocks: 5 }),
      M.volley({ kind: 'boulder', n: 2, arc: true, r: 9, mult: 0.9, pose: 'heavy', interval: 0.6, sfx: 'swingHeavy' }),
      M.leap({ mult: 1.3, jump: 500, waveH: 20 }),
      M.rain({ kind: 'rock', n: 9, interval: 0.2, mult: 0.7, target: 'mix', phase: 2 }),
      M.summon({ type: 'goblin', n: 2, max: 3, phase: 2, w: 0.4 }),
    ],
    dragao_fogo: [
      M.breath({ kind: 'fireball', el: 'fogo', angle0: 0.15, angle1: 0.8, sweep: true, dur: 1.8, status: { type: 'burn', dur: 3, chance: 0.4, pow: 6 } }),
      M.slam({ box: [10, -70, 90, 72], mult: 1.1, windup: 0.6, pose: 'claw', approach: true, reach: 90, sfx: 'swingHeavy' }),
      M.charge({ spd: 240, mult: 1.2, windup: 0.9, h: 60 }),
      M.flight({ alt: 40, spd: 140, shots: 2.2, passes: 2, kind: 'fireball', el: 'fogo', w: 1.2 }),
      M.rain({ kind: 'meteor', n: 8, interval: 0.25, mult: 0.8, el: 'fogo', target: 'mix', floor: 3, phase: 2 }),
      M.flight({ alt: 40, spd: 160, drop: 2.5, passes: 2, dropKind: 'meteor', el: 'fogo', phase: 2 }),
    ],
    dragao_gelo: [
      M.breath({ kind: 'icebolt', el: 'ar', angle0: 0.15, angle1: 0.8, sweep: true, dur: 1.8, status: { type: 'slow', dur: 2.5, chance: 0.8, pow: 0.4 } }),
      M.slam({ box: [10, -70, 90, 72], mult: 1.1, windup: 0.6, pose: 'claw', approach: true, reach: 90 }),
      M.rain({ kind: 'icicle', n: 12, interval: 0.15, mult: 0.7, target: 'mix', status: { type: 'slow', dur: 2, chance: 0.6, pow: 0.5 } }),
      M.flight({ alt: 40, spd: 140, shots: 2.2, passes: 2, kind: 'icebolt', status: { type: 'slow', dur: 2, chance: 1, pow: 0.5 } }),
      M.charge({ spd: 250, mult: 1.2, windup: 0.9, h: 60, phase: 2 }),
      M.rain({ kind: 'icicle', n: 16, interval: 0.1, mult: 0.6, target: 'arena', floor: 4, floorKind: 'ice', floorStatus: { type: 'slow', dur: 1.5, chance: 1, pow: 0.5 }, phase: 2 }),
    ],
    mago_supremo: [
      M.volley({ kind: 'darkbolt', el: 'trevas', n: 5, spread: 0.2, spd: 170, homing: 1.4, mult: 0.6, sfx: 'dark' }),
      M.teleport({}),
      M.rain({ kind: 'darkpillar', el: 'trevas', n: 6, interval: 0.3, mult: 0.9, target: 'player', sw: 26, sh: 200, pose: 'cast', startSfx: 'dark' }),
      M.beam({ heights: [20, 48], gap: 1.0, mult: 1.0, el: 'trevas', color: '#b35cff', sfx: 'dark', windup: 1.0 }),
      M.summon({ type: ['esqueleto', 'cavaleiro_trevas'], n: 3, max: 4, phase: 2 }),
      M.rain({ kind: 'lightning', el: 'raio', n: 10, interval: 0.18, mult: 0.8, target: 'mix', sh: 100, pose: 'cast', startSfx: 'lightning', phase: 3, status: { type: 'paralyze', dur: 0.8, chance: 0.3 } }),
      M.volley({ kind: 'blackfire', el: 'trevas', n: 8, spread: 0.3, spd: 160, mult: 0.55, phase: 3, sfx: 'dark' }),
    ],
    ciclope_ancestral: [
      M.slam({ box: [-10, -130, 120, 134], mult: 1.1, windup: 0.95, approach: true, reach: 80, waves: 2, waveH: 20 }),
      M.beam({ heights: [16], mult: 1.1, el: 'luz', color: '#ff3a3a', windup: 1.0, sfx: 'light' }),
      M.volley({ kind: 'boulder', n: 3, arc: true, r: 10, mult: 0.85, pose: 'heavy', interval: 0.5, sfx: 'swingHeavy' }),
      M.leap({ mult: 1.4, jump: 520, waveH: 22 }),
      M.beam({ heights: [16, 50, 16], gap: 0.8, mult: 1.0, el: 'luz', color: '#ff3a3a', windup: 1.0, sfx: 'light', phase: 2 }),
      M.rain({ kind: 'rock', n: 12, interval: 0.15, mult: 0.75, target: 'mix', phase: 2 }),
    ],
  };

  /** Golpes de fase 3 (desafio maior): cada chefe ganha um repertório final. */
  const PLUS = {
    gorlak: [
      M.rain({ kind: 'rock', n: 7, interval: 0.2, mult: 0.7, target: 'mix', pose: 'atk1', w: 0.8, phase: 2 }),
      M.charge({ spd: 300, mult: 1.2, windup: 0.6, w: 1, phase: 3 }),
      M.summon({ type: ['goblin', 'orc'], n: 2, max: 4, w: 0.6, phase: 3 }),
    ],
    aranha_rainha: [
      M.rain({ kind: 'icicle', n: 14, interval: 0.1, mult: 0.55, target: 'arena', floor: 4, floorKind: 'sand', floorStatus: { type: 'slow', dur: 1.5, chance: 1, pow: 0.5 }, status: { type: 'poison', dur: 4, chance: 0.6, pow: 6 }, pose: 'atk', phase: 3 }),
      M.charge({ spd: 360, mult: 1.1, windup: 0.5, dur: 1.4, pose: 'atk', runPose: 'run', phase: 3 }),
    ],
    rei_troll: [
      M.volley({ kind: 'boulder', n: 4, arc: true, r: 9, mult: 0.85, pose: 'heavy', interval: 0.4, sfx: 'swingHeavy', phase: 3 }),
      M.leap({ mult: 1.4, jump: 560, waveH: 24, phase: 3, w: 1.2 }),
    ],
    dragao_fogo: [
      M.breath({ kind: 'fireball', el: 'fogo', angle0: 0.05, angle1: 0.95, sweep: true, dur: 2.4, mult: 0.9, status: { type: 'burn', dur: 4, chance: 0.6, pow: 8 }, phase: 3 }),
      M.rain({ kind: 'meteor', n: 12, interval: 0.18, mult: 0.75, el: 'fogo', target: 'arena', floor: 4, floorKind: 'lavafloor', phase: 3 }),
    ],
    dragao_gelo: [
      M.beam({ heights: [18, 46], gap: 0.9, mult: 1.0, el: 'ar', color: '#9ff3ff', windup: 0.9, sfx: 'block', phase: 3 }),
      M.flight({ alt: 40, spd: 180, drop: 2.2, passes: 3, dropKind: 'icicle', phase: 3 }),
    ],
    mago_supremo: [
      M.teleport({ phase: 2, w: 1.2 }),
      M.beam({ heights: [16, 40, 64], gap: 0.7, mult: 0.9, el: 'trevas', color: '#b35cff', sfx: 'dark', windup: 0.9, phase: 3 }),
    ],
    ciclope_ancestral: [
      M.summon({ type: ['troll', 'ciclope'], n: 1, max: 2, phase: 3, w: 0.6 }),
      M.beam({ heights: [16, 34, 52, 34, 16], gap: 0.55, mult: 0.95, el: 'luz', color: '#ff3a3a', windup: 0.9, sfx: 'light', phase: 3 }),
    ],
  };
  // todos os chefes principais ganham uma terceira fase
  for (const id in PLUS) { const D = DL.BOSSES[id]; if (D && D.phases.length < 2) D.phases = D.phases.concat([0.25]); }
  /** Ajuste geral de dificuldade (desafiador, mas justo). */
  const DIFF = { hp: 1.3, dmg: 1.2, comboP: [0, 0.3, 0.45], exhaust: 1.6, stunCd: 4 };
  DL.BOSS_DIFF = DIFF;

  /** Golpes extras da Nova Jornada+. */
  function NGP_MOVES(id) {
    const flying = DL.BOSSES[id] && DL.BOSSES[id].flying;
    return [
      M.rain({ kind: 'lightning', el: 'raio', n: 7, interval: 0.2, mult: 0.7, target: 'mix', sh: 100, pose: 'cast', startSfx: 'lightning', w: 0.6, phase: 1 }),
      flying ? M.rain({ kind: 'meteor', n: 6, interval: 0.25, mult: 0.8, target: 'mix', w: 0.5, phase: 2 }) : M.leap({ mult: 1.3, jump: 480, w: 0.5, phase: 2 }),
    ];
  }
  DL.BossMoves = { M, MOVES };

  // ---- MALDRAK ------------------------------------------------------------------------------
  const MAL = {};
  // Fase 1
  MAL.p1 = [
    M.breath({ kind: 'blackfire', el: 'trevas', angle0: 0.2, angle1: 0.75, sweep: true, dur: 2.2, mult: 0.4, status: { type: 'burn', dur: 4, chance: 0.5, pow: 10 } }),
    M.slam({ box: [20, -150, 160, 154], mult: 1.2, windup: 0.75, pose: 'claw', approach: true, reach: 130 }),
    M.charge({ spd: 300, mult: 1.3, windup: 1.0, h: 80 }),
    M.volley({ kind: 'darkbolt', el: 'trevas', n: 6, spread: 0.22, spd: 190, homing: 1.2, mult: 0.55, pose: 'roar', sfx: 'dark' }),
  ];
  // Fase 2 (em voo): destrói a arena, invoca, área
  MAL.p2 = [
    M.rain({ name: 'meteoros', kind: 'meteor', el: 'fogo', n: 10, interval: 0.22, mult: 0.8, target: 'mix', floor: 6, floorKind: 'blackfire', pose: 'fly' }),
    {
      name: 'mergulho', w: 1.2,
      start(b, W, d) { d.st = 0; d.hit = new Set(); b.pose = 'fly'; A('roar', 0.6); },
      update(b, W, dt, t, d) {
        const p = W.player;
        if (d.st === 0) { b.x = U.lerp(b.x, p.cx - b.w / 2, Math.min(1, dt * 2)); b.tele = true; if (t > 1.2) { d.st = 1; b.tele = false; } return false; }
        if (d.st === 1) {
          b.y += 520 * dt;
          if (b.feet >= 14 * T) {
            b.y = 14 * T - b.h; d.st = 2; d.tl = t;
            FX.shake(9, 0.6); A('explosion'); FX.dust(b.cx, b.feet, 30);
            Sp.hitRect(W, { x: b.x, y: b.feet - 60, w: b.w, h: 60 }, { dmg: b.dmg * 1.4, knock: 420, src: b }, 'e', d.hit);
            for (const dir of [-1, 1]) Sp.wave(W, { x: b.cx + dir * b.w / 2, y: b.feet, dir, spd: 280, dmg: b.dmg * 0.8, owner: 'e', w: 18, h: 18, life: 1.8, color: '#a45cff', el: 'trevas' });
          }
          return false;
        }
        return t > d.tl + 1.0;
      },
    },
    M.summon({ type: ['cavaleiro_trevas', 'lobo', 'dragao_menor_trevas'], n: 3, max: 4, w: 0.7 }),
    M.flight({ alt: 30, spd: 170, drop: 3, passes: 2, dropKind: 'meteor', el: 'trevas', w: 1 }),
    {
      name: 'pouso', w: 0.6,
      start(b, W, d) { b.pose = 'idle'; d.st = 0; },
      update(b, W, dt, t, d) {
        if (d.st === 0) { b.y = U.lerp(b.y, 14 * T - b.h, Math.min(1, dt * 3)); if (Math.abs(b.feet - 14 * T) < 3) { d.st = 1; d.t0 = t; b.dmgTakenMult = 1.35; FX.text(b.cx, b.y, 'VULNERÁVEL!', '#ffd23f', true); FX.shake(5, 0.3); A('earth'); } return false; }
        b.pose = 'hurt';
        if (t > d.t0 + 3.5) { b.dmgTakenMult = 1; return true; }
        return false;
      },
    },
  ];
  // Fase 3: os seis elementos corrompidos
  MAL.p3 = [
    M.rain({ name: 'raio', kind: 'lightning', el: 'raio', n: 14, interval: 0.12, mult: 0.8, target: 'mix', sh: 120, pose: 'roar', startSfx: 'lightning', status: { type: 'paralyze', dur: 0.7, chance: 0.3 }, delay: 0.7 }),
    {
      name: 'fogo', w: 1,
      start(b, W, d) { b.faceP(W); b.pose = 'roar'; d.n = 0; A('roar'); },
      update(b, W, dt, t, d) {
        b.tele = t < 0.8;
        while (t >= 0.8 + d.n * 0.9 && d.n < 3) {
          Sp.wave(W, { x: b.cx + b.face * 60, y: 14 * T, dir: b.face, spd: 230, dmg: b.dmg * 0.9, owner: 'e', w: 22, h: 26, life: 3.5, color: '#ff3a1a', el: 'fogo', status: { type: 'burn', dur: 3, chance: 0.7, pow: 12 }, glow: true });
          A('fire'); d.n++;
        }
        return t > 3.6;
      },
    },
    {
      name: 'terra', w: 1,
      start(b, W, d) { b.pose = 'claw'; d.n = 0; A('quake'); FX.shake(6, 1.4); },
      update(b, W, dt, t, d) {
        const p = W.player;
        while (t >= 0.5 + d.n * 0.1 && d.n < 14) {
          const x = b.cx + b.face * (100 + d.n * 34);
          if (x > 20 && x < W.level.pxW - 20) Sp.strike(W, { owner: 'e', x, y: 14 * T, w: 22, h: 44, delay: 0.55, dmg: b.dmg * 0.8, kind: 'spike', el: 'terra', sfx: d.n % 3 ? null : 'earth', after: 0.5 });
          if (d.n % 3 === 0) Sp.strike(W, { owner: 'e', x: p.cx + U.rand(-40, 40), y: 14 * T, w: 20, h: 30, delay: 0.9, dmg: b.dmg * 0.6, kind: 'rock', boomR: 18, sfx: null });
          d.n++;
        }
        return t > 2.6;
      },
    },
    {
      name: 'ar', w: 0.9,
      start(b, W, d) { b.pose = 'roar'; A('wind'); d.done = false; },
      update(b, W, dt, t, d) {
        if (t > 0.6 && !d.done) {
          d.done = true;
          for (let i = 0; i < 2; i++) {
            const z = Sp.zone(W, { owner: 'e', x: b.cx + b.face * (60 + i * 90), y: 14 * T, w: 30, h: 70, vx: -U.sign(b.cx - W.player.cx) * -1 * 0 + (W.player.cx > b.cx ? 90 : -90), life: 4, tick: 0.25, dmg: b.dmg * 0.25, kind: 'tornado', el: 'ar' });
            void z;
          }
        }
        // vento empurra o jogador em direção ao dragão
        const p = W.player;
        if (t > 0.6 && !p.dead) { p.vx += U.sign(b.cx - p.cx) * 260 * dt; if (Math.random() < 0.5) FX.burst(p.cx - U.sign(b.cx - p.cx) * 120, p.cy + U.rand(-30, 30), { n: 1, color: '#bff4e8', spd: 200, angle: U.sign(b.cx - p.cx) > 0 ? 0 : Math.PI, spread: 0.1, life: 0.6, grav: 0, size: 1 }); }
        return t > 3.5;
      },
    },
    M.beam({ name: 'luz', heights: [18, 52, 18, 52], gap: 0.75, mult: 0.9, el: 'luz', color: '#ff2a2a', windup: 1.0, sfx: 'light', pose: 'breath' }),
    {
      name: 'trevas', w: 1,
      start(b, W, d) { b.pose = 'roar'; A('dark'); d.n = 0; },
      update(b, W, dt, t, d) {
        const p = W.player;
        while (t >= 0.4 + d.n * 0.45 && d.n < 5) {
          Sp.strike(W, { owner: 'e', x: p.cx, y: Sp.groundBelow(W, p.cx, p.y), w: 26, h: 120, delay: 0.75, dmg: b.dmg * 0.7, kind: 'darkpillar', el: 'trevas', status: { type: 'root', dur: 1.2, chance: 1 } });
          d.n++;
        }
        if (t > 1.0 && !d.sum) { d.sum = true; const e = W.spawnEnemy('lobo', b.cx - b.face * 40, 14 * T, b.lvl - 2); if (e) e.aggro = true; }
        return t > 3.2;
      },
    },
    M.breath({ kind: 'blackfire', el: 'trevas', angle0: 0.1, angle1: 0.9, sweep: true, dur: 2.0, mult: 0.45, windup: 0.6, status: { type: 'burn', dur: 4, chance: 0.6, pow: 14 } }),
    M.charge({ spd: 340, mult: 1.3, windup: 0.8, h: 80 }),
  ];
  /** Ataque final: Devoração dos Mundos — fique na luz dos cristais! */
  MAL.final = {
    name: 'final', noInterrupt: true,
    start(b, W, d) {
      b.invuln = true; b.pose = 'roar'; d.st = 0; A('roar', 1); FX.flash('#ff0000', 0.3);
      W.banner = { title: 'DEVORAÇÃO DOS MUNDOS', sub: 'Proteja-se na luz dos cristais!', t: 3.5, col: '#ff3a3a' };
      const lx = U.rand(W.level.pxW * 0.15, W.level.pxW * 0.85);
      d.safe = { x: lx, r: 34 };
    },
    update(b, W, dt, t, d) {
      const p = W.player;
      b.y = U.lerp(b.y, 14 * T - b.h - 30, Math.min(1, dt));
      b.pose = 'roar';
      FX.tint = { col: '#2a0008', a: Math.min(0.55, t * 0.12) };
      if (Math.random() < 0.6) FX.burst(U.rand(W.cam.x, W.cam.x + DL.VW), W.cam.y + DL.VH, { n: 1, colors: ['#ff2a1a', '#2a0a1a'], spd: 80, angle: -Math.PI / 2 + U.rand(-0.2, 0.2), spread: 0.1, life: 1.2, grav: -40, size: 2, glow: true });
      const m = b.mouth();
      FX.light(m.x, m.y, 40 + t * 30, '#ff2a1a', 0.8);
      FX.light(d.safe.x, 14 * T - 30, 70, '#fff6c2', 0.9);
      W.safeZone = d.safe;
      if (t > 4.6 && d.st === 0) {
        d.st = 1;
        FX.flash('#ffffff', 0.5); FX.shake(12, 1.0); A('explosion'); A('roar');
        const inSafe = Math.abs(p.cx - d.safe.x) < d.safe.r && p.feet > 14 * T - 60;
        if (!inSafe && !p.dead) {
          p.inv = 0; p.invuln = 0;
          C.hitPlayer(W, { dmg: p.st.maxHp * 0.85 / (1 - p.st.def / (p.st.def + 90)), unblockable: true, knock: 400, srcX: b.cx });
        } else FX.text(p.cx, p.y - 20, 'PROTEGIDO!', '#fff6c2', true);
        W.safeZone = null;
        FX.tint = null;
        b.invuln = false;
        b.dmgTakenMult = 2;
        FX.text(b.cx, b.y, 'EXAUSTO!', '#ffd23f', true);
      }
      if (d.st === 1) { b.pose = 'hurt'; b.y = U.lerp(b.y, 14 * T - b.h, Math.min(1, dt * 4)); }
      if (t > 10) { b.dmgTakenMult = 1; return true; }
      return false;
    },
  };

  // ---- Classe do chefe -------------------------------------------------------------------------
  class Boss extends DL.Body {
    constructor(W, id, x, y, lvl) {
      const D = DL.BOSSES[id];
      super(x - D.w / 2, y - D.h, D.w, D.h);
      this.id = id; this.D = D; this.lvl = lvl; this.isBoss = true;
      const ng = (DL.profile && DL.profile.ngp) || 0;
      this.maxHp = this.hp = Math.round(D.hp * DIFF.hp * (1 + 0.6 * ng) * (D.secret ? 1 + 0.08 * Math.max(0, lvl - 20) : 1));
      this.dmg = D.dmg * DIFF.dmg * (1 + 0.25 * ng);
      this.chain = 0; this.stunCd = 0; this.enraged = false;
      this.def = lvl * 1.1;
      this.weak = D.weak; this.resist = D.resist; this.name = D.name; this.title = D.title;
      this.phase = 1; this.cur = null; this.cd = 1.2; this.face = -1;
      this.pose = 'idle'; this.poseT = 0; this.animT = 0; this.flashT = 0; this.stunT = 0;
      this.intro = true; this.dead = false; this.deathT = 0; this.invuln = false; this.tele = false;
      this.walk = D.walk || (id === 'gorlak' ? 70 : id === 'aranha_rainha' ? 80 : 50);
      this.speedMul = 1; this.status = {}; this.dmgTakenMult = 1; this.lastMove = '';
      this.poise = 99; this.sprite = D.sprite; this.flyMode = false; this.finalCd = 0;
      this.hover = id === 'mago_supremo' || !!D.hover;
      this.moves = id === 'maldrak' ? MAL.p1 : D.moves ? D.moves(M) : MOVES[id];
      // Nova Jornada+: golpes extras para todos os chefes
      if (PLUS[id]) this.moves = this.moves.concat(PLUS[id]);
      if (ng && id !== 'maldrak') this.moves = this.moves.concat(NGP_MOVES(id));
      else if (ng && id === 'maldrak') { this.ngp = true; }
    }
    get look() { return S.DRAGON_LOOKS[this.sprite] || null; }
    hurtbox() {
      if (this.id === 'maldrak') return { x: this.x + 20, y: this.y, w: this.w - 40, h: this.h };
      return { x: this.x, y: this.y, w: this.w, h: this.h };
    }
    mouth() {
      const L = this.look;
      if (L) return { x: this.cx + this.face * 52 * L.k, y: this.feet - 58 * L.k };
      if (this.id === 'aranha_rainha') return { x: this.cx + this.face * 30, y: this.feet - 24 };
      const s = (S.MOB_LOOKS[this.sprite] || {}).scale || 2;
      return { x: this.cx + this.face * 14 * s, y: this.feet - 30 * s };
    }
    faceP(W) { this.face = U.sign(W.player.cx - this.cx) || this.face; }
    stun(t) {
      if (this.cur && this.cur.def.noInterrupt) return;
      // resistência: depois de um atordoamento, o chefe fica imune por alguns segundos
      if (this.stunCd > 0) { if (t > 0.3) FX.text(this.cx, this.y, 'RESISTIU', '#c8c8c8'); return; }
      this.stunT = Math.max(this.stunT, t * (this.phase >= 3 ? 0.6 : 0.8));
      this.stunCd = DIFF.stunCd + this.stunT;
      FX.text(this.cx, this.y, 'ATORDOADO', '#9ff3ff', true);
    }
    onHit() { }
    die(W) {
      if (this.dead) return;
      this.dead = true; this.deathT = 0; this.hp = 0; this.cur = null;
      A('roar', 1); FX.flash('#ffffff', 0.4); FX.shake(10, 1.5);
      if (this.D.deathFx) this.D.deathFx(this, W);
      else { FX.slowmo(1.2, 0.3); if (DL.Cinema) DL.Cinema.focus(W, this.cx, this.cy, 1.4, 1.6); }
      W.onBossKilled(this);
    }

    update(dt, W) {
      this.animT += dt; this.poseT += dt;
      if (this.flashT > 0) this.flashT -= dt;
      if (this.dead) {
        this.deathT += dt;
        if (Math.random() < dt * 10) {
          const x = this.x + Math.random() * this.w, y = this.y + Math.random() * this.h;
          FX.burst(x, y, { n: 12, colors: ['#ffd23f', '#ff6a1f', '#ffffff'], spd: 120, life: 0.5, size: 2, glow: true });
          A('explosion', 0.4);
        }
        if (!this.onGround && !this.flyMode) this.physics(W.level, dt);
        else this.y += 20 * dt;
        return this.deathT < 3.2;
      }
      const st = C.tickStatus(W, this, dt, false);
      if (this.dead) return true;
      if (this.intro) { this.pose = 'idle'; this.faceP(W); this.physicsStep(W, dt); return true; }
      // troca de fase
      const th = this.D.phases[this.phase - 1];
      if (th !== undefined && this.hp / this.maxHp < th) this.nextPhase(W);
      // ataque final de Maldrak
      if (this.id === 'maldrak' && this.phase === 3) {
        this.finalCd -= dt;
        if (this.hp / this.maxHp < 0.16 && this.finalCd <= 0 && (!this.cur || !this.cur.def.noInterrupt)) {
          this.finalCd = 28;
          this.startMove(MAL.final, W);
        }
      }
      if (this.stunT > 0 || st.stun) {
        this.stunT -= dt;
        this.vx = 0; this.tele = false; this.pose = 'hurt';
        if (this.stunT <= 0 && this.cur && !this.cur.def.noInterrupt) this.cur = null;
        this.physicsStep(W, dt);
        return true;
      }
      if (this.stunCd > 0) this.stunCd -= dt;
      // fúria final: abaixo de 15% o chefe acelera (uma vez)
      if (!this.enraged && this.hp < this.maxHp * 0.15 && this.id !== 'maldrak') {
        this.enraged = true; this.speedMul *= 0.9; this.dmg *= 1.08;
        FX.text(this.cx, this.y - 10, 'FÚRIA!', '#ff3a2a', true); A('roar', 1); FX.shake(5, 0.4);
      }
      if (this.enraged && Math.random() < dt * 12) FX.burst(this.x + Math.random() * this.w, this.y + Math.random() * this.h, { n: 1, colors: ['#ff3a2a', '#ff8a1a'], spd: 20, life: 0.6, grav: -60, size: 2, glow: true });
      if (!this.cur) {
        this.cd -= dt;
        this.tele = false;
        this.pose = this.flyMode ? 'fly' : 'idle';
        this.faceP(W);
        const dx = W.player.cx - this.cx;
        if (!this.isFlyingBoss() && Math.abs(dx) > 150 && !this.hover) { this.vx = U.sign(dx) * this.walk * 0.8; this.pose = 'run'; }
        else this.vx = U.approach(this.vx, 0, 400 * dt);
        if (this.cd <= 0 && !W.player.dead) this.pickMove(W);
      } else {
        this.cur.t += dt;
        const done = this.cur.def.update(this, W, dt, this.cur.t, this.cur.d);
        if (done) {
          this.lastMove = this.cur.def.name;
          this.cur = null;
          this.tele = false;
          this.cd = (this.id === 'maldrak' ? 0.65 : 0.7) * (this.phase >= 2 ? 0.75 : 1) * this.speedMul;
          // encadeamento: nas fases avançadas o chefe emenda golpes...
          const pc = DIFF.comboP[Math.min(2, this.phase - 1)] + (this.enraged ? 0.1 : 0);
          if (this.chain < 2 && Math.random() < pc) { this.chain++; this.cd = 0.3; if (this.chain === 1) FX.text(this.cx, this.y - 6, 'COMBO!', '#ff8a6a'); }
          // ...mas depois fica exausto por um instante: a janela para contra-atacar
          else if (this.chain > 0) { this.chain = 0; this.cd = DIFF.exhaust; this.exhaustT = DIFF.exhaust; FX.text(this.cx, this.y - 6, 'EXAUSTO', '#ffd23f'); }
        }
      }
      this.physicsStep(W, dt);
      // fumaça escura e aura
      if (this.id === 'maldrak' && Math.random() < dt * 25) FX.burst(this.x + Math.random() * this.w, this.y + Math.random() * this.h * 0.8, { n: 1, colors: ['#1a0a14', '#2a1020', '#3a1a2a'], spd: 15, life: 1.6, grav: -25, size: 4 });
      if (this.id === 'maldrak' && this.phase === 3 && Math.random() < dt * 10) FX.burst(this.x + Math.random() * this.w, this.feet, { n: 1, colors: ['#ff2a1a', '#ff8a1a'], spd: 20, life: 1, grav: -60, size: 2, glow: true });
      return true;
    }
    isFlyingBoss() { return this.flyMode || (this.id === 'maldrak' && this.phase === 2); }
    physicsStep(W, dt) {
      if (this.isFlyingBoss() || this.hover) {
        if (this.id === 'maldrak' && this.phase === 2 && !this.cur) this.y = U.lerp(this.y, 30 + Math.sin(this.animT * 2) * 10, Math.min(1, dt * 2));
        if (this.hover && !this.flyMode) this.y = U.lerp(this.y, 14 * T - this.h - 18 + Math.sin(this.animT * 2) * 6, Math.min(1, dt * 3));
        this.x += this.vx * dt;
        this.x = U.clamp(this.x, 18, W.level.pxW - 18 - this.w);
        this.hitWall = (this.x <= 18 ? -1 : this.x >= W.level.pxW - 18 - this.w ? 1 : 0);
        this.onGround = false;
      } else {
        this.grav = 1;
        this.physics(W.level, dt);
      }
    }
    startMove(def, W) {
      this.cur = { def, t: 0, d: {} };
      this.poseT = 0;
      if (def.start) def.start(this, W, this.cur.d);
    }
    pickMove(W) {
      const opts = this.moves.filter((m) => (!m.phase || m.phase <= this.phase) && (!m.maxPhase || this.phase <= m.maxPhase) && (m.name !== this.lastMove || this.moves.length < 3));
      const def = U.weighted(opts.map((m) => [m, m.w || 1]));
      this.startMove(def, W);
    }
    nextPhase(W) {
      this.phase++;
      this.cur = null;
      this.cd = 2;
      this.speedMul = this.phase === 2 ? 0.85 : 0.72;
      A('roar', 1);
      FX.shake(8, 1);
      FX.flash('#ff2020', 0.25);
      const txt = this.id === 'maldrak' ? DL.STORY.maldrakPhase[this.phase - 2] : this.D.phaseText ? this.D.phaseText[this.phase - 2] : DL.STORY.bossPhase[this.id];
      if (this.D.onPhase) this.D.onPhase(this, W, this.phase, M);
      if (DL.Cinema) DL.Cinema.focus(W, this.cx, this.cy, 1.3, 1.2);
      W.banner = { title: 'FASE ' + this.phase, sub: txt || '', t: 3, col: '#ff6a4a' };
      this.stunT = 0;
      this.invulnT = 1.2;
      this.chain = 0;
      // pausa justa: uma poção de vida cai na arena a cada nova fase
      if (W.drop) W.drop(U.clamp(W.player.cx + U.rand(-60, 60), 40, W.level.pxW - 40), W.player.cy - 40, { kind: 'potion', ptype: 'vida' });
      if (this.id === 'maldrak') {
        if (this.phase === 2) { this.moves = MAL.p2; this.flyMode = false; }
        if (this.phase === 3) { this.moves = MAL.p3; this.sprite = 'maldrak3'; this.dmg *= 1.15; FX.tint = null; }
      } else this.dmg *= 1.12;
    }

    draw(g, cam, time) {
      const set = S.mob(this.sprite);
      const pick = (name) => {
        const alt = { atk: ['atk1', 'claw', 'breath'], heavy: ['heavy', 'claw', 'atk1'], cast: ['cast', 'roar', 'atk1'], roar: ['roar', 'cast', 'atk1'], breath: ['breath', 'atk1'], claw: ['claw', 'heavy', 'atk1'], fly: ['fly', 'run'], run: ['run', 'fly'], hurt: ['hurt'], idle: ['idle'], dead: ['dead', 'hurt'] }[name] || [name];
        for (const n of alt) if (set.poses[n]) return set.poses[n];
        return set.poses.idle;
      };
      const pname = this.dead ? 'dead' : this.pose;
      const frames = pick(pname);
      let fi;
      if (pname === 'dead') fi = Math.min(frames.length - 1, Math.floor(this.deathT * 2));
      else if (pname === 'heavy' || pname === 'claw') fi = Math.min(frames.length - 1, Math.floor(this.poseT * (this.tele ? 3 : 10)));
      else fi = Math.floor(this.animT * (pname === 'fly' ? 8 : pname === 'run' ? 10 : 5)) % frames.length;
      let fr = frames[fi % frames.length];
      const x = this.cx - cam.x, y = this.feet - cam.y;
      // sombra no chão
      const gy = 14 * T - cam.y;
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(x, gy, this.w * 0.45, 4, 0, 0, Math.PI * 2); g.fill();
      if (this.id === 'maldrak') P.glow(g, x, y - this.h * 0.5, this.w * 0.9, this.phase === 3 ? '#ff1a1a' : '#5a0a3a', 0.35);
      if (this.id === 'mago_supremo') P.glow(g, x, y - this.h * 0.5, 60, '#8a3cff', 0.35);
      if (this.flashT > 0) fr = P.flash(fr, '#ffffff');
      else if (this.tele && Math.floor(time * 12) % 2) fr = P.flash(fr, '#ff4040');
      else if (this.stunT > 0) fr = P.flash(fr, '#9ff3ff');
      const alpha = this.dead ? Math.max(0, 1 - Math.max(0, this.deathT - 2) / 1.2) : 1;
      P.draw(g, fr, x, y, set.ax, set.ay, this.face < 0, alpha);
      // olhos brilhantes
      if ((this.id === 'maldrak' || this.id === 'dragao_fogo' || this.id === 'dragao_gelo') && !this.dead) {
        const L = this.look;
        const ex = x + this.face * 41 * L.k, ey = this.feet - cam.y - 61 * L.k;
        P.glow(g, ex, ey, this.phase === 3 ? 34 : 16, L.eye, this.phase === 3 ? 0.9 : 0.6);
      }
      if (this.dmgTakenMult > 1 && !this.dead) P.glow(g, x, y - this.h / 2, this.w * 0.6, '#ffd23f', 0.15 + 0.1 * Math.sin(time * 10));
      if (!this.dead) FX.light(this.cx, this.cy, this.w, this.id === 'maldrak' ? '#ff2a1a' : '#ffffff', 0.15);
    }
  }
  DL.Boss = Boss;
})();
