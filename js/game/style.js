/* =========================================================================
 * Jogo: estilo de combate.
 * - Contador de combo (acertos seguidos sem sofrer dano).
 * - Ranking D, C, B, A, S, SS: sobe com combos, golpes aéreos, bloqueios e
 *   esquivas perfeitas, contra-ataques e execuções; cai ao sofrer dano
 *   (muito, se o golpe for pesado) e decai lentamente com o tempo.
 * - Esquiva perfeita: restaura mana e energia divina, câmera lenta curta
 *   e abre a janela de contra-ataque.
 * - Execuções: inimigos atordoados, presos ou quase mortos podem ser
 *   finalizados com o golpe forte (câmera lenta, zoom e recompensas).
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, C = DL.Combat;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const St = (DL.Style = {});

  St.RANKS = [
    { n: 'D', name: 'Desajeitado', col: '#9a9aaa', need: 0 },
    { n: 'C', name: 'Competente', col: '#7affb0', need: 120 },
    { n: 'B', name: 'Bravo', col: '#4aa3ff', need: 300 },
    { n: 'A', name: 'Admirável', col: '#b866ff', need: 560 },
    { n: 'S', name: 'Sensacional', col: '#ffa53a', need: 900 },
    { n: 'SS', name: 'Semideus', col: '#5af0ff', need: 1350 },
  ];
  const MAXP = 1700;

  St.state = function (W) {
    if (!W.style) W.style = { combo: 0, comboT: 0, best: 0, pts: 0, rank: 0, bestRank: 0, popT: 0, labels: [], score: 0, perfect: 0, execs: 0 };
    return W.style;
  };
  St.combo = (W) => St.state(W).combo;
  St.rankOf = (pts) => { let r = 0; for (let i = 0; i < St.RANKS.length; i++) if (pts >= St.RANKS[i].need) r = i; return r; };

  /** Soma pontos de estilo (negativos derrubam o ranking). */
  St.add = function (W, n, label, col) {
    const s = St.state(W);
    s.pts = U.clamp(s.pts + n, 0, MAXP);
    if (n > 0) s.score += Math.round(n * (1 + s.rank * 0.25));
    if (label) { s.labels.push({ text: label, t: 1.4, col: col || '#fff4d0' }); if (s.labels.length > 4) s.labels.shift(); }
    const r = St.rankOf(s.pts);
    if (r > s.rank) {
      s.popT = 0.6;
      A('rank', 0.5 + r * 0.08);
      if (r >= 4 && DL.Divine) DL.Divine.notify('rankS');
    }
    s.rank = r;
    if (r > s.bestRank) s.bestRank = r;
    if (DL.profile && r > (DL.profile.stats.bestRank || 0)) DL.profile.stats.bestRank = r;
  };
  St.bonus = (W, n, label) => St.add(W, n, label, '#ffd23f');

  St.update = function (W, dt) {
    const s = St.state(W);
    if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) { if (s.combo >= 15) St.add(W, s.combo * 3, 'Combo x' + s.combo); s.combo = 0; } }
    const inFight = W.targets().some((t) => t.aggro || t.isBoss);
    if (s.pts > 0) s.pts = Math.max(0, s.pts - dt * (inFight ? 6 + s.rank * 5 : 40));
    s.rank = St.rankOf(s.pts);
    if (s.popT > 0) s.popT -= dt;
    for (const l of s.labels) l.t -= dt;
    s.labels = s.labels.filter((l) => l.t > 0);
  };

  St.dmgMult = function (W, p, e, info) {
    const s = St.state(W);
    let m = 1 + Math.min(0.25, s.combo * 0.006) + s.rank * 0.03;
    if (info.counter) m *= 1.6;
    return m;
  };
  St.onHit = function (W, p, e, info, dmg, crit) {
    if (info.src === 'spell' && info.silent && Math.random() < 0.5) return; // efeitos contínuos contam menos
    const s = St.state(W);
    s.combo++;
    s.comboT = 2.6;
    if (s.combo > s.best) s.best = s.combo;
    let n = 5 + (crit ? 4 : 0) + (info.air ? 6 : 0) + (info.heavy ? 5 : 0);
    if (s.combo % 25 === 0) { St.add(W, 60, 'Combo x' + s.combo + '!', '#ffd23f'); if (DL.Divine) DL.Divine.notify('combo', 3); }
    if (info.air && Math.random() < 0.15) St.add(W, n, 'Aéreo');
    else St.add(W, n);
    if (DL.Divine && info.heavy) DL.Divine.notify('heavy');
    if (DL.Divine && info.el && info.src === 'spell' && Math.random() < 0.4) DL.Divine.notify('spell_' + info.el);
  };
  St.onKill = function (W, p, e, info) {
    St.add(W, e.isBoss ? 300 : e.elite ? 70 : 22, e.elite ? 'Campeão abatido' : null);
    if (!DL.Divine) return;
    DL.Divine.notify('kill');
    if (e.elite) DL.Divine.notify('kill_elite');
    if (DL.Divine.isBeast(e)) DL.Divine.notify('kill_beast');
    if (e.D && e.D.undead) DL.Divine.notify('kill_dark');
  };
  St.onParry = function (W, p) {
    p.counterT = 0.9;
    St.state(W).perfect++;
    St.add(W, 45, 'Bloqueio Perfeito', '#9ff3ff');
  };
  St.onPerfectDodge = function (W, p) {
    const s = St.state(W);
    s.perfect++;
    W.stats.perfect = (W.stats.perfect || 0) + 1;
    p.counterT = 0.9;
    p.mp = Math.min(p.st.maxMp, p.mp + p.st.maxMp * 0.2);
    if (DL.Divine) { DL.Divine.gainEnergy(p, 15); DL.Divine.notify('perfectDodge'); }
    FX.text(p.cx, p.y - 14, 'ESQUIVA PERFEITA', '#9ff3ff', true);
    FX.ring(p.cx, p.cy, '#9ff3ff', 24, 0.3, 2);
    FX.slowmo(0.35, 0.3);
    A('perfect', 0.8);
    St.add(W, 45, 'Esquiva Perfeita', '#9ff3ff');
  };
  St.counterHit = function (W, p) {
    FX.text(p.cx, p.y - 18, 'CONTRA-ATAQUE!', '#9ff3ff', true);
    FX.shake(3, 0.15);
    St.add(W, 55, 'Contra-ataque', '#9ff3ff');
  };
  St.onHurt = function (W, p, dmg) {
    const s = St.state(W);
    const heavy = dmg >= p.st.maxHp * 0.12;
    s.combo = 0; s.comboT = 0;
    if (heavy) {
      const before = s.rank;
      St.add(W, -Math.max(200, s.pts * 0.45));
      if (before > 0) St.state(W).labels.push({ text: 'Ranking caiu!', t: 1.2, col: '#ff6a6a' });
    } else St.add(W, -50);
  };

  // ---- Execuções ---------------------------------------------------------------------------
  St.canExec = (e) => !e.dead && !e.isBoss && !e.noExec && (e.stunT > 0 || (e.status && (e.status.paralyze || e.status.root)) || e.hp <= e.maxHp * 0.15);
  St.execTarget = function (W, p) {
    if (!p.onGround) return null;
    let best = null, bd = 40;
    for (const e of W.enemies) {
      if (!St.canExec(e)) continue;
      const dx = (e.cx - p.cx) * p.face;
      const d = Math.abs(e.cx - p.cx);
      if (dx > -10 && d < bd && Math.abs(e.cy - p.cy) < 30) { bd = d; best = e; }
    }
    return best;
  };
  St.execute = function (W, p, e) {
    p.face = U.sign(e.cx - p.cx) || p.face;
    p.state = 'cast'; p.castT = 0.55; p.atk = null; p.blocking = false;
    p.inv = Math.max(p.inv, 0.7);
    p.vx = 0;
    e.stunT = Math.max(e.stunT, 1);
    FX.slowmo(0.6, 0.25);
    if (DL.Cinema) DL.Cinema.focus(W, e.cx, e.cy, 1.45, 0.7);
    A('execute');
    const col = (DL.Divine && DL.Divine.slashColor(p)) || '#ffffff';
    DL.Spells.after(W, 0.18, () => {
      if (e.dead) return;
      // teleporta para trás do alvo e finaliza
      p.x = e.cx + p.face * -4 - p.w / 2;
      FX.flash('#ffffff', 0.12);
      FX.burst(e.cx, e.cy, { n: 30, colors: [col, '#ffffff', '#ff3a3a'], spd: 160, life: 0.6, grav: 120, size: 2.5, glow: true });
      DL.Spells.visual(W, 0.35, (g, cam, time, k) => { g.globalAlpha = k; P.line(g, e.cx - cam.x - 26, e.cy - cam.y - 16, e.cx - cam.x + 26, e.cy - cam.y + 16, col, 3); P.line(g, e.cx - cam.x - 26, e.cy - cam.y + 16, e.cx - cam.x + 26, e.cy - cam.y - 16, '#ffffff', 2); g.globalAlpha = 1; });
      FX.text(e.cx, e.y - 16, 'EXECUÇÃO!', '#ff6a4a', true);
      FX.shake(5, 0.3);
      const xp = e.xp;
      C.hitEnemy(W, e, { dmg: e.hp * 4 + 999, crit: true, src: 'melee', heavy: true, knock: 200, by: p, exec: true });
      // recompensas
      p.heal(p.st.maxHp * 0.08);
      p.mp = Math.min(p.st.maxMp, p.mp + p.st.maxMp * 0.15);
      if (DL.Divine) { DL.Divine.gainEnergy(p, 18); DL.Divine.notify('execute'); }
      W.giveXP(Math.round(xp * 0.5));
      if (Math.random() < 0.25) W.drop(e.cx, e.cy, { kind: 'potion', ptype: Math.random() < 0.6 ? 'vida' : 'mana' });
      if (Math.random() < 0.5) W.drop(e.cx, e.cy, { kind: 'mat', mat: 'frag', value: 1 + (e.elite ? 3 : 0) });
      const s = St.state(W);
      s.execs++;
      W.stats.executions = (W.stats.executions || 0) + 1;
      DL.profile.stats.executions++;
      St.add(W, 120, 'Execução', '#ff6a4a');
    });
  };

  /** Marcador sobre inimigos executáveis (mundo). */
  St.drawWorld = function (g, cam, W, time) {
    const p = W.player;
    if (!p || p.dead) return;
    const t = St.execTarget(W, p);
    if (!t) return;
    const x = t.cx - cam.x, y = t.y - cam.y - 12 + Math.sin(time * 8) * 1.5;
    P.glow(g, x, y, 8, '#ff4a3a', 0.5);
    P.poly(g, [[x - 4, y - 3], [x + 4, y - 3], [x, y + 3]], '#ff4a3a');
    W.execHint = t;
  };

  /** HUD: combo e ranking (espaço da interface 1280x720). */
  St.drawHUD = function (W) {
    const UI = DL.UI, c = UI.ctx, s = St.state(W), I = DL.Input;
    const R = St.RANKS[s.rank];
    const x = 1262, y = 330;
    if (s.combo >= 3) {
      const k = Math.min(1, s.comboT / 0.6);
      UI.text(s.combo + ' ACERTOS', x, y, { size: 24 + Math.min(10, s.combo / 10), align: 'right', col: s.combo >= 50 ? '#5af0ff' : s.combo >= 20 ? '#ffd23f' : '#fff4d0', alpha: 0.4 + 0.6 * k });
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x - 140 * (s.comboT / 2.6), y + 16, 140 * (s.comboT / 2.6), 3);
    }
    if (s.pts > 0 || s.rank > 0) {
      const pop = s.popT > 0 ? 1 + s.popT : 1;
      UI.text(R.n, x - 6, y + 62, { size: 54 * pop, align: 'right', col: R.col, glow: R.col, glowR: 18 });
      UI.text(R.name, x - 80, y + 62, { size: 15, align: 'right', fam: UI.FONT_B, col: R.col });
      const nx = St.RANKS[s.rank + 1];
      const base = R.need, top = nx ? nx.need : MAXP;
      c.fillStyle = '#120c14'; c.fillRect(x - 200, y + 96, 200, 5);
      c.fillStyle = R.col; c.fillRect(x - 200, y + 96, 200 * U.clamp((s.pts - base) / (top - base), 0, 1), 5);
    }
    let ly = y + 122;
    for (const l of s.labels) { UI.text(l.text, x, ly, { size: 15, align: 'right', fam: UI.FONT_B, col: l.col, alpha: Math.min(1, l.t * 2) }); ly += 20; }
    if (W.execHint && !W.execHint.dead) {
      const q = DL.Game.toScreenUI(W.execHint.cx, W.execHint.y - 22);
      UI.text('[' + I.label('heavy') + '] Executar', q.x, q.y, { size: 15, align: 'center', fam: UI.FONT_B, col: '#ff8a6a' });
    }
    W.execHint = null;
  };

  /** Recompensa de estilo ao fim de uma luta de chefe. */
  St.reward = function (W) {
    const s = St.state(W);
    const r = s.bestRank;
    const gold = [0, 30, 80, 160, 300, 500][r] * (1 + (W.R ? W.R.id : 1) * 0.3);
    return { rank: St.RANKS[r], gold: Math.round(gold), best: s.best, score: s.score };
  };
})();
