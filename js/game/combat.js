/* =========================================================================
 * Jogo: combate — cálculo de dano (crítico, fraquezas/resistências
 * elementais, defesa), bloqueio/bloqueio perfeito, efeitos de status
 * (queimadura, veneno, paralisia, lentidão, enraizamento) e reações.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX;
  const C = (DL.Combat = {});

  C.STATUS = {
    burn: { name: 'Queimando', color: '#ff6a1f' },
    poison: { name: 'Envenenado', color: '#7ad04a' },
    paralyze: { name: 'Paralisado', color: '#ffe94a' },
    slow: { name: 'Lento', color: '#9fdcff' },
    root: { name: 'Preso', color: '#a45cff' },
  };

  C.elemMult = function (t, el) {
    if (!el) return 1;
    const W = DL.Game && DL.Game.world;
    if (W && W.chaos && W.chaos.invert) {
      // Guardião do Caos: fraquezas viram resistências e vice-versa
      const m = (t.weak && t.weak[el] !== undefined) ? t.weak[el] : (t.resist && t.resist[el] !== undefined) ? t.resist[el] : 1;
      return m === 1 ? 1 : U.clamp(1 / Math.max(0.25, m), 0.3, 2);
    }
    if (t.weak && t.weak[el] !== undefined) return t.weak[el];
    if (t.resist && t.resist[el] !== undefined) return t.resist[el];
    return 1;
  };

  /** Dano do jogador (ou aliados) em um inimigo/chefe. */
  C.hitEnemy = function (W, e, info) {
    if (!e || e.dead || e.invuln) return 0;
    const p = info.by || W.player, st = p.st;
    const hero = !!p.H;
    let dmg = info.dmg;
    const crit = info.crit !== undefined ? info.crit : Math.random() < st.crit + (info.critBonus || 0);
    if (crit) dmg *= st.critDmg;
    if (hero && DL.Divine) dmg *= DL.Divine.dmgMult(p, e, info);
    if (hero && DL.Style) dmg *= DL.Style.dmgMult(W, p, e, info);
    const em = C.elemMult(e, info.el);
    dmg *= em;
    if (e.dmgTakenMult) dmg *= e.dmgTakenMult;
    const def = e.def || 0;
    dmg *= 1 - def / (def + 110);
    dmg *= U.rand(0.92, 1.08);
    dmg = Math.max(1, Math.round(dmg));
    if (em === 0) dmg = 0;
    e.hp -= dmg;
    e.flashT = 0.1;
    const col = crit ? '#ffe14a' : info.el ? DL.ELEM[info.el].color : '#ffffff';
    FX.text(e.cx, e.y - 4, em === 0 ? 'IMUNE' : crit ? dmg + '!' : dmg, col, crit);
    if (em >= 1.3 && Math.random() < 0.35) FX.text(e.cx, e.y - 18, 'FRAQUEZA!', '#ff9a3a');
    if (em > 0 && em <= 0.5 && Math.random() < 0.35) FX.text(e.cx, e.y - 18, 'RESISTE', '#9a9aaa');
    const hx = info.hx !== undefined ? info.hx : e.cx, hy = info.hy !== undefined ? info.hy : e.cy;
    if (info.el) FX.elem(hx, hy, info.el, 8, 90);
    else FX.spark(hx, hy, crit ? '#ffe14a' : '#fff6c2', crit ? 12 : 7);
    if (e.blood) FX.blood(hx, hy, e.blood, 4);
    if (!info.silent) DL.Audio.sfx(crit ? 'crit' : 'hit', 0.8);
    if (info.src === 'melee') {
      FX.stop(info.stop || (crit ? 0.07 : 0.04));
      if (crit || info.heavy) FX.shake(info.heavy ? 3 : 2, 0.12);
    }
    if (info.status && e.hp > 0) C.applyStatus(e, info.status);
    if (e.onHit) e.onHit(info, W, dmg);
    if (!info.noUlt) p.ult = Math.min(100, p.ult + (info.src === 'melee' ? 2.2 : 1.3) * st.ultRate);
    W.stats.dealt += dmg;
    if (hero) {
      if (DL.Style) DL.Style.onHit(W, p, e, info, dmg, crit);
      if (DL.Divine) DL.Divine.onHitEnemy(W, e, info, dmg, crit, p);
    }
    if (e.hp <= 0 && !e.dead) {
      e.killedBy = hero ? p : null;
      e.die(W, info);
      if (hero && DL.Divine) DL.Divine.onKill(W, e, p);
      if (hero && DL.Style) DL.Style.onKill(W, p, e, info);
    }
    return dmg;
  };

  /** Dano em um jogador. info: {dmg, el, knock, srcX, src, status, unblockable} */
  C.hitPlayer = function (W, info) {
    const p = info.target || W.player;
    if (p && !p.dead && p.state === 'dodge' && !p.pdUsed && p.dodgeT > 0.08 && DL.Style) { p.pdUsed = true; DL.Style.onPerfectDodge(W, p, info); }
    if (!p || p.dead || p.inv > 0 || p.invuln > 0 || W.cutscene) return 0;
    const st = p.st, H = p.H;
    const dir = info.srcX !== undefined ? U.sign(p.cx - info.srcX) : -p.face;
    let dmg = info.dmg;
    let knock = info.knock === undefined ? 180 : info.knock;
    if (p.blocking && !info.unblockable && p.face === -dir) {
      if (p.blockT < st.parryWin) {
        // BLOQUEIO PERFEITO
        DL.Audio.sfx('parry');
        FX.text(p.cx, p.y - 10, 'PERFEITO!', '#9ff3ff', true);
        FX.spark(p.cx + p.face * 10, p.cy, '#9ff3ff', 16);
        FX.ring(p.cx + p.face * 10, p.cy, '#9ff3ff', 26);
        FX.stop(0.09);
        p.inv = 0.35;
        p.ult = Math.min(100, p.ult + (st.mastery && p.id === 'cavaleiro' ? 25 : 8));
        if (info.src && info.src.stun) info.src.stun(info.src.isBoss ? 0.6 : 1.4);
        W.stats.parries++;
        if (DL.Style) DL.Style.onParry(W, p, info);
        if (DL.Divine) { DL.Divine.notify('parry'); DL.Divine.gainEnergy(p, 10); if (p.st.itemFx && p.st.itemFx.aegis) p.heal(p.st.maxHp * 0.05); }
        return 0;
      }
      dmg *= 1 - H.block;
      knock *= 0.35;
      DL.Audio.sfx('block');
      FX.spark(p.cx + p.face * 8, p.cy, '#ffffff', 6);
    }
    dmg *= 1 - st.def / (st.def + 90);
    if (p.stoneT > 0) dmg *= 0.6;
    if (info.el && st.res) dmg *= 1 - st.res;
    if (DL.Divine) dmg *= DL.Divine.incomingMult(p);
    if (W.diffMult) dmg *= W.diffMult;
    dmg = Math.max(1, Math.round(dmg * U.rand(0.92, 1.08)));
    if (p.shieldHP > 0) {
      const ab = Math.min(p.shieldHP, dmg);
      p.shieldHP -= ab;
      dmg -= ab;
      FX.spark(p.cx, p.cy, '#fff6c2', 6);
      if (dmg <= 0) { FX.text(p.cx, p.y - 6, 'ABSORVIDO', '#fff6c2'); return 0; }
    }
    p.hp -= dmg;
    if (info.src && info.src.lifesteal && !info.src.dead) { info.src.hp = Math.min(info.src.maxHp, info.src.hp + dmg * info.src.lifesteal); FX.text(info.src.cx, info.src.y, '+' + Math.round(dmg * info.src.lifesteal), '#7affb0'); }
    p.ult = Math.min(100, p.ult + 3 * st.ultRate);
    FX.text(p.cx, p.y - 6, dmg, '#ff4a4a', dmg > st.maxHp * 0.2);
    FX.blood(p.cx, p.cy, '#c0283a', 6);
    FX.shake(Math.min(6, 2 + dmg / st.maxHp * 20), 0.2);
    FX.flash('#ff0000', 0.08);
    DL.Audio.sfx('hurt');
    W.stats.taken += dmg;
    if (info.status) C.applyStatus(p, info.status);
    if (DL.Style) DL.Style.onHurt(W, p, dmg);
    if (DL.Divine) DL.Divine.onHurt(p);
    p.onHurt(dir, knock, info);
    if (p.hp <= 0 && !(DL.Divine && DL.Divine.tryImmortal(W, p))) p.die(W);
    return dmg;
  };

  C.applyStatus = function (t, s) {
    if (!s || (s.chance !== undefined && Math.random() > s.chance)) return;
    let dur = s.dur || 2;
    if (t.isBoss && (s.type === 'paralyze' || s.type === 'root')) dur *= 0.3;
    if (t.isBoss && s.type === 'slow') dur *= 0.5;
    const cur = t.status[s.type];
    if (!cur) FX.text(t.cx, t.y - 12, C.STATUS[s.type].name, C.STATUS[s.type].color);
    t.status[s.type] = { t: Math.max(cur ? cur.t : 0, dur), pow: Math.max(cur ? cur.pow : 0, s.pow || 0), acc: cur ? cur.acc : 0 };
  };

  /** Atualiza status; retorna {stun, root, slow} */
  C.tickStatus = function (W, t, dt, isPlayer) {
    const r = { stun: false, root: false, slow: 1 };
    for (const k in t.status) {
      const s = t.status[k];
      s.t -= dt;
      if (s.t <= 0) { delete t.status[k]; continue; }
      if (k === 'burn' || k === 'poison') {
        s.acc += dt;
        if (Math.random() < dt * 8) FX.burst(t.cx + U.rand(-t.w / 2, t.w / 2), t.cy, { n: 1, color: C.STATUS[k].color, spd: 15, life: 0.5, grav: -50, size: 2, glow: k === 'burn' });
        if (s.acc >= 0.5) {
          s.acc -= 0.5;
          const d = Math.max(1, Math.round(s.pow));
          if (isPlayer) {
            if (t.inv <= 0 && !t.dead) { t.hp -= d; FX.text(t.cx, t.y, d, C.STATUS[k].color); if (t.hp <= 0) t.die(W); }
          } else if (!t.dead) {
            t.hp -= d;
            FX.text(t.cx, t.y, d, C.STATUS[k].color);
            if (t.hp <= 0) t.die(W, {});
          }
        }
      } else if (k === 'paralyze') {
        r.stun = true;
        if (Math.random() < dt * 10) FX.burst(t.cx + U.rand(-6, 6), t.cy + U.rand(-8, 8), { n: 1, colors: ['#ffe94a', '#9ff3ff'], spd: 40, life: 0.2, grav: 0, size: 1, glow: true });
      } else if (k === 'slow') {
        r.slow = Math.min(r.slow, s.pow || 0.5);
        if (Math.random() < dt * 4) FX.burst(t.cx, t.cy, { n: 1, color: '#bff4ff', spd: 10, life: 0.6, grav: 20, size: 1 });
      } else if (k === 'root') {
        r.root = true;
      }
    }
    return r;
  };

  /** Interseção círculo x retângulo. */
  C.circleRect = (x, y, r, R) => {
    const nx = U.clamp(x, R.x, R.x + R.w), ny = U.clamp(y, R.y, R.y + R.h);
    return (x - nx) * (x - nx) + (y - ny) * (y - ny) <= r * r;
  };
})();
