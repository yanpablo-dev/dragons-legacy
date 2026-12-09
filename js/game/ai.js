/* =========================================================================
 * Jogo: inteligência dos inimigos (camada sobre game/enemy.js).
 * - Percepção honesta: só notam o herói com linha de visão (ou barulho de
 *   combate próximo / ao serem atingidos); perdem o herói de vista e vão
 *   até a última posição conhecida antes de desistir.
 * - Trabalho em equipe: no máximo 2 atacantes corpo a corpo por vez (os
 *   demais cercam pelo outro lado), guerreiros protegem magos, arqueiros
 *   mantêm distância, inimigos feridos fogem.
 * - Habilidades: trolls agarram e derrubam obstáculos; ciclopes fazem
 *   investidas devastadoras; aranhas gigantes armam teias; serpentes
 *   emboscam; magos desviam de projéteis com teleporte; inimigos ágeis
 *   pulam projéteis; guerreiros erguem a guarda (golpes fortes quebram).
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, C = DL.Combat, Sp = DL.Spells, T = DL.TILE, S = DL.Sprites;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const AI = (DL.AI = {});

  // ---- novo inimigo: arqueiro esqueleto ----
  S.MOB_LOOKS.arqueiro = Object.assign({}, S.MOB_LOOKS.esqueleto, { weapon: 'bow', wcol: '#8a6a4a', helm: 'hood', helmCol: '#3a2a3a' });
  DL.ENEMIES.arqueiro = {
    name: 'Arqueiro Esqueleto', tier: 2, sprite: 'arqueiro', ai: 'ranged', hp: 42, dmg: 11, spd: 46, w: 12, h: 26, xp: 20, gold: [3, 9], poise: 1, undead: true,
    weak: { luz: 1.5, terra: 1.2 }, resist: { trevas: 0.5 }, atk: { range: 220, windup: 0.7, dur: 0.3, recover: 1.1, proj: { kind: 'arrow', spd: 270 } }, sfx: 'swing',
  };
  for (const k of ['esqueleto', 'cavaleiro_trevas', 'mago_mal']) if (DL.ENEMIES[k]) DL.ENEMIES[k].undead = true;
  for (const R of DL.REGIONS) if ([2, 5, 6, 7, 8].includes(R.id)) R.pool.push(['arqueiro', R.id >= 6 ? 3 : 2]);

  const BRUTE_GRAB = new Set(['troll', 'troll_gigante']);
  const AGILE = new Set(['goblin', 'lobo', 'lobo_gelo', 'orc']);
  const GUARD = new Set(['esqueleto', 'cavaleiro_trevas', 'orc']);
  const AMBUSH = new Set(['serpente', 'cobra']);

  /** Linha de visão entre o olho do inimigo e o herói (amostragem de tiles). */
  AI.los = function (W, e, p) {
    const L = W.level;
    const x0 = e.cx, y0 = e.y + Math.min(8, e.h * 0.3), x1 = p.cx, y1 = p.y + 6;
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 8);
    for (let i = 1; i < n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (L.solid(Math.floor(x / T), Math.floor(y / T))) return false;
    }
    return true;
  };
  /** Percepção: visão à frente (alcance maior), visão periférica curta atrás, ou barulho. */
  AI.perceive = function (e, W, p, adx, ady) {
    if (e.hidden) return false;
    const front = U.sign(p.cx - e.cx) === e.face;
    const range = front ? 170 : 70;
    const night = DL.Env && W.env && W.env.outdoor ? DL.Env.night(W) : 0;
    const r2 = range * (1 - night * 0.25) * (W.env && W.env.weather === 'neblina' ? 0.75 : 1);
    if (adx < r2 && ady < 90 && AI.los(W, e, p)) return true;
    // barulho: herói lutando ou conjurando perto
    const noisy = p.state === 'attack' || p.state === 'heavy' || p.state === 'cast';
    if (noisy && adx < 110 && ady < 70) return true;
    return false;
  };
  /** X para onde o inimigo persegue: herói se visível, senão a última posição conhecida. */
  AI.targetX = function (e, W, p) {
    if (!e.aggro) return p.cx;
    e.losT = (e.losT || 0) - 1 / 60;
    if (e.losT <= 0) { e.losT = 0.2; e.sees = AI.los(W, e, p); if (e.sees) { e.memX = p.cx; e.lostT = 0; } }
    if (e.sees || e.memX === undefined) return p.cx;
    return e.memX;
  };
  /** Perde o herói depois de alguns segundos sem vê-lo (ou se ele estiver muito longe). */
  AI.keepAggro = function (e, W, p, dt) {
    if (!e.aggro) return;
    if (!e.sees) {
      e.lostT = (e.lostT || 0) + dt;
      if (e.memX !== undefined && Math.abs(e.memX - e.cx) < 12 && e.lostT > 1.5) { e.face *= -1; e.memX = undefined; }
      if (e.lostT > 5 || Math.abs(p.cx - e.cx) > 400) { e.aggro = false; e.lostT = 0; FX.text(e.cx, e.y - 8, '?', '#c8c8c8'); }
    }
  };

  // ---- fichas de ataque (no máximo 2 atacando ao mesmo tempo) ----
  AI.token = function (e, W) {
    if (e.D.ai !== 'melee' && e.D.ai !== 'crawler' && e.D.ai !== 'brute') return true;
    W.atkTokens = W.atkTokens || [];
    W.atkTokens = W.atkTokens.filter((x) => !x.dead && x.state !== 'patrol' && x.tokenT > 0);
    if (W.atkTokens.includes(e)) return true;
    if (W.atkTokens.length >= 2) return false;
    e.tokenT = 3;
    W.atkTokens.push(e);
    return true;
  };

  /** Antes da IA base: habilidades e comportamentos especiais. Retorna true se assumiu o controle neste quadro. */
  AI.pre = function (e, W, dt) {
    const p = W.player, L = W.level;
    if (e.tokenT > 0) e.tokenT -= dt;
    if (e.guardT > 0) e.guardT -= dt;
    if (e.markT > 0) e.markT -= dt;
    if (e.spCd > 0) e.spCd -= dt;
    const dx = p.cx - e.cx, adx = Math.abs(dx);
    AI.keepAggro(e, W, p, dt);
    // emboscada (serpentes)
    if (e.hidden) {
      e.vx = 0;
      if (!p.dead && adx < 64 && Math.abs(p.cy - e.cy) < 30) {
        e.hidden = false; e.aggro = true; e.face = U.sign(dx) || 1;
        FX.burst(e.cx, e.feet, { n: 18, colors: ['#8a7a5a', '#5a4a3a'], spd: 100, life: 0.5, grav: 300, size: 2 });
        A('hiss', 0.8);
        e.state = 'attack'; e.t = 0; e.hits.clear(); e.shooting = false;
        e.vx = e.face * 260; e.vy = -120;
        FX.text(e.cx, e.y - 10, 'EMBOSCADA!', '#ff6a4a', true);
      }
      e.physics(L, dt);
      return true;
    }
    // agarrado ao herói (troll)
    if (e.grabbing) return true;
    // ação especial em andamento
    if (e.sp) { AI.runSpecial(e, W, dt); return true; }
    if (!e.aggro || p.dead || e.stunT > 0) return false;
    // fuga com pouca vida
    if (!e.fled && !e.elite && !e.legendary && e.D.ai !== 'brute' && e.D.tier < 3 && e.hp < e.maxHp * 0.2) {
      e.fled = true;
      e.sp = { kind: 'flee', t: 0, dur: 2.6 };
      FX.text(e.cx, e.y - 10, 'Fugindo!', '#c8c8c8');
      return true;
    }
    // desvio de projéteis
    if (e.spCd <= 0 && (AGILE.has(e.type) || e.type === 'mago_mal')) {
      for (const pr of W.projs) {
        if (pr.owner !== 'p' || pr.dead || pr.dodged) continue;
        const ax = e.cx - pr.x;
        if (Math.abs(ax) < 70 && Math.abs(pr.y - e.cy) < 22 && U.sign(pr.vx) === U.sign(ax)) {
          pr.dodged = true;
          if (Math.random() > (e.type === 'mago_mal' ? 0.7 : 0.45)) continue;
          e.spCd = 2.2;
          if (e.type === 'mago_mal') AI.blink(e, W, -U.sign(dx) * 110);
          else if (e.onGround) { e.vy = -270; e.vx = -U.sign(dx) * 40; FX.text(e.cx, e.y - 8, 'Desviou!', '#c8c8c8'); }
          break;
        }
      }
    }
    // guarda erguida contra ataques frontais
    if (GUARD.has(e.type) && e.D.tier >= 1 && e.spCd <= 0 && adx < 46 && (p.state === 'attack') && U.sign(dx) === e.face && Math.random() < dt * 6) {
      e.guardT = 0.7; e.spCd = 2.5;
    }
    // guerreiros protegem magos
    if ((e.D.ai === 'melee' || e.D.ai === 'brute') && e.state === 'chase') {
      const mage = W.enemies.find((m) => !m.dead && m.D.ai === 'caster' && Math.abs(m.cx - e.cx) < 140);
      if (mage && Math.abs(p.cx - mage.cx) < 120) {
        const gx = mage.cx + U.sign(p.cx - mage.cx) * 28;
        if (Math.abs(gx - e.cx) > 8 && Math.abs(p.cx - e.cx) > 30) { e.guardMove = gx; }
        else e.guardMove = undefined;
      } else e.guardMove = undefined;
    }
    // troll: agarrão
    if (BRUTE_GRAB.has(e.type) && e.spCd <= 0 && adx < 30 && Math.abs(p.cy - e.cy) < 30 && !p.grabbed && p.state !== 'dodge' && e.state === 'chase' && Math.random() < 0.5) {
      e.spCd = 5;
      e.sp = { kind: 'grab', t: 0 };
      e.face = U.sign(dx) || e.face;
      return true;
    }
    // troll: derruba barricadas no caminho
    if (e.D.ai === 'brute' && e.state === 'chase' && e.wallAhead(L, e.face) && DL.Explore) DL.Explore.enemySmash(W, e);
    // ciclope: investida devastadora
    if (e.type === 'ciclope' && e.spCd <= 0 && adx > 80 && adx < 230 && Math.abs(p.cy - e.cy) < 40 && e.onGround) {
      e.spCd = 6;
      e.sp = { kind: 'charge', t: 0, hit: new Set() };
      e.face = U.sign(dx) || e.face;
      A('cyclops', 0.8);
      return true;
    }
    // aranha gigante: armadilha de teia
    if (e.type === 'aranha_gigante' && e.spCd <= 0 && adx < 160 && e.onGround) {
      e.spCd = 7;
      AI.webTrap(W, e.cx + e.face * 20, e.feet);
      e.sp = { kind: 'rush', t: 0, dur: 0.6 };
      return true;
    }
    return false;
  };

  AI.blink = function (e, W, off) {
    const L = W.level;
    const nx = U.clamp(e.cx + off, 2 * T, L.pxW - 2 * T);
    const tx = Math.floor(nx / T);
    const gy = L.groundRow(tx, Math.max(0, Math.floor(e.y / T) - 3));
    if (gy >= L.h || L.hazard(tx, gy - 1)) return false;
    FX.burst(e.cx, e.cy, { n: 16, colors: ['#8a3cff', '#2a0a3a'], spd: 80, life: 0.5, grav: 0, size: 2, glow: true });
    e.x = nx - e.w / 2; e.y = gy * T - e.h; e.vx = 0;
    FX.burst(e.cx, e.cy, { n: 16, colors: ['#8a3cff', '#2a0a3a'], spd: 80, life: 0.5, grav: 0, size: 2, glow: true });
    A('dark', 0.4);
    return true;
  };

  AI.webTrap = function (W, x, y) {
    const tr = { x, y, t: 0, life: 12, back: true };
    tr.update = (dt, W2) => {
      tr.t += dt;
      for (const pl of W2.allPlayers()) {
        if (pl.dead || pl.inv > 0) continue;
        if (Math.abs(pl.cx - tr.x) < 12 && Math.abs(pl.feet - tr.y) < 6) {
          C.applyStatus(pl, { type: 'root', dur: 1.6 });
          C.applyStatus(pl, { type: 'slow', dur: 3, pow: 0.5 });
          FX.text(pl.cx, pl.y - 10, 'PRESO NA TEIA', '#e8e8f0');
          A('squeak', 0.5);
          return false;
        }
      }
      return tr.t < tr.life;
    };
    tr.draw = (g, cam) => {
      const xx = tr.x - cam.x, yy = tr.y - cam.y;
      g.globalAlpha = Math.min(1, (tr.life - tr.t) * 2) * 0.8;
      g.strokeStyle = '#e8e8f0'; g.lineWidth = 1;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(xx, yy - 2); g.lineTo(xx + Math.cos(Math.PI + i * Math.PI / 4) * 12, yy - 2 + Math.sin(Math.PI + i * Math.PI / 4) * 6); g.stroke(); }
      g.beginPath(); g.ellipse(xx, yy - 2, 8, 3, 0, Math.PI, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    };
    W.effects.push(tr);
  };

  AI.runSpecial = function (e, W, dt) {
    const s = e.sp, p = W.player, L = W.level;
    s.t += dt;
    switch (s.kind) {
      case 'flee': {
        const dir = -U.sign(p.cx - e.cx) || 1;
        e.face = dir;
        e.vx = e.groundAhead(L, dir) && !e.wallAhead(L, dir) ? dir * e.spd * 1.2 : 0;
        if (e.flying) { e.vx = dir * e.spd; e.vy = -40; }
        if (s.t > s.dur || (e.vx === 0 && s.t > 0.5)) e.sp = null; // encurralado: volta a lutar
        break;
      }
      case 'rush':
        e.vx = e.face * e.spd * 2.2;
        Sp.hitRect(W, { x: e.x - 2, y: e.y - 2, w: e.w + 4, h: e.h + 4 }, { dmg: e.dmg * 0.7, knock: 120, src: e }, 'e', s.hit || (s.hit = new Set()));
        if (s.t > s.dur || e.wallAhead(L, e.face)) e.sp = null;
        break;
      case 'grab': {
        e.vx = 0;
        e.state = 'windup';
        if (s.t > 0.45 && !s.tried) {
          s.tried = true;
          const R = { x: e.face > 0 ? e.cx : e.cx - 30, y: e.y, w: 30, h: e.h };
          if (!p.dead && p.inv <= 0 && p.state !== 'dodge' && U.overlap(R, p.rect())) {
            p.grabbed = { by: e, t: 1.8, mash: 0 };
            e.grabbing = true;
            p.state = 'hurt'; p.hurtT = 9; p.atk = null; p.blocking = false;
            A('grab'); FX.text(p.cx, p.y - 14, 'AGARRADO! Aperte ataque!', '#ff6a4a', true);
          } else A('swingHeavy', 0.6);
        }
        if (s.t > 0.9) { e.sp = null; e.state = 'recover'; e.t = 0; }
        break;
      }
      case 'charge': {
        if (s.t < 0.8) { e.vx = 0; e.state = 'windup'; break; }
        e.state = 'attack';
        e.vx = e.face * 250;
        if (Math.random() < 0.5) FX.dust(e.cx - e.face * e.w / 2, e.feet, 2);
        Sp.hitRect(W, { x: e.x, y: e.y, w: e.w, h: e.h }, { dmg: e.dmg * 1.5, knock: 360, src: e }, 'e', s.hit);
        if (e.wallAhead(L, e.face) || !e.groundAhead(L, e.face) || s.t > 2.2) {
          if (e.wallAhead(L, e.face)) { FX.shake(4, 0.3); A('earth'); e.stun(1.2); if (DL.Explore) DL.Explore.enemySmash(W, e); }
          e.vx = 0; e.sp = null; e.state = 'recover'; e.t = 0;
        }
        break;
      }
    }
    e.physics(L, dt);
  };

  /** Atualização do herói agarrado (chamado pelo herói). Retorna true enquanto preso. */
  AI.updateGrabbed = function (p, W, dt) {
    const g = p.grabbed, e = g.by;
    g.t -= dt;
    if (p.inp.pressed('attack') || p.inp.pressed('jump') || p.inp.pressed('dodge') || p.inp.pressed('heavy')) { g.mash++; FX.text(p.cx + U.rand(-8, 8), p.y - 6, '!', '#ffffff'); A('hit', 0.3); }
    const free = () => { p.grabbed = null; e.grabbing = false; p.state = 'normal'; p.hurtT = 0; };
    if (e.dead || p.dead) { free(); return false; }
    if (g.mash >= 7) {
      free(); p.inv = 0.6; p.vx = -e.face * 160; p.vy = -200; e.stun(1.2);
      FX.text(p.cx, p.y - 14, 'ESCAPOU!', '#7affb0', true);
      if (DL.Style) DL.Style.bonus(W, 40, 'Escapou do agarrão');
      return false;
    }
    if (g.t <= 0) {
      free();
      p.inv = 0;
      C.hitPlayer(W, { target: p, dmg: e.dmg * 2, knock: 320, srcX: e.cx, unblockable: true, src: e });
      FX.shake(6, 0.4); A('earth');
      return false;
    }
    p.x = e.cx + e.face * (e.w * 0.45) - p.w / 2;
    p.y = e.y + 2 + Math.sin(g.t * 20) * 1;
    p.vx = p.vy = 0;
    if (Math.random() < dt * 2) C.hitPlayer(W, Object.assign({ target: p, dmg: e.dmg * 0.25, knock: 0, srcX: e.cx, unblockable: true }, {}));
    p.inv = 0;
    return true;
  };

  // ---- integração com Enemy ----
  const E = DL.Enemy.prototype;
  const baseUpdate = E.update;
  E.update = function (dt, W) {
    if (this.dead) return baseUpdate.call(this, dt, W);
    if (this.hidden === undefined) this.hidden = AMBUSH.has(this.type) && !this.fromEvent && Math.random() < 0.7;
    if (AI.pre(this, W, dt)) {
      C.tickStatus(W, this, dt, false);
      if (this.y > W.level.pxH + 30) { this.dead = true; this.deathT = 1; return false; }
      return true;
    }
    return baseUpdate.call(this, dt, W);
  };
  const baseOnHit = E.onHit;
  E.onHit = function (info, W, dmg) {
    if (this.hidden) this.hidden = false;
    this.sees = true; this.memX = W.player.cx; this.lostT = 0;
    // alerta os aliados próximos
    for (const o of W.enemies) if (!o.dead && !o.aggro && Math.abs(o.cx - this.cx) < 90) { o.aggro = true; o.memX = W.player.cx; }
    if (this.sp && this.sp.kind === 'flee' && info.heavy) this.sp = null;
    return baseOnHit.call(this, info, W, dmg);
  };
  const baseDraw = E.draw;
  E.draw = function (g, cam, time) {
    if (this.hidden && !this.dead) {
      const x = this.cx - cam.x, y = this.feet - cam.y;
      g.fillStyle = '#4a3a2a';
      g.beginPath(); g.ellipse(x, y, this.w * 0.45, 3, 0, Math.PI, Math.PI * 2); g.fill();
      if (Math.floor(time * 2 + this.cx) % 5 === 0) { P.rect(g, x - 3, y - 3, 1, 1, '#ff3a3a'); P.rect(g, x + 2, y - 3, 1, 1, '#ff3a3a'); }
      return;
    }
    baseDraw.call(this, g, cam, time);
    const x = this.cx - cam.x, y = this.y - cam.y;
    if (this.guardT > 0 && !this.dead) P.glow(g, x + this.face * this.w * 0.6, y + this.h * 0.4, 9, '#c8d8ff', 0.5);
    if (this.markT > 0 && !this.dead) { P.poly(g, [[x, y - 14], [x - 3, y - 10], [x, y - 6], [x + 3, y - 10]], '#c8d8ff'); }
    if (this.legendary && !this.dead) P.glow(g, x, y + this.h / 2, this.h * 1.1, '#ffa53a', 0.25 + 0.1 * Math.sin(time * 6));
    if (this.sp && (this.sp.kind === 'charge' || this.sp.kind === 'grab') && this.sp.t < 0.8 && Math.floor(time * 14) % 2) P.glow(g, x, y + this.h / 2, this.h * 0.8, '#ff3030', 0.4);
  };
})();
