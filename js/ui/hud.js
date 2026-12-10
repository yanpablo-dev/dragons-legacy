/* =========================================================================
 * Interface: HUD durante o jogo — retrato, vida, mana, XP, ultimate,
 * habilidades com recarga, elementos, poções, ouro, minimapa, missões,
 * barra do chefe, faixas (nível, fase, ultimate) e dicas de interação.
 * ========================================================================= */
(function () {
  const U = DL.U, UI = DL.UI, S = DL.Sprites, I = DL.Input, T = DL.TILE;
  const HUD = (DL.HUD = {});
  let mini = null, miniLevel = null;
  const ghost = { hp: 1 };

  function buildMini(L) {
    const { c, g } = DL.Paint.canvas(L.w, L.h);
    for (let ty = 0; ty < L.h; ty++)
      for (let tx = 0; tx < L.w; tx++) {
        const v = L.get(tx, ty);
        if (!v) continue;
        g.fillStyle = v === 1 ? (L.get(tx, ty - 1) === 1 ? '#3a3040' : '#8a9a6a') : v === 2 ? '#c0a070' : '#e04a2a';
        g.fillRect(tx, ty, 1, 1);
      }
    mini = c;
    miniLevel = L;
  }

  HUD.draw = function (W, dt) {
    const c = UI.ctx, p = W.player, st = p.st, prof = DL.profile;
    const h = DL.Prog.hero(p.id);
    // ---- retrato + barras ----
    UI.panel(14, 14, 440, 128, { alpha: 0.82 });
    c.fillStyle = '#0c080e'; c.fillRect(28, 28, 100, 100);
    c.strokeStyle = UI.GOLD; c.lineWidth = 2; c.strokeRect(28, 28, 100, 100);
    UI.icon(S.portrait(p.id), 31, 31, 3.15);
    c.fillStyle = '#7a1a2a'; c.beginPath(); c.arc(124, 124, 20, 0, Math.PI * 2); c.fill();
    c.strokeStyle = UI.GOLD; c.lineWidth = 2; c.stroke();
    UI.text(String(h.lvl), 124, 125, { size: 20, align: 'center', col: '#fff4d0' });
    UI.text(p.H.name, 146, 38, { size: 18, col: UI.GOLD });
    ghost.hp = U.lerp(ghost.hp, p.hp / st.maxHp, Math.min(1, dt * 2));
    if (ghost.hp < p.hp / st.maxHp) ghost.hp = p.hp / st.maxHp;
    UI.bar(146, 54, 290, 22, Math.max(0, p.hp), st.maxHp, '#d0303a', { ghost: ghost.hp, label: Math.ceil(Math.max(0, p.hp)) + ' / ' + st.maxHp });
    if (p.shieldHP > 0) { c.fillStyle = 'rgba(255,246,194,0.55)'; c.fillRect(146, 54, 290 * Math.min(1, p.shieldHP / st.maxHp), 6); }
    UI.bar(146, 84, 290, 14, p.mp, st.maxMp, '#3a6aff', { label: Math.floor(p.mp) + ' / ' + st.maxMp });
    const xpN = DL.Prog.xpNext(h.lvl);
    UI.bar(146, 106, 200, 7, h.xp, xpN, '#7affb0');
    UI.text('XP', 352, 110, { size: 11, fam: UI.FONT_B, col: '#7affb0' });
    // ultimate
    const ultOn = h.lvl >= DL.ULT_LEVEL;
    UI.bar(146, 122, 290, 8, ultOn ? p.ult : 0, 100, p.ult >= 100 ? U.mix('#ffd23f', '#ffffff', 0.5 + 0.5 * Math.sin(UI.t * 8)) : '#ffb02a');
    if (h.ap > 0 || h.sp > 0) UI.text('+' + (h.ap ? h.ap + ' atr ' : '') + (h.sp ? h.sp + ' hab' : '') + ' [' + I.label('inventory') + ']', 380, 110, { size: 12, fam: UI.FONT_B, col: '#ffd23f', align: 'left' });

    // status
    let sx = 150;
    for (const k in p.status) {
      const S2 = DL.Combat.STATUS[k];
      c.fillStyle = S2.color; c.fillRect(sx, 136, 10, 10);
      UI.text(S2.name, sx + 14, 141, { size: 11, fam: UI.FONT_B, col: S2.color });
      sx += 90;
    }

    // ---- herança divina: energia, poder e Ascensão ----
    const Dv = DL.Divine;
    if (Dv && Dv.has()) {
      const Gd = Dv.god(), eMax = Dv.ENERGY_MAX, e = p.divE || 0;
      const n = Gd.powers ? 5 : 1;
      UI.panel(460, 14, 448, 92, { alpha: 0.82 });
      UI.text(Gd.name + ' · Grau ' + Dv.state().rank + (prof.ngp ? '   NG+' + prof.ngp : ''), 472, 30, { size: 13, fam: UI.FONT_B, col: Gd.color, maxW: 260 });
      const full = e >= eMax;
      UI.bar(740, 22, 156, 10, e, eMax, full ? U.mix(Gd.color, '#ffffff', 0.5 + 0.5 * Math.sin(UI.t * 8)) : Gd.color);
      UI.text(p.ascT > 0 ? 'ASCENSÃO ' + Math.ceil(p.ascT) + 's' : full && Dv.canAscend() ? 'Segure ' + I.label('divine') + ': Ascensão' : Math.floor(e) + '%', 896, 42, { size: 10, fam: UI.FONT_B, col: p.ascT > 0 ? '#ffffff' : '#c8b8a0', align: 'right' });
      const sel = Dv.pickSlot ? Dv.pickSlot(p) : 0;
      for (let i = 0; i < n; i++) {
        const x = 472 + i * 86, y = 46, w = 82, h = 52;
        const P2 = Gd.powers ? Gd.powers[i] : Gd.power;
        const open = !Dv.slotUnlocked || Dv.slotUnlocked(i);
        const cost = Dv.slotCost ? Dv.slotCost(p, i) : Dv.powerCost(p);
        const cd = (p.divCds && p.divCds[i]) || 0;
        const ready = open && cd <= 0 && e >= cost;
        c.fillStyle = i === sel && open ? U.rgba(Gd.color, 0.25) : 'rgba(10,6,12,0.7)';
        c.fillRect(x, y, w, h);
        c.strokeStyle = !open ? '#3a2a34' : i === sel ? '#ffffff' : ready ? Gd.color : '#5a4a54';
        c.lineWidth = i === sel ? 2 : 1; c.strokeRect(x, y, w, h);
        UI.text(Dv.slotLabel ? Dv.slotLabel(i) : I.label('divine'), x + 4, y + 10, { size: 10, fam: UI.FONT_B, col: '#ffd23f' });
        UI.text(String(cost), x + w - 4, y + 10, { size: 10, fam: UI.FONT_B, col: e >= cost ? '#8ab0ff' : '#ff6a6a', align: 'right' });
        UI.text(open ? P2.name : 'Grau ' + Dv.SLOTS[i].unlock, x + w / 2, y + 32, { size: 11, fam: UI.FONT_B, align: 'center', col: open ? (ready ? '#fff4d0' : '#8a7a70') : '#5a4a54', maxW: w - 6 });
        if (open && cd > 0) { const k = cd / Dv.SLOTS[i].cd; c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x + 1, y + h - 1 - (h - 2) * k, w - 2, (h - 2) * k); UI.text(cd.toFixed(1), x + w / 2, y + 46, { size: 11, align: 'center', fam: UI.FONT_B }); }
        if (!open) { c.fillStyle = '#5a4a54'; c.fillRect(x + w / 2 - 4, y + 40, 8, 6); c.strokeStyle = '#5a4a54'; c.beginPath(); c.arc(x + w / 2, y + 40, 3, Math.PI, 0); c.stroke(); }
      }
    }

    // ---- heróis dos convidados (co-op) ----
    (W.guests || []).forEach((g, i) => {
      const y = 158 + i * 54;
      UI.panel(14, y, 300, 48, { alpha: 0.78 });
      c.fillStyle = g.netColor || '#7affb0'; c.fillRect(22, y + 8, 4, 32);
      UI.icon(S.portrait(g.id), 32, y + 6, 1.2);
      UI.text((g.netName || 'Jogador') + ' · ' + g.H.name + ' Nv ' + g.level, 74, y + 15, { size: 12, fam: UI.FONT_B, col: g.netColor || '#fff4d0', maxW: 230 });
      if (g.dead) UI.text('Caído — renasce em ' + Math.max(0, Math.ceil(g.reviveT || 0)) + 's', 74, y + 34, { size: 13, fam: UI.FONT_B, col: '#ff6a6a' });
      else {
        UI.bar(74, y + 26, 220, 8, g.hp, g.st.maxHp, '#d0303a');
        UI.bar(74, y + 38, 220, 4, g.mp, g.st.maxMp, '#3a6aff');
      }
    });

    // ---- habilidades ----
    const by = 620;
    UI.panel(14, by - 14, 520, 100, { alpha: 0.78 });
    const slot = (x, icon, key, cd, cdMax, ready, label, cost, col) => {
      UI.slot(x, by, 64, false, col || '#4a3a44');
      UI.icon(icon, x + 8, by + 8, 3, ready ? 1 : 0.4);
      if (cd > 0) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x + 2, by + 2 + 60 * (1 - cd / cdMax), 60, 60 * (cd / cdMax)); UI.text(cd.toFixed(1), x + 32, by + 32, { size: 16, align: 'center' }); }
      c.fillStyle = '#0c080e'; c.fillRect(x - 4, by - 8, 26, 18);
      UI.text(key, x + 9, by + 1, { size: 12, align: 'center', fam: UI.FONT_B, col: '#ffd23f' });
      if (cost) UI.text(String(Math.round(cost)), x + 60, by + 58, { size: 12, align: 'right', fam: UI.FONT_B, col: p.mp >= cost ? '#8ab0ff' : '#ff6a6a' });
      UI.text(label, x + 32, by + 76, { size: 11, align: 'center', fam: UI.FONT_B, weight: '400', col: '#c8b8a0', maxW: 80 });
    };
    const sCost = p.H.special.cost * st.specialCost;
    slot(30, S.icons[p.H.icon === 'staff' ? 'staff' : p.id === 'paladino' ? 'escudo' : p.id === 'domador' ? 'dragao' : p.H.icon], I.label('special'), p.specialCd, p.H.special.cd, p.mp >= sCost, 'Especial', sCost);
    slot(112, S.icons.ultimate, I.label('ultimate'), 0, 1, ultOn && p.ult >= 100, ultOn ? Math.floor(p.ult) + '%' : 'Nv ' + DL.ULT_LEVEL, 0, p.ult >= 100 ? '#ffd23f' : null);
    const el = p.element, E = DL.ELEM[el];
    slot(194, S.icons[S.ELEM_ICON[el]], I.label('spell'), p.spellCd, E.cd, p.mp >= E.cost * st.spellCost, E.name, E.cost * st.spellCost, E.color);
    const els = prof.elements;
    const comboOk = h.lvl >= DL.COMBO_LEVEL && els.length >= 2;
    const b = p.prevEl && p.prevEl !== el && els.includes(p.prevEl) ? p.prevEl : els[(p.elIdx + 1) % els.length];
    slot(276, S.icons.combo, I.label('combo'), p.comboCd, 3, comboOk && p.mp >= 40 * st.comboCost, comboOk ? DL.comboFor(el, b).name : 'Nv ' + DL.COMBO_LEVEL, 40 * st.comboCost, comboOk ? DL.ELEM[b].color : null);
    // elementos
    UI.text('Elementos [' + I.label('elemPrev') + '/' + I.label('elemNext') + ']', 362, by + 2, { size: 12, fam: UI.FONT_B, col: '#c8b8a0' });
    DL.ELEMENTS.forEach((k, i) => {
      const x = 362 + (i % 3) * 52, y = by + 14 + Math.floor(i / 3) * 34;
      const owned = els.includes(k);
      const cur = k === el;
      c.fillStyle = cur ? U.rgba(DL.ELEM[k].color, 0.35) : '#120c14';
      c.fillRect(x, y, 46, 30);
      c.strokeStyle = cur ? '#ffffff' : k === b && comboOk ? DL.ELEM[k].color : '#3a2a34';
      c.lineWidth = cur ? 2 : 1;
      c.strokeRect(x, y, 46, 30);
      UI.icon(S.icons[S.ELEM_ICON[k]], x + 11, y + 3, 1.5, owned ? 1 : 0.18);
      if (prof.crystals[k]) { c.fillStyle = '#ffd23f'; c.fillRect(x + 40, y + 2, 4, 4); }
    });

    // ---- poções e ouro ----
    UI.panel(1040, 640, 226, 66, { alpha: 0.78 });
    const pot = (x, icon, n, key) => { UI.icon(S.icons[icon], x, 652, 2.2); UI.text('x' + n, x + 38, 672, { size: 16, fam: UI.FONT_B }); UI.text(key, x + 4, 650, { size: 11, fam: UI.FONT_B, col: '#ffd23f' }); };
    pot(1052, 'pocao_vida', prof.potions.vida, I.label('potion'));
    pot(1112, 'pocao_mana', prof.potions.mana, I.label('mpotion'));
    UI.icon(S.icons.ouro, 1172, 652, 2.2);
    UI.text(U.fmt(prof.gold), 1210, 672, { size: 16, fam: UI.FONT_B, col: '#ffd23f' });
    if (prof.potions.elixir) UI.text('Elixir x' + prof.potions.elixir, 1153, 700, { size: 11, fam: UI.FONT_B, col: '#ffcf3a', align: 'center' });

    // ---- minimapa ----
    const L = W.level;
    if (miniLevel !== L) buildMini(L);
    const mw = 270, mh = 82, mx = 1280 - mw - 18, my = 18;
    UI.panel(mx - 8, my - 8, mw + 16, mh + 52, { alpha: 0.82 });
    UI.text(W.R.name + (W.mode === 'boss' ? ' — Arena' : W.mode === 'secret' && W.site ? ' — ' + DL.Explore.KINDS[W.site.kind].name : ''), mx + mw / 2, my + 8, { size: 15, align: 'center', col: UI.GOLD, maxW: mw });
    if (DL.Env && W.env && W.mode === 'field') UI.text([DL.Env.timeLabel(W), DL.Env.weatherLabel(W)].filter(Boolean).join(' · '), mx + mw / 2, my + mh + 40, { size: 11, align: 'center', fam: UI.FONT_B, col: '#9ab0c8' });
    const sc = 4;
    const viewT = mw / sc;
    const px = p.cx / T;
    const sx0 = U.clamp(px - viewT / 2, 0, Math.max(0, L.w - viewT));
    c.save();
    c.beginPath(); c.rect(mx, my + 20, mw, mh); c.clip();
    c.fillStyle = '#0a080e'; c.fillRect(mx, my + 20, mw, mh);
    c.imageSmoothingEnabled = false;
    c.drawImage(mini, sx0, 0, viewT, L.h, mx, my + 20 + (mh - L.h * sc * 0.75) / 2, mw, L.h * sc * 0.75);
    const toM = (wx, wy) => ({ x: mx + (wx / T - sx0) * sc, y: my + 20 + (mh - L.h * sc * 0.75) / 2 + (wy / T) * sc * 0.75 });
    const dot = (wx, wy, col, r = 3) => { const q = toM(wx, wy); c.fillStyle = col; c.fillRect(q.x - r, q.y - r, r * 2, r * 2); };
    for (const e of W.enemies) if (!e.dead) dot(e.cx, e.cy, e.elite ? '#ffcf3a' : '#ff4040', 2);
    for (const ch of L.chests) if (!ch.opened && (!ch.secret || Math.abs(ch.x - p.cx) < 200)) dot(ch.x, ch.y - 6, '#ffd23f', 3);
    for (const s of L.shrines) dot(s.x, s.y - 10, '#4aa3ff', 3);
    if (W.sites && DL.Explore) for (const s of W.sites) if (W.revealT > 0 || s.open || Math.abs(s.x - p.cx) < 120) dot(s.x, s.y - 8, DL.Explore.isDone(W, s) ? '#6a8a6a' : '#7affe0', 3);
    if (L.portal && L.portal.active) dot(L.portal.x, L.portal.y - 16, '#c04cff', 4);
    if (W.boss && !W.boss.dead) dot(W.boss.cx, W.boss.cy, '#ff2020', 5);
    dot(p.cx, p.cy, Math.floor(UI.t * 4) % 2 ? '#ffffff' : '#7affb0', 3);
    c.restore();
    // progresso da fase
    if (W.mode === 'field') {
      c.fillStyle = '#2a1a22'; c.fillRect(mx, my + mh + 26, mw, 4);
      c.fillStyle = UI.GOLD; c.fillRect(mx, my + mh + 26, mw * U.clamp(p.cx / L.pxW, 0, 1), 4);
    }

    // ---- missões ----
    const qs = W.mode === 'boss' ? W.quests().filter((q) => q.main) : W.quests();
    let qy = my + mh + 58;
    UI.text('Missões [' + I.label('map') + ']', 1262, qy, { size: 15, align: 'right', col: UI.GOLD });
    qy += 22;
    for (const q of qs) {
      UI.text((q.done ? '✓ ' : '• ') + q.text + (q.prog && !q.done ? ' (' + q.prog + ')' : ''), 1262, qy, { size: 14, align: 'right', fam: UI.FONT_B, col: q.done ? '#6ad07a' : q.main ? '#ffe0a0' : '#d8c8b0' });
      qy += 20;
    }

    // ---- chefe ----
    const B = W.boss;
    if (B && !B.intro) {
      const bw = 640, bx = 640 - bw / 2, byy = 560;
      UI.text(B.name + ' — ' + B.title, 640, byy - 18, { size: 22, align: 'center', col: B.id === 'maldrak' ? '#ff4a3a' : '#ffd0a0' });
      const marks = B.D.phases.slice();
      UI.bar(bx, byy, bw, 18, Math.max(0, B.hp), B.maxHp, B.id === 'maldrak' && B.phase === 3 ? '#ff1a1a' : '#b0202a', { marks, border: UI.GOLD });
      if (B.phase > 1) UI.text('FASE ' + B.phase, bx + bw + 12, byy + 9, { size: 14, col: '#ff8a6a' });
    }

    // ---- dica de interação ----
    if (W.hint && !W.cutscene) {
      const q = DL.Game.toScreenUI(W.hint.x, W.hint.y);
      const txt = '[' + I.label('interact') + '] ' + W.hint.text;
      const tw = UI.measure(txt, 16, '700', UI.FONT_B) + 24;
      c.fillStyle = 'rgba(12,8,14,0.85)'; c.fillRect(q.x - tw / 2, q.y - 16, tw, 28);
      c.strokeStyle = UI.GOLD; c.lineWidth = 1.5; c.strokeRect(q.x - tw / 2, q.y - 16, tw, 28);
      UI.text(txt, q.x, q.y - 1, { size: 16, align: 'center', fam: UI.FONT_B, col: '#fff4d0' });
    }

    // ---- faixas ----
    if (W.banner) {
      const bn = W.banner;
      const a = Math.min(1, bn.t * 2, 1);
      c.globalAlpha = a * 0.75;
      const gr = c.createLinearGradient(0, 0, 1280, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(10,4,10,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(0, 200, 1280, 110);
      c.globalAlpha = 1;
      UI.text(bn.title, 640, 240, { size: 46, align: 'center', col: bn.col || UI.GOLD, alpha: a, glow: bn.col || UI.GOLD });
      if (bn.sub) UI.text(bn.sub, 640, 284, { size: 20, align: 'center', fam: UI.FONT_B, col: '#f4ead0', alpha: a });
    }
    if (W.ultBanner) {
      const u = W.ultBanner;
      const k = 1 - u.t / 1.6;
      const x = k < 0.2 ? U.lerp(1500, 640, k / 0.2) : k > 0.8 ? U.lerp(640, -300, (k - 0.8) / 0.2) : 640;
      c.fillStyle = 'rgba(255,200,60,0.2)'; c.fillRect(0, 380, 1280, 70);
      UI.text(u.name.toUpperCase(), x, 415, { size: 42, align: 'center', col: '#fff4d0', glow: '#ffb02a', glowR: 24 });
    }
    // ---- estilo, provações e eventos ----
    if (DL.Style) DL.Style.drawHUD(W);
    if (DL.Events) DL.Events.drawHUD(W);
    // ---- sussurro do deus ----
    if (Dv && Dv.whisper && !W.cutscene) {
      const w = Dv.whisper, a = Math.min(1, w.t * 1.5);
      UI.text(w.name + ': “' + w.text + '”', 640, 520, { size: 17, align: 'center', fam: UI.FONT_B, col: w.col, alpha: a, maxW: 900, glow: w.col, glowR: 8 });
    }
    // ---- salvamento automático ----
    const Sv = DL.Save;
    if (Sv.autoT > 0) {
      Sv.autoT -= dt;
      const a = Math.min(1, Sv.autoT * 2);
      UI.icon(S.icons.cristal || S.icons.ouro, 1040, 600, 1.4, a * (0.6 + 0.4 * Math.sin(UI.t * 10)));
      UI.text(Sv.autoMsg || 'Salvando...', 1070, 612, { size: 13, fam: UI.FONT_B, col: Sv.autoFail ? '#ff8a8a' : '#9ff3ff', alpha: a });
    }
    // dica inicial
    if (W.R.id === 1 && W.mode === 'field' && W.time < 14 && !W.cutscene) {
      const a = Math.min(1, (14 - W.time) / 2);
      UI.text(`Mover: A/D · Pular: Espaço · Atacar: ${I.label('attack')} · Forte: ${I.label('heavy')} · Esquiva: ${I.label('dodge')} · Bloquear: ${I.label('block')} · Magia: ${I.label('spell')} · Interagir: ${I.label('interact')}`, 640, 590, { size: 16, align: 'center', fam: UI.FONT_B, alpha: a, col: '#fff4d0' });
    }
  };
})();
