/* =========================================================================
 * Jogo: projéteis, efeitos de área, aliados e TODAS as magias:
 * - 6 magias elementais, 10 combinações + fusão genérica
 * - 6 poderes especiais e 6 ultimates dos heróis
 * Efeitos são objetos {update(dt,W)->vivo, draw(g,cam,t)}.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, C = DL.Combat, T = DL.TILE;
  const Sp = (DL.Spells = {});
  const A = (n, v) => DL.Audio.sfx(n, v);

  // ---- Projétil -----------------------------------------------------------------------
  const PCOL = {
    bolt: ['#7fd8ff', '#ffffff'], orb: ['#9a6aff', '#e0d0ff'], arcane: ['#b06aff', '#ffffff'], fireball: ['#ff6a1f', '#ffd23f'],
    energy: ['#ffe94a', '#ffffff'], web: ['#e8e8f0', '#ffffff'], venom: ['#7ad04a', '#d0ff8a'], darkbolt: ['#8a3cff', '#ff6aff'],
    icebolt: ['#9fdcff', '#ffffff'], blackfire: ['#3a0a3a', '#ff2a4a'], spark: ['#ffb04a', '#ffe14a'], holy: ['#fff6c2', '#ffd86b'],
    fusion: ['#ff6aff', '#7fd8ff'], petfire: ['#ff8a2a', '#ffe14a'],
  };
  class Proj {
    constructor(o) {
      Object.assign(this, { vx: 0, vy: 0, r: 3, life: 2, pierce: 0, grav: 0, ghost: false, owner: 'p', kind: 'bolt', el: null, dmg: 5, t: 0, knock: 120, status: null, homing: 0, explode: 0, explodeDmg: 0, spin: 0 }, o);
      this.hit = new Set();
      this.dead = false;
      if (!this.by && DL.Game && DL.Game.world) this.by = DL.Game.world.player; // quem disparou (co-op)
    }
    update(W, dt) {
      this.t += dt;
      this.life -= dt;
      if (this.life <= 0) { this.end(W); return false; }
      if (this.homing) {
        const tg = this.owner === 'p' ? W.nearestTarget(this.x, this.y, 220) : W.player;
        if (tg) {
          const a = Math.atan2(tg.cy - this.y, tg.cx - this.x);
          const cur = Math.atan2(this.vy, this.vx), sp = Math.hypot(this.vx, this.vy);
          let d = a - cur;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          const na = cur + U.clamp(d, -this.homing * dt, this.homing * dt);
          this.vx = Math.cos(na) * sp;
          this.vy = Math.sin(na) * sp;
        }
      }
      this.vy += this.grav * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      // rastro
      const col = PCOL[this.kind];
      if (col && Math.random() < 0.7) FX.burst(this.x, this.y, { n: 1, colors: col, spd: 15, life: 0.3, grav: this.kind === 'fireball' || this.kind === 'blackfire' ? -40 : 0, size: this.r > 5 ? 2 : 1, glow: true });
      if (col) FX.light(this.x, this.y, this.r * 5 + 10, col[0], 0.4);
      if (!this.ghost && W.level.solid(Math.floor(this.x / T), Math.floor(this.y / T))) { this.end(W); return false; }
      if (this.y > W.level.pxH + 40 || this.x < -50 || this.x > W.level.pxW + 50) return false;
      if (this.owner === 'p') {
        for (const tg of W.targets()) {
          if (this.hit.has(tg)) continue;
          if (!C.circleRect(this.x, this.y, this.r, tg.hurtbox())) continue;
          this.hit.add(tg);
          C.hitEnemy(W, tg, { dmg: this.dmg, el: this.el, knock: this.knock, dir: U.sign(this.vx), status: this.status, src: 'proj', hx: this.x, hy: this.y, by: this.by });
          if (this.onHit) this.onHit(W, tg);
          if (this.pierce-- <= 0) { this.end(W); return false; }
        }
      } else {
        for (const pl of W.allPlayers()) {
          if (pl.dead || !C.circleRect(this.x, this.y, this.r, pl.rect())) continue;
          if (DL.Divine && DL.Divine.reflects(pl) && (pl.reflectT > 0 || U.sign(this.vx) === -pl.face)) {
            // Égide: devolve o projétil
            this.owner = 'p'; this.by = pl; this.vx = -this.vx * 1.2; this.vy = -this.vy; this.dmg = Math.max(this.dmg, pl.st.str) * 1.5; this.hit.clear(); this.life = 1.5;
            FX.ring(this.x, this.y, '#e8d79a', 12, 0.25, 2); A('parry', 0.6);
            return true;
          }
          C.hitPlayer(W, { target: pl, dmg: this.dmg, el: this.el, knock: this.knock, srcX: this.x - this.vx * 0.05, status: this.status, src: this.src, unblockable: this.unblockable });
          this.end(W);
          return false;
        }
      }
      return !this.dead;
    }
    end(W) {
      if (this.dead) return;
      this.dead = true;
      const col = PCOL[this.kind] || ['#ffffff', '#ffffff'];
      if (this.explode > 0) Sp.boom(W, this.x, this.y, this.explode, this.explodeDmg, this.el, this.owner, { status: this.status, colors: col });
      else FX.burst(this.x, this.y, { n: 5, colors: col, spd: 60, life: 0.25, size: 1.5, glow: true });
      if (this.onEnd) this.onEnd(W);
    }
    draw(g, cam, time) {
      const x = this.x - cam.x, y = this.y - cam.y;
      const a = Math.atan2(this.vy, this.vx);
      const k = this.kind;
      if (this.drawFn) return this.drawFn(g, x, y, a, time, this);
      if (k === 'arrow' || k === 'bigarrow' || k === 'firearrow') {
        const L = k === 'bigarrow' ? 14 : 9;
        const dx = Math.cos(a), dy = Math.sin(a);
        if (k !== 'arrow') P.glow(g, x, y, 10, k === 'firearrow' ? '#ff6a1f' : '#ffffff', 0.5);
        P.line(g, x - dx * L, y - dy * L, x, y, '#c8a070', 1, 'butt');
        P.rect(g, x - dx * L - 1, y - dy * L - 1, 2, 2, '#e8e8f0');
        P.rect(g, x - 1, y - 1, 2, 2, k === 'firearrow' ? '#ffd23f' : '#dfe6ef');
        return;
      }
      if (k === 'boulder' || k === 'rock') {
        g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(this.t * 6);
        P.circ(g, 0, 0, this.r, k === 'rock' ? '#6a3a2a' : '#7a7068');
        P.rect(g, -this.r * 0.5, -this.r * 0.5, this.r * 0.6, this.r * 0.6, '#9a9088');
        g.restore();
        if (k === 'rock') P.glow(g, x, y, this.r * 2.5, '#ff6a1a', 0.4);
        return;
      }
      if (k === 'holywave') {
        const dir = U.sign(this.vx);
        P.glow(g, x, y, 26, '#fff6c2', 0.5);
        g.strokeStyle = '#fff6c2'; g.lineWidth = 4;
        g.beginPath(); g.arc(x - dir * 10, y, 18, dir > 0 ? -1.2 : Math.PI - 1.2, dir > 0 ? 1.2 : Math.PI + 1.2); g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
        return;
      }
      if (k === 'icicle') {
        P.poly(g, [[x, y + 7], [x - 3, y - 6], [x + 3, y - 6]], '#bff4ff');
        P.line(g, x, y - 5, x, y + 4, '#ffffff', 1);
        return;
      }
      const col = PCOL[k] || ['#ffffff', '#ffffff'];
      P.glow(g, x, y, this.r * 3.2, col[0], 0.55);
      if (k === 'web') {
        P.circ(g, x, y, this.r, U.rgba('#e8e8f0', 0.7));
        P.line(g, x - this.r, y, x + this.r, y, '#ffffff', 1);
        P.line(g, x, y - this.r, x, y + this.r, '#ffffff', 1);
        return;
      }
      P.circ(g, x, y, this.r, col[0]);
      P.circ(g, x - this.r * 0.25, y - this.r * 0.25, Math.max(1, this.r * 0.5), col[1]);
      if (k === 'energy' || k === 'arcane' || k === 'fusion') {
        for (let i = 0; i < 3; i++) {
          const aa = time * 8 + i * 2.1;
          P.line(g, x, y, x + Math.cos(aa) * this.r * 1.6, y + Math.sin(aa) * this.r * 1.6, col[1], 1);
        }
      }
    }
  }
  Sp.Proj = Proj;
  Sp.proj = (W, o) => { if ((o.owner || 'p') === 'p') Sp.aimAssist(W, o); const p = new Proj(o); W.projs.push(p); return p; };
  /** Mira assistida (Configurações → Mira assistida): inclina projéteis horizontais
   *  do herói em direção ao alvo mais próximo à frente, dentro de um cone. */
  Sp.aimAssist = function (W, o) {
    const k = DL.settings.aim || 0;
    if (k <= 0 || !o.vx || o.homing || o.grav) return;
    const dir = Math.sign(o.vx), spd = Math.hypot(o.vx, o.vy || 0);
    let best = null, bd = 1e9;
    for (const t of W.targets()) {
      const dx = (t.cx - o.x) * dir, dy = t.cy - o.y;
      if (dx < 10 || dx > 260 || Math.abs(dy) > dx * (0.25 + 0.55 * k) + 8) continue;
      const d = dx + Math.abs(dy) * 2;
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) return;
    const ang = Math.atan2(best.cy - o.y, Math.abs(best.cx - o.x));
    const cur = Math.atan2(o.vy || 0, Math.abs(o.vx));
    const a = cur + (ang - cur) * Math.min(1, k * 1.2);
    o.vx = dir * Math.cos(a) * spd; o.vy = Math.sin(a) * spd;
  };

  /** Explosão circular com dano em área. */
  Sp.boom = function (W, x, y, r, dmg, el, owner, o = {}) {
    const colors = o.colors || (el ? [DL.ELEM[el].color, DL.ELEM[el].color2, '#ffffff'] : ['#ffe94a', '#ffffff']);
    FX.burst(x, y, { n: Math.min(40, 10 + r / 2), colors, spd: r * 4, life: 0.45, size: 2.5, grav: 40, glow: true });
    FX.ring(x, y, colors[0], r, 0.3, 3);
    FX.shake(Math.min(7, 1 + r / 14), 0.25);
    FX.light(x, y, r * 2.5, colors[0], 0.8);
    A(o.sfx || 'explosion', Math.min(1, 0.4 + r / 80));
    if (owner === 'p') {
      for (const tg of W.targets()) {
        const hb = tg.hurtbox();
        if (C.circleRect(x, y, r, hb)) C.hitEnemy(W, tg, { dmg, el, knock: 220, dir: U.sign(tg.cx - x), status: o.status, src: 'spell', silent: true });
      }
    } else if (owner === 'e' && dmg > 0) {
      for (const pl of W.allPlayers()) if (C.circleRect(x, y, r, pl.rect())) C.hitPlayer(W, { target: pl, dmg, el, knock: 260, srcX: x, status: o.status, unblockable: o.unblockable });
    }
  };

  /** Aplica dano a tudo que tocar um retângulo. hitSet evita acertos repetidos. */
  Sp.hitRect = function (W, R, info, owner, hitSet) {
    let n = 0;
    if (owner === 'p') {
      for (const tg of W.targets()) {
        if (hitSet && hitSet.has(tg)) continue;
        if (!U.overlap(R, tg.hurtbox())) continue;
        if (hitSet) hitSet.add(tg);
        C.hitEnemy(W, tg, Object.assign({ dir: U.sign(tg.cx - (R.x + R.w / 2)) }, info));
        n++;
      }
    } else {
      for (const pl of W.allPlayers()) {
        if (pl.dead || (hitSet && hitSet.has(pl)) || !U.overlap(R, pl.rect())) continue;
        if (hitSet) hitSet.add(pl);
        C.hitPlayer(W, Object.assign({ srcX: R.x + R.w / 2, target: pl }, info));
        n++;
      }
    }
    return n;
  };

  // ---- Efeitos de área ------------------------------------------------------------------
  /** Zona contínua (chamas no chão, tornados, areia, sopro). */
  Sp.zone = function (W, o) {
    const z = Object.assign({ life: 2, tick: 0.3, acc: 0, vx: 0, owner: 'p', kind: 'flames', knock: 40, t: 0 }, o);
    z.max = z.life;
    z.update = function (dt, W) {
      z.t += dt;
      z.life -= dt;
      if (z.follow) { const f = z.follow(); z.x = f.x; z.y = f.y; }
      z.x += z.vx * dt;
      z.acc += dt;
      if (z.acc >= z.tick) {
        z.acc -= z.tick;
        const R = { x: z.x - z.w / 2, y: z.y - z.h, w: z.w, h: z.h };
        Sp.hitRect(W, R, { dmg: z.dmg, el: z.el, knock: z.knock, status: z.status, src: 'spell', silent: true, noUlt: z.owner !== 'p' }, z.owner);
        if (z.pull && z.owner === 'p') for (const e of W.enemies) if (!e.dead && U.overlap(R, e.hurtbox()) && e.poise < 4) { e.vx += (z.x - e.cx) * 2; e.vy = Math.min(e.vy, -60); }
        if (z.heal) for (const pl of W.allPlayers()) pl.heal(z.heal);
      }
      const col = z.kind === 'blackfire' ? '#ff2a4a' : z.kind === 'sand' ? '#e0c080' : z.kind === 'ice' ? '#bff4ff' : z.kind === 'tornado' ? '#bff4e8' : '#ff8a2a';
      FX.light(z.x, z.y - z.h / 2, Math.max(z.w, z.h), col, 0.45);
      return z.life > 0;
    };
    z.draw = function (g, cam, time) {
      const x = z.x - cam.x, y = z.y - cam.y;
      const fade = Math.min(1, z.life * 3, z.t * 6);
      g.globalAlpha = fade;
      if (z.kind === 'flames' || z.kind === 'blackfire' || z.kind === 'lavafloor') {
        const c1 = z.kind === 'blackfire' ? '#2a0a2a' : '#ff5a12', c2 = z.kind === 'blackfire' ? '#ff2a4a' : '#ffd23f';
        if (z.kind === 'lavafloor') { P.rect(g, x - z.w / 2, y - 3, z.w, 3, '#ff5a12'); }
        for (let i = 0; i < z.w; i += 5) {
          const hh = (z.kind === 'lavafloor' ? 6 : z.h * 0.5) + Math.sin(time * 14 + i) * 3;
          P.poly(g, [[x - z.w / 2 + i, y], [x - z.w / 2 + i + 2.5, y - hh], [x - z.w / 2 + i + 5, y]], c1);
          P.poly(g, [[x - z.w / 2 + i + 1, y], [x - z.w / 2 + i + 2.5, y - hh * 0.55], [x - z.w / 2 + i + 4, y]], c2);
        }
      } else if (z.kind === 'tornado' || z.kind === 'firetornado' || z.kind === 'sand') {
        const cols = z.kind === 'firetornado' ? ['#ff5a12', '#ffd23f'] : z.kind === 'sand' ? ['#c8a060', '#f0d8a0'] : ['#bff4e8', '#ffffff'];
        const n = Math.floor(z.h / 6);
        for (let i = 0; i < n; i++) {
          const t2 = i / n;
          const rw = z.kind === 'sand' ? z.w / 2 : (z.w / 2) * (0.35 + t2 * 0.65);
          const ox = Math.sin(time * 10 + i * 0.7) * 3;
          g.strokeStyle = U.rgba(cols[i % 2], 0.75);
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(x + ox, y - i * 6, rw, 2.5, 0, time * 6 + i, time * 6 + i + 4.5);
          g.stroke();
        }
        if (Math.random() < 0.5) FX.burst(z.x + U.rand(-z.w / 2, z.w / 2), z.y - U.rand(0, z.h), { n: 1, colors: cols, spd: 30, life: 0.4, grav: -40, size: 1.5, glow: z.kind === 'firetornado' });
      } else if (z.kind === 'breath') {
        P.glow(g, x, y - z.h / 2, z.w * 0.6, '#ff6a1f', 0.45);
        for (let i = 0; i < 4; i++) FX.burst(z.x - z.dir * z.w / 2 + U.rand(-3, 3), z.y - z.h / 2, { n: 1, colors: ['#ff5a12', '#ffd23f', '#ffffff'], spd: 200, spdMin: 120, angle: z.dir > 0 ? U.rand(-0.25, 0.25) : Math.PI + U.rand(-0.25, 0.25), spread: 0.1, life: 0.35, grav: -60, size: 2.5, glow: true });
      } else if (z.kind === 'aura') {
        P.glow(g, x, y - z.h / 2, z.w / 2, '#fff6c2', 0.4);
      } else if (z.kind === 'ice') {
        P.rect(g, x - z.w / 2, y - 3, z.w, 3, '#bff4ff');
        for (let i = 0; i < z.w; i += 8) P.poly(g, [[x - z.w / 2 + i, y], [x - z.w / 2 + i + 3, y - 8], [x - z.w / 2 + i + 6, y]], '#e8faff');
      } else if (z.kind === 'warn') {
        g.fillStyle = U.rgba('#ff2020', 0.15 + 0.15 * Math.sin(time * 20));
        g.fillRect(x - z.w / 2, y - z.h, z.w, z.h);
      }
      g.globalAlpha = 1;
    };
    W.effects.push(z);
    return z;
  };

  /**
   * Golpe com aviso: aguarda "delay" (mostrando o aviso) e acerta uma vez.
   * kinds: lightning, pillar, darkpillar, meteor, spike, sword, arrow, icicle, rock, slam
   */
  Sp.strike = function (W, o) {
    const s = Object.assign({ delay: 0.5, t: 0, w: 20, h: 60, owner: 'p', kind: 'lightning', knock: 150, done: false, after: 0.3 }, o);
    s.update = function (dt, W) {
      s.t += dt;
      if (!s.done && s.t >= s.delay) {
        s.done = true;
        const R = { x: s.x - s.w / 2, y: s.y - s.h, w: s.w, h: s.h };
        Sp.hitRect(W, R, { dmg: s.dmg, el: s.el, knock: s.knock, status: s.status, src: 'spell', silent: true, unblockable: s.unblockable, noUlt: s.owner !== 'p' }, s.owner);
        const col = s.el ? DL.ELEM[s.el].color : '#ffffff';
        if (s.kind === 'meteor' || s.kind === 'rock') Sp.boom(W, s.x, s.y - 6, s.boomR || 26, s.boomDmg || 0, s.el, s.owner === 'p' && s.boomDmg ? 'p' : 'none', { sfx: 'explosion' });
        else FX.burst(s.x, s.y - 4, { n: 10, colors: [col, '#ffffff'], spd: 90, life: 0.35, size: 2, glow: true, angle: -Math.PI / 2, spread: 2 });
        if (s.sfx !== null) A(s.sfx || { lightning: 'lightning', spike: 'earth', sword: 'swing', arrow: 'arrow', pillar: 'light', darkpillar: 'dark', icicle: 'block', slam: 'earth' }[s.kind] || 'hit', 0.6);
        if (s.kind === 'lightning' || s.kind === 'pillar') FX.flash(col, 0.04);
        if (s.shake) FX.shake(s.shake, 0.2);
        if (s.onHit) s.onHit(W);
      }
      if (s.done) FX.light(s.x, s.y - s.h / 2, s.h, s.el ? DL.ELEM[s.el].color : '#ffffff', 0.5);
      return s.t < s.delay + s.after;
    };
    s.draw = function (g, cam, time) {
      const x = s.x - cam.x, y = s.y - cam.y;
      const pre = s.t < s.delay;
      const k = pre ? s.t / s.delay : 1 - (s.t - s.delay) / s.after;
      if (pre) {
        if (s.owner !== 'p' || s.showWarn) {
          g.fillStyle = U.rgba(s.owner === 'p' ? '#ffffff' : '#ff2020', 0.12 + 0.18 * k);
          g.fillRect(Math.round(x - s.w / 2), Math.round(y - s.h), s.w, s.h);
          P.rect(g, x - s.w / 2, y - 2, s.w, 2, U.rgba(s.owner === 'p' ? '#ffffff' : '#ff3030', 0.8));
        }
        if (s.kind === 'meteor' || s.kind === 'rock') {
          const my = y - 260 * (1 - k), mx = x + 80 * (1 - k) * (s.dir || 1);
          P.glow(g, mx, my, 16, s.kind === 'rock' ? '#ff6a1a' : s.el === 'trevas' ? '#a45cff' : '#ff6a1f', 0.7);
          P.circ(g, mx, my, s.kind === 'rock' ? 5 : 6, s.kind === 'rock' ? '#5a3a2a' : '#ffd23f');
        } else if (s.kind === 'sword' || s.kind === 'arrow' || s.kind === 'icicle') {
          const sy = y - s.h - 180 * (1 - k);
          if (s.kind === 'sword') { P.glow(g, x, sy, 10, '#fff6c2', 0.5); P.line(g, x, sy - 14, x, sy, '#f0f4ff', 2.5); P.line(g, x - 4, sy - 12, x + 4, sy - 12, '#ffd86b', 1.5); }
          else if (s.kind === 'arrow') { P.line(g, x - 3, sy - 10, x, sy, '#c8a070', 1); P.rect(g, x - 1, sy - 1, 2, 2, '#dfe6ef'); }
          else { P.poly(g, [[x, sy + 6], [x - 3, sy - 8], [x + 3, sy - 8]], '#bff4ff'); }
        }
        return;
      }
      g.globalAlpha = Math.max(0, k);
      const col = s.el ? DL.ELEM[s.el].color : '#ffffff';
      if (s.kind === 'lightning') {
        g.strokeStyle = '#ffffff'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x, y - s.h - 120);
        let yy = y - s.h - 120, xx = x;
        while (yy < y) { yy += 14; xx = x + U.rand(-6, 6); g.lineTo(xx, Math.min(y, yy)); }
        g.stroke(); g.strokeStyle = col; g.lineWidth = 1; g.stroke();
        P.glow(g, x, y, 30, col, 0.6);
      } else if (s.kind === 'pillar' || s.kind === 'darkpillar') {
        const c = s.kind === 'pillar' ? '#fff6c2' : '#8a3cff';
        g.fillStyle = U.rgba(c, 0.5); g.fillRect(x - s.w / 2, y - 300, s.w, 300);
        g.fillStyle = U.rgba('#ffffff', 0.6); g.fillRect(x - s.w / 6, y - 300, s.w / 3, 300);
      } else if (s.kind === 'spike' || s.kind === 'slam') {
        const hh = s.h * Math.min(1, k * 2);
        const c = s.el === 'trevas' ? '#3a2448' : s.el === 'gelo' ? '#bff4ff' : '#8a6a4a';
        P.poly(g, [[x - s.w / 2, y], [x, y - hh], [x + s.w / 2, y]], c);
        P.poly(g, [[x - s.w / 6, y], [x, y - hh], [x + s.w / 4, y]], U.shade(c, 0.3));
      } else if (s.kind === 'sword') {
        P.line(g, x, y - 16, x, y, '#f0f4ff', 2.5); P.line(g, x - 4, y - 14, x + 4, y - 14, '#ffd86b', 1.5); P.glow(g, x, y, 14, '#fff6c2', 0.6);
      } else if (s.kind === 'icicle') {
        P.poly(g, [[x, y], [x - 3, y - 14], [x + 3, y - 14]], '#bff4ff');
      }
      g.globalAlpha = 1;
    };
    W.effects.push(s);
    return s;
  };

  /** Feixe horizontal (raio sagrado, plasma, laser). */
  Sp.beam = function (W, o) {
    const b = Object.assign({ life: 0.4, tick: 99, acc: 0, owner: 'p', t: 0, thick: 10, color: '#fff6c2', knock: 160 }, o);
    b.max = b.life;
    b.hits = new Set();
    b.update = function (dt, W) {
      b.t += dt; b.life -= dt;
      if (b.follow) { const f = b.follow(); b.x = f.x; b.y = f.y; b.dir = f.dir; }
      b.acc += dt;
      const R = { x: b.dir > 0 ? b.x : b.x - b.len, y: b.y - b.thick / 2, w: b.len, h: b.thick };
      if (b.t <= dt * 1.01 || b.acc >= b.tick) {
        if (b.acc >= b.tick) { b.acc = 0; b.hits.clear(); }
        Sp.hitRect(W, R, { dmg: b.dmg, el: b.el, knock: b.knock, status: b.status, src: 'spell', silent: b.tick < 1, unblockable: b.unblockable, noUlt: b.owner !== 'p' }, b.owner, b.hits);
      }
      FX.light(b.x + (b.dir * b.len) / 2, b.y, b.len * 0.6, b.color, 0.5);
      return b.life > 0;
    };
    b.draw = function (g, cam, time) {
      const x = b.x - cam.x, y = b.y - cam.y;
      const k = Math.min(1, b.life / b.max * 3);
      const th = b.thick * k * (0.85 + 0.15 * Math.sin(time * 40));
      const x0 = b.dir > 0 ? x : x - b.len;
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = U.rgba(b.color, 0.45); g.fillRect(x0, y - th, b.len, th * 2);
      g.fillStyle = U.rgba(b.color, 0.8); g.fillRect(x0, y - th / 2, b.len, th);
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(x0, y - th / 5, b.len, th / 2.5);
      g.globalCompositeOperation = 'source-over';
    };
    W.effects.push(b);
    return b;
  };

  /** Onda que percorre o chão (tremor, onda de choque). */
  Sp.wave = function (W, o) {
    const v = Object.assign({ life: 1.2, owner: 'p', w: 16, h: 18, t: 0, knock: 200, color: '#c08a4a' }, o);
    v.hits = new Set();
    v.update = function (dt, W) {
      v.t += dt; v.life -= dt;
      v.x += v.spd * v.dir * dt;
      if (W.level.solid(Math.floor(v.x / T), Math.floor((v.y - 4) / T))) return false;
      Sp.hitRect(W, { x: v.x - v.w / 2, y: v.y - v.h, w: v.w, h: v.h }, { dmg: v.dmg, el: v.el, knock: v.knock, status: v.status, src: 'spell', unblockable: v.unblockable, noUlt: v.owner !== 'p' }, v.owner, v.hits);
      if (Math.random() < 0.8) FX.burst(v.x, v.y - 2, { n: 2, colors: [v.color, '#ffffff'], spd: 70, angle: -Math.PI / 2, spread: 1, life: 0.35, size: 2, grav: 300, glow: !!v.glow });
      return v.life > 0;
    };
    v.draw = function (g, cam) {
      const x = v.x - cam.x, y = v.y - cam.y;
      P.poly(g, [[x - v.w / 2, y], [x - v.w / 4, y - v.h * 0.7], [x + v.w / 4, y - v.h], [x + v.w / 2, y]], v.color);
      P.glow(g, x, y - v.h / 2, v.h, v.color, 0.35);
    };
    W.effects.push(v);
    return v;
  };

  /** Efeito visual simples temporário (raio entre dois pontos, corrente...). */
  Sp.visual = function (W, life, drawFn) {
    const e = { life, max: life, t: 0 };
    e.update = (dt) => { e.t += dt; e.life -= dt; return e.life > 0; };
    e.draw = (g, cam, time) => drawFn(g, cam, time, e.life / e.max);
    W.effects.push(e);
    return e;
  };
  function jagged(g, x0, y0, x1, y1, col, w) {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(x0, y0);
    const n = Math.max(3, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 10));
    for (let i = 1; i < n; i++) g.lineTo(U.lerp(x0, x1, i / n) + U.rand(-5, 5), U.lerp(y0, y1, i / n) + U.rand(-5, 5));
    g.lineTo(x1, y1); g.stroke();
  }
  Sp.jagged = jagged;
  function groundBelow(W, x, y) {
    const tx = Math.floor(x / T);
    for (let ty = Math.max(0, Math.floor(y / T)); ty < W.level.h; ty++) if (W.level.solid(tx, ty) || W.level.plat(tx, ty)) return ty * T;
    return W.level.pxH;
  }
  Sp.groundBelow = groundBelow;

  // ---- Aliados ----------------------------------------------------------------------------
  class Pet {
    constructor(W, owner) {
      this.owner = owner;
      this.x = owner.cx - 20; this.y = owner.y - 10; this.cd = 1; this.t = 0; this.face = 1; this.breathT = 0; this.kind = 'pet';
    }
    update(dt, W) {
      const o = this.owner;
      this.t += dt;
      const tx = o.cx - o.face * 18, ty = o.y - 12 + Math.sin(this.t * 3) * 4;
      this.x += (tx - this.x) * Math.min(1, dt * 5);
      this.y += (ty - this.y) * Math.min(1, dt * 5);
      this.cd -= dt;
      if (this.breathT > 0) { this.breathT -= dt; this.face = o.face; return true; }
      const tg = W.nearestTarget(this.x, this.y, 170);
      this.face = tg ? U.sign(tg.cx - this.x) : o.face;
      if (tg && this.cd <= 0) {
        this.cd = o.st.petMult > 1 ? 1.0 : 1.6;
        const a = Math.atan2(tg.cy - this.y, tg.cx - this.x);
        Sp.proj(W, { x: this.x + this.face * 8, y: this.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 3, kind: 'petfire', el: 'fogo', dmg: o.st.mag * 0.6 * o.st.petMult, life: 1.2, status: { type: 'burn', dur: 2, chance: 0.3, pow: o.st.mag * 0.12 } });
        A('fire', 0.3);
      }
      FX.light(this.x, this.y, 30, '#ff8a2a', 0.3);
      return !o.dead;
    }
    draw(g, cam, time) {
      const set = DL.Sprites.mob('pet');
      const pose = this.breathT > 0 ? 'breath' : 'fly';
      const fr = set.poses[pose][Math.floor(time * 10) % set.poses[pose].length];
      P.draw(g, fr, this.x - cam.x, this.y - cam.y + set.h / 2, set.ax, set.ay, this.face < 0);
    }
  }
  Sp.Pet = Pet;

  class ShadowWolf extends DL.Body {
    constructor(W, x, y, owner) {
      super(x, y - 14, 24, 14);
      this.owner = owner; this.life = 8; this.cd = 0; this.t = 0; this.kind = 'wolf';
    }
    update(dt, W) {
      this.life -= dt; this.t += dt; this.cd -= dt;
      const tg = W.nearestTarget(this.cx, this.cy, 260);
      if (tg) {
        const d = tg.cx - this.cx;
        this.face = U.sign(d);
        this.vx = Math.abs(d) > 14 ? this.face * 150 : 0;
        if (Math.abs(d) < 30 && Math.abs(tg.cy - this.cy) < 40 && this.cd <= 0) {
          this.cd = 0.55;
          C.hitEnemy(W, tg, { dmg: this.owner.st.mag * 0.65, el: 'trevas', knock: 60, dir: this.face, src: 'spell', noUlt: true, silent: true });
          A('growl', 0.3);
        }
        if (this.onGround && this.hitWall) this.vy = -280;
      } else {
        const d = this.owner.cx - this.cx;
        this.face = U.sign(d);
        this.vx = Math.abs(d) > 40 ? this.face * 130 : 0;
      }
      this.physics(W.level, dt);
      if (this.y > W.level.pxH) this.life = 0;
      if (Math.random() < 0.3) FX.burst(this.cx, this.cy, { n: 1, colors: ['#8a3cff', '#2a0a3a'], spd: 10, life: 0.5, grav: -30, size: 2 });
      return this.life > 0;
    }
    draw(g, cam, time) {
      const set = DL.Sprites.mob('lobo');
      const fr = DL.Sprites.mobFrame('lobo', Math.abs(this.vx) > 1 ? 'run' : 'idle', time, 10);
      const k = Math.min(1, this.life);
      P.draw(g, P.flash(fr, '#5a2a8a'), this.cx - cam.x, this.feet - cam.y, set.ax, set.ay, this.face < 0, 0.75 * k);
    }
  }
  Sp.ShadowWolf = ShadowWolf;

  // ---- Magias elementais -------------------------------------------------------------------
  const hand = (p) => ({ x: p.cx + p.face * 10, y: p.feet - 20 });
  function frontTargets(W, p, range, n) {
    return W.targets()
      .filter((t) => U.sign(t.cx - p.cx) === p.face || Math.abs(t.cx - p.cx) < 20)
      .filter((t) => Math.abs(t.cx - p.cx) < range && Math.abs(t.cy - p.cy) < 90)
      .sort((a, b) => Math.abs(a.cx - p.cx) - Math.abs(b.cx - p.cx))
      .slice(0, n);
  }

  Sp.element = function (W, p, el) {
    const st = p.st, m = st.mag * st.elem[el];
    const h = hand(p);
    switch (el) {
      case 'raio': {
        A('lightning');
        const chain = [];
        let cur = frontTargets(W, p, 200, 1)[0];
        const maxN = 4 + (DL.profile.crystals.raio ? 1 : 0);
        while (cur && chain.length < maxN) {
          chain.push(cur);
          const last = cur;
          cur = W.targets().filter((t) => !chain.includes(t) && U.dist(t.cx, t.cy, last.cx, last.cy) < 120).sort((a, b) => U.dist(a.cx, a.cy, last.cx, last.cy) - U.dist(b.cx, b.cy, last.cx, last.cy))[0];
        }
        if (!chain.length) {
          Sp.strike(W, { x: p.cx + p.face * 70, y: groundBelow(W, p.cx + p.face * 70, p.y), w: 22, h: 80, delay: 0.05, dmg: m * 1.5, el, kind: 'lightning', status: { type: 'paralyze', dur: 1.2, chance: 0.4 } });
          return;
        }
        const pts = [[h.x, h.y]].concat(chain.map((t) => [t.cx, t.cy]));
        Sp.visual(W, 0.25, (g, cam) => { for (let i = 1; i < pts.length; i++) { jagged(g, pts[i - 1][0] - cam.x, pts[i - 1][1] - cam.y, pts[i][0] - cam.x, pts[i][1] - cam.y, '#ffffff', 2); jagged(g, pts[i - 1][0] - cam.x, pts[i - 1][1] - cam.y, pts[i][0] - cam.x, pts[i][1] - cam.y, '#ffe94a', 1); } });
        chain.forEach((t) => C.hitEnemy(W, t, { dmg: m * 1.35, el, knock: 40, dir: p.face, status: { type: 'paralyze', dur: 1.2, chance: 0.35 }, src: 'spell', silent: true }));
        FX.flash('#ffe94a', 0.05);
        return;
      }
      case 'fogo':
        A('fire');
        Sp.proj(W, {
          x: h.x, y: h.y, vx: p.face * 270, vy: -10, r: 5, kind: 'fireball', el, dmg: m * 1.6, explode: 30, explodeDmg: m * 1.0, life: 1.5,
          status: { type: 'burn', dur: 3, chance: 0.7, pow: m * 0.18 },
        }).onEnd = function (W2) {
          const gy = groundBelow(W2, this.x, this.y - 4);
          if (gy - this.y < 60) Sp.zone(W2, { x: this.x, y: gy, w: 40, h: 14, life: 2.5, tick: 0.4, dmg: m * 0.25, el, kind: 'flames', status: { type: 'burn', dur: 2, chance: 0.5, pow: m * 0.15 } });
        };
        return;
      case 'terra': {
        A('earth');
        FX.shake(3, 0.3);
        for (let i = 0; i < 6; i++) {
          const x = p.cx + p.face * (26 + i * 20);
          Sp.strike(W, { x, y: groundBelow(W, x, p.y), w: 16, h: 28 + i * 2, delay: 0.06 + i * 0.07, dmg: m * 1.3, el, kind: 'spike', knock: 140, after: 0.45, sfx: i % 2 ? null : 'earth' });
        }
        p.stoneT = 3.5;
        FX.text(p.cx, p.y - 10, 'Escudo de Pedra', '#c08a4a');
        return;
      }
      case 'ar':
        A('wind');
        Sp.zone(W, { x: p.cx + p.face * 20, y: p.feet, w: 26, h: 48, vx: p.face * 130, life: 2.2, tick: 0.2, dmg: m * 0.38, el, kind: 'tornado', knock: 30, pull: true });
        return;
      case 'luz':
        A('light');
        Sp.beam(W, { x: h.x, y: h.y, dir: p.face, len: 260, thick: 9, life: 0.4, dmg: m * 2.2, el, color: '#fff6c2' });
        p.heal(st.maxHp * 0.08);
        return;
      case 'trevas': {
        A('dark');
        const ts = frontTargets(W, p, 180, 4);
        ts.forEach((t) => {
          C.hitEnemy(W, t, { dmg: m * 1.0, el, knock: 0, status: { type: 'root', dur: 2.5 }, src: 'spell', silent: true });
          Sp.visual(W, 0.5, (g, cam, time, k) => {
            g.globalAlpha = k;
            P.line(g, h.x - cam.x, h.y - cam.y, t.cx - cam.x, t.cy - cam.y, '#a45cff', 2);
            for (let i = 0; i < 6; i++) P.circ(g, U.lerp(h.x, t.cx, i / 6) - cam.x, U.lerp(h.y, t.cy, i / 6) - cam.y, 1.5, '#2a0a3a');
            g.globalAlpha = 1;
          });
        });
        W.allies.push(new ShadowWolf(W, p.cx + p.face * 16, p.feet, p));
        FX.burst(p.cx + p.face * 16, p.feet - 8, { n: 16, colors: ['#8a3cff', '#2a0a3a'], spd: 60, life: 0.6, grav: -20, size: 2, glow: true });
        return;
      }
    }
  };

  // ---- Combinações -------------------------------------------------------------------------------
  Sp.combo = function (W, p, a, b) {
    const cb = DL.comboFor(a, b);
    const st = p.st;
    const m = st.mag * ((st.elem[a] + st.elem[b]) / 2) * st.comboMult;
    const h = hand(p), f = p.face;
    FX.text(p.cx, p.y - 18, cb.name.toUpperCase(), '#ffd86b', true);
    FX.ring(p.cx, p.cy, DL.ELEM[a].color, 40, 0.4, 3);
    FX.ring(p.cx, p.cy, DL.ELEM[b].color, 30, 0.4, 3);
    switch (cb.id) {
      case 'tornado_fogo':
        A('wind'); A('fire');
        Sp.zone(W, { x: p.cx + f * 26, y: p.feet, w: 46, h: 90, vx: f * 85, life: 4, tick: 0.2, dmg: m * 0.6, el: 'fogo', kind: 'firetornado', pull: true, status: { type: 'burn', dur: 3, chance: 0.5, pow: m * 0.2 } });
        break;
      case 'tempestade': {
        A('lightning');
        let n = 0;
        const ev = { t: 0, life: 3 };
        ev.update = (dt, W2) => {
          ev.t += dt;
          if (ev.t > n * 0.18) {
            n++;
            const ts = W2.targets().filter((t) => Math.abs(t.cx - p.cx) < 280);
            const t = ts.length ? U.choice(ts) : null;
            const x = t ? t.cx : p.cx + U.rand(-200, 200);
            Sp.strike(W2, { x, y: groundBelow(W2, x, (t ? t.y : p.y) - 10), w: 22, h: 100, delay: 0.08, dmg: m * 1.5, el: 'raio', kind: 'lightning', status: { type: 'paralyze', dur: 1, chance: 0.3 }, sfx: n % 2 ? 'lightning' : null });
          }
          return ev.t < ev.life;
        };
        ev.draw = () => {};
        W.effects.push(ev);
        FX.flash('#9ff3ff', 0.1);
        break;
      }
      case 'vulcao': {
        A('quake'); FX.shake(6, 0.8);
        const vx = p.cx + f * 70, gy = groundBelow(W, vx, p.y);
        Sp.zone(W, { x: vx, y: gy, w: 70, h: 20, life: 3.2, tick: 0.3, dmg: m * 0.45, el: 'fogo', kind: 'flames', status: { type: 'burn', dur: 3, chance: 0.6, pow: m * 0.2 } });
        for (let i = 0; i < 12; i++) {
          setTimeoutW(W, i * 0.18, () => Sp.proj(W, { x: vx + U.rand(-10, 10), y: gy - 10, vx: U.rand(-160, 160), vy: U.rand(-420, -260), grav: 700, r: 5, kind: 'rock', el: 'fogo', dmg: m * 0.9, explode: 28, explodeDmg: m * 1.3, life: 3, ghost: false }));
        }
        break;
      }
      case 'eclipse': {
        A('dark');
        const cx = p.cx, cy = p.cy;
        Sp.visual(W, 0.8, (g, cam, time, k) => { P.glow(g, cx - cam.x, cy - cam.y, 120 * (1 - k) + 10, '#ffffff', 0.6); P.circ(g, cx - cam.x, cy - cam.y, 30 * (1 - k), '#120618'); });
        setTimeoutW(W, 0.8, () => { FX.flash('#ffffff', 0.35); A('light'); Sp.boom(W, cx, cy, 160, m * 6, 'luz', 'p', { colors: ['#fff6c2', '#a45cff', '#ffffff'] }); FX.shake(9, 0.6); });
        break;
      }
      case 'plasma':
        A('lightning'); A('fire');
        Sp.beam(W, { x: h.x, y: h.y, dir: f, len: 330, thick: 14, life: 0.7, tick: 0.1, dmg: m * 0.75, el: 'fogo', color: '#ff8aff', status: { type: 'paralyze', dur: 0.8, chance: 0.15 } });
        break;
      case 'tempestade_areia':
        A('wind');
        Sp.zone(W, { x: p.cx + f * 90, y: p.feet, w: 170, h: 70, life: 3.5, tick: 0.25, dmg: m * 0.38, el: 'terra', kind: 'sand', status: { type: 'slow', dur: 2, chance: 1, pow: 0.4 } });
        break;
      case 'terremoto_eletrico':
        A('quake'); FX.shake(7, 0.6);
        for (const d of [-1, 1]) Sp.wave(W, { x: p.cx, y: p.feet, dir: d, spd: 280, dmg: m * 2.1, el: 'raio', w: 20, h: 26, life: 1.4, color: '#ffe94a', glow: true, status: { type: 'paralyze', dur: 1.5, chance: 0.6 } });
        break;
      case 'julgamento': {
        const ts = W.targets().filter((t) => Math.abs(t.cx - p.cx) < 260);
        for (let i = 0; i < 8; i++) {
          const t = ts[i % Math.max(1, ts.length)];
          const x = t ? t.cx + U.rand(-10, 10) : p.cx + f * (40 + i * 25);
          Sp.strike(W, { x, y: groundBelow(W, x, (t ? t.y : p.y) - 10), w: 18, h: 120, delay: 0.1 + i * 0.1, dmg: m * 1.9, el: 'luz', kind: 'pillar', sfx: i % 3 ? null : 'light' });
        }
        break;
      }
      case 'aurora':
        A('heal'); p.heal(st.maxHp * 0.3);
        for (const t of W.targets()) if (U.dist(t.cx, t.cy, p.cx, p.cy) < 130) { C.hitEnemy(W, t, { dmg: m * 1.5, el: 'ar', knock: 380, dir: U.sign(t.cx - p.cx), src: 'spell' }); }
        Sp.visual(W, 0.6, (g, cam, time, k) => { g.globalAlpha = k; g.strokeStyle = '#bff4e8'; g.lineWidth = 3; g.beginPath(); g.arc(p.cx - cam.x, p.cy - cam.y, 130 * (1 - k) + 10, 0, 7); g.stroke(); g.globalAlpha = 1; });
        break;
      case 'chama_negra':
        A('dark'); A('fire');
        for (const s of [-0.18, 0, 0.18]) Sp.proj(W, { x: h.x, y: h.y, vx: Math.cos(s) * f * 250, vy: Math.sin(s) * 250, r: 5, kind: 'blackfire', el: 'trevas', dmg: m * 1.4, explode: 26, explodeDmg: m, life: 1.6, status: { type: 'burn', dur: 6, chance: 1, pow: m * 0.3 } });
        break;
      default: // fusão genérica
        A('magic');
        Sp.proj(W, { x: h.x, y: h.y, vx: f * 220, vy: 0, r: 8, kind: 'fusion', el: a, dmg: m * 2, explode: 60, explodeDmg: m * 3, life: 1.6 });
    }
  };

  /** Atraso simples ligado ao mundo (pausa junto com o jogo). */
  function setTimeoutW(W, delay, fn) {
    const e = { t: 0 };
    e.update = (dt) => { e.t += dt; if (e.t >= delay) { fn(); return false; } return true; };
    e.draw = () => {};
    W.effects.push(e);
  }
  Sp.after = setTimeoutW;

  // ---- Especiais dos heróis --------------------------------------------------------------------
  Sp.special = function (W, p, id) {
    const st = p.st, sm = st.specialMult, f = p.face, h = hand(p);
    switch (id) {
      case 'espada_sagrada':
        A('light'); A('swingHeavy');
        Sp.proj(W, { x: p.cx + f * 14, y: p.feet - 16, vx: f * 320, r: 14, kind: 'holywave', el: 'luz', dmg: st.str * 2.4 * sm, pierce: 99, ghost: true, life: 0.85, knock: 220 });
        break;
      case 'flechas_explosivas':
        A('arrow');
        for (const s of [-0.12, 0, 0.12]) Sp.proj(W, { x: h.x, y: h.y, vx: Math.cos(s) * f * 420, vy: Math.sin(s) * 420, r: 3, kind: 'firearrow', el: 'fogo', dmg: st.str * 1.1 * sm, explode: 26, explodeDmg: st.str * 1.5 * sm, life: 1.2 });
        break;
      case 'bola_energia':
        A('magic');
        Sp.proj(W, { x: h.x, y: h.y, vx: f * 190, r: 10, kind: 'energy', el: null, dmg: st.mag * 2.2 * sm, explode: 62, explodeDmg: st.mag * 2.9 * sm, life: 1.8, knock: 260 });
        break;
      case 'corte_relampago': {
        A('lightning');
        p.dashT = 0.24; p.dashV = f * 560; p.inv = Math.max(p.inv, 0.32);
        const hits = new Set();
        const startX = p.cx;
        const z = { t: 0 };
        z.update = (dt, W2) => {
          z.t += dt;
          Sp.hitRect(W2, { x: p.x - 10, y: p.y - 4, w: p.w + 20, h: p.h + 4 }, { dmg: st.str * 2.6 * sm, el: 'raio', knock: 120, src: 'melee', status: { type: 'paralyze', dur: 1, chance: 0.4 } }, 'p', hits);
          FX.burst(p.cx, p.cy, { n: 2, colors: ['#ffe94a', '#9ff3ff'], spd: 30, life: 0.3, grav: 0, size: 2, glow: true });
          return z.t < 0.26;
        };
        z.draw = () => {};
        W.effects.push(z);
        Sp.visual(W, 0.35, (g, cam, time, k) => { g.globalAlpha = k; jagged(g, startX - cam.x, p.cy - cam.y, p.cx - cam.x, p.cy - cam.y, '#ffe94a', 2); g.globalAlpha = 1; });
        break;
      }
      case 'sopro_draconico': {
        A('fire');
        const pet = W.allies.find((a) => a.kind === 'pet');
        const src = pet || p;
        if (pet) pet.breathT = 1.4;
        Sp.zone(W, {
          x: 0, y: 0, w: 76, h: 26, life: 1.4, tick: 0.12, dmg: st.mag * 0.5 * st.petMult * sm, el: 'fogo', kind: 'breath', dir: p.face,
          status: { type: 'burn', dur: 3, chance: 0.4, pow: st.mag * 0.15 },
          follow: () => ({ x: (pet ? src.x : src.cx) + p.face * 42, y: (pet ? src.y : src.y + 16) + 13 }),
        }).dir = p.face;
        break;
      }
      case 'escudo_divino':
        A('shield');
        p.shieldHP = st.maxHp * 0.4;
        p.shieldT = 8;
        p.regenT = 8;
        FX.ring(p.cx, p.cy, '#fff6c2', 36, 0.5, 3);
        break;
    }
  };

  // ---- Ultimates --------------------------------------------------------------------------------
  Sp.ultimate = function (W, p, id) {
    const st = p.st, um = st.ultMult, f = p.face;
    const cam = W.cam;
    A('ult');
    FX.flash('#ffffff', 0.2);
    FX.shake(4, 0.4);
    W.ultBanner = { name: DL.HEROES[p.id].ultimate.name, t: 1.6 };
    const onScreen = () => W.targets().filter((t) => t.cx > cam.x - 20 && t.cx < cam.x + DL.VW + 20);
    switch (id) {
      case 'tempestade_espadas':
        for (let i = 0; i < 34; i++) {
          const ts = onScreen();
          const t = ts.length && Math.random() < 0.6 ? U.choice(ts) : null;
          const x = t ? t.cx + U.rand(-12, 12) : cam.x + U.rand(20, DL.VW - 20);
          Sp.strike(W, { x, y: groundBelow(W, x, t ? t.y : cam.y + 40), w: 16, h: 40, delay: 0.25 + i * 0.07, dmg: st.str * 2.1 * um, el: 'luz', kind: 'sword', sfx: i % 3 ? null : 'swing', after: 0.4 });
        }
        break;
      case 'chuva_flechas':
        for (let i = 0; i < 60; i++) {
          const x = p.cx + f * 120 + U.rand(-140, 140);
          Sp.strike(W, { x, y: groundBelow(W, x, p.y - 30), w: 10, h: 40, delay: 0.15 + i * 0.05, dmg: st.str * 0.95 * um, kind: 'arrow', sfx: i % 4 ? null : 'arrow', after: 0.15 });
        }
        break;
      case 'cataclismo':
        for (let i = 0; i < 14; i++) {
          const ts = onScreen();
          const t = ts.length && Math.random() < 0.7 ? U.choice(ts) : null;
          const x = t ? t.cx : cam.x + U.rand(30, DL.VW - 30);
          Sp.strike(W, { x, y: groundBelow(W, x, t ? t.y : cam.y + 40), w: 30, h: 40, delay: 0.4 + i * 0.16, dmg: st.mag * 2.2 * um, el: 'fogo', kind: 'meteor', boomR: 44, boomDmg: st.mag * 2.4 * um, sfx: null, dir: U.choice([-1, 1]), after: 0.1 });
        }
        break;
      case 'danca_laminas':
        p.danceT = 2.6; p.danceCd = 0; p.invuln = 2.8;
        break;
      case 'furia_ancestral': {
        const d = { t: 0, life: 2.4, x: cam.x - 120, hits: new Set(), acc: 0 };
        A('roar');
        d.update = (dt, W2) => {
          d.t += dt;
          d.x = cam.x - 120 + (DL.VW + 240) * (d.t / d.life);
          d.acc += dt;
          if (d.acc > 0.12) {
            d.acc = 0;
            Sp.hitRect(W2, { x: d.x - 40, y: cam.y, w: 80, h: DL.VH }, { dmg: st.mag * 1.3 * um, el: 'fogo', knock: 80, src: 'spell', silent: true, status: { type: 'burn', dur: 3, chance: 0.6, pow: st.mag * 0.25 } }, 'p');
          }
          for (let i = 0; i < 4; i++) FX.burst(d.x, cam.y + 80, { n: 1, colors: ['#ff5a12', '#ffd23f', '#ffffff'], spd: 260, spdMin: 160, angle: Math.PI / 2 + U.rand(-0.5, 0.5), spread: 0.2, life: 0.6, grav: 0, size: 3, glow: true });
          FX.light(d.x, cam.y + 140, 160, '#ff6a1f', 0.8);
          return d.t < d.life;
        };
        d.draw = (g, cam2, time) => {
          const set = DL.Sprites.mob('dragao_fogo');
          const fr = set.poses.fly[Math.floor(time * 8) % 4];
          g.globalAlpha = 0.75;
          P.draw(g, P.flash(fr, '#ffb04a'), d.x - cam2.x, cam.y - cam2.y + 100, set.ax, set.ay, false, 0.7);
          g.globalAlpha = 1;
        };
        W.effects.push(d);
        break;
      }
      case 'julgamento_celestial': {
        const ts = onScreen();
        for (let r = 0; r < 3; r++) for (const t of ts) {
          Sp.strike(W, { x: t.cx, y: t.feet, w: 26, h: 200, delay: 0.3 + r * 0.45, dmg: st.mag * 3 * um, el: 'luz', kind: 'pillar', sfx: null, after: 0.4 });
        }
        if (!ts.length) for (let i = 0; i < 5; i++) Sp.strike(W, { x: p.cx + (i - 2) * 60, y: p.feet, w: 26, h: 200, delay: 0.3 + i * 0.1, dmg: st.mag * 3 * um, el: 'luz', kind: 'pillar', after: 0.4 });
        p.heal(st.maxHp * 0.5);
        A('light');
        break;
      }
    }
  };
})();
