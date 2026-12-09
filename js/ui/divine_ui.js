/* =========================================================================
 * Interface da expansão:
 * - Panteão: escolha permanente do deus (e padroeiro secundário na NJ+).
 * - Aba "Divindade" do menu do herói: relação, grau, missão, provações e
 *   árvore de evolução (Poder, Domínio, Essência).
 * - Forja (melhorar, desmontar, fabricar) e Mercador de equipamentos.
 * - Tela de morte com estatísticas da luta, tentar de novo e carregar.
 * - Resultado de provações e de chefes secretos.
 * ========================================================================= */
(function () {
  const U = DL.U, UI = DL.UI, I = DL.Input, S = DL.Sprites;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const G = () => DL.Game;
  const Ov = DL.Overlays;
  const DUI = (DL.DivineUI = {});

  function dim(a = 0.65) { UI.ctx.fillStyle = 'rgba(6,3,8,' + a + ')'; UI.ctx.fillRect(0, 0, 1280, 720); }
  function sprite(c, img, ax, ay, x, y, s, flip) {
    c.imageSmoothingEnabled = false;
    c.save(); c.translate(Math.round(x), Math.round(y)); if (flip) c.scale(-1, 1);
    c.drawImage(img, -ax * s, -ay * s, img.width * s, img.height * s);
    c.restore();
  }
  function godSprite(c, id, x, y, s, pose = 'idle') {
    if (DL.GodArt) return DL.GodArt.drawUI(c, id, x, y, s * 0.95, pose);
    const set = S.mob('deus_' + id);
    sprite(c, S.mobFrame('deus_' + id, pose, UI.t, 4), set.ax, set.ay, x, y, s, false);
  }
  const fmtT = (t) => { t = Math.floor(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  DUI.fmtT = fmtT;

  // =====================================================================
  //  Panteão: escolha do deus
  // =====================================================================
  Ov.pantheon = {
    enter(o) {
      this.sel = 0; this.t = 0; this.secondary = !!o.secondary; this.exclude = o.exclude || null; this.allow = o.allow || null; this.onDone = o.onDone;
      DL.Audio.music('temple_zeus');
      A('divine', 0.6);
    },
    rect(i) { return { x: 90 + (i % 5) * 222, y: 150 + Math.floor(i / 5) * 214, w: 210, h: 200 }; },
    update(dt) {
      this.t += dt;
      const n = DL.GOD_ORDER.length;
      if (I.pressed('left')) { this.sel = (this.sel + n - 1) % n; A('menu'); }
      if (I.pressed('right')) { this.sel = (this.sel + 1) % n; A('menu'); }
      if (I.pressed('up') || I.pressed('down')) { this.sel = (this.sel + 5) % n; A('menu'); }
      let go = I.pressed('confirm');
      if (I.mouse.moved || I.mouse.clicked) DL.GOD_ORDER.forEach((id, i) => { const r = this.rect(i); if (UI.hit(r.x, r.y, r.w, r.h)) { if (I.mouse.clicked && this.sel === i) go = true; if (this.sel !== i) { this.sel = i; A('menu'); } } });
      if (I.pressed('back') && this.secondary) { I.consumeAll(); G().popOverlay(this); if (this.onDone) this.onDone(null); return; }
      if (!go || this.t < 0.6) return;
      I.consumeAll();
      const id = DL.GOD_ORDER[this.sel], Gd = DL.GODS[id];
      if (id === this.exclude || (this.allow && !this.allow.includes(id))) { A('error'); return; }
      const msg = this.secondary
        ? 'Tornar ' + Gd.name + ' seu padroeiro secundário? Ele concede metade da bênção passiva.'
        : 'Aceitar a herança de ' + Gd.name + ', ' + Gd.title + '? A escolha é PERMANENTE nesta jornada.';
      G().confirm(msg, () => {
        G().popOverlay(this);
        if (this.secondary) { if (this.onDone) this.onDone(id); return; }
        DL.Divine.choose(id);
        DUI.afterChoice(id);
      });
    },
    draw() {
      const c = UI.ctx;
      dim(0.82);
      UI.text(this.secondary ? 'Escolha um padroeiro secundário' : 'O PANTEÃO OBSERVA', 640, 70, { size: 44, align: 'center', col: '#5af0ff', glow: '#5af0ff' });
      UI.text(this.secondary ? 'Sua nova jornada pode ser abençoada por dois deuses.' : 'Sua vitória chamou a atenção dos deuses. Um deles oferece sua herança.', 640, 112, { size: 18, align: 'center', fam: UI.FONT_B, col: '#f4ead0' });
      DL.GOD_ORDER.forEach((id, i) => {
        const r = this.rect(i), Gd = DL.GODS[id], sel = i === this.sel, off = id === this.exclude || (this.allow && !this.allow.includes(id));
        c.fillStyle = sel ? U.rgba(Gd.color, 0.18) : 'rgba(0,0,0,0.45)'; c.fillRect(r.x, r.y, r.w, r.h);
        c.strokeStyle = sel ? Gd.color : UI.GOLD2; c.lineWidth = sel ? 3 : 1.5; c.strokeRect(r.x, r.y, r.w, r.h);
        if (sel) { c.shadowColor = Gd.color; c.shadowBlur = 24; c.strokeRect(r.x, r.y, r.w, r.h); c.shadowBlur = 0; }
        if (off) c.globalAlpha = 0.3;
        godSprite(c, id, r.x + r.w / 2, r.y + 150, 2.2, sel ? 'cast' : 'idle');
        UI.text(Gd.name, r.x + r.w / 2, r.y + 170, { size: 20, align: 'center', col: Gd.color });
        UI.text(Gd.title, r.x + r.w / 2, r.y + 190, { size: 11, align: 'center', fam: UI.FONT_B, col: '#c8b8a0', maxW: r.w - 10 });
        c.globalAlpha = 1;
      });
      const id = DL.GOD_ORDER[this.sel], Gd = DL.GODS[id];
      const y = 588;
      UI.panel(90, y - 14, 1100, 128, { alpha: 0.9 });
      UI.para(Gd.desc, 110, y + 4, 520, { size: 14, col: '#f4ead0' });
      UI.text('Bênção — ' + Gd.passive.name, 110, y + 62, { size: 15, col: Gd.color });
      UI.para(Gd.passive.desc, 110, y + 74, 520, { size: 13, col: '#d8c8a8' });
      UI.text('Poderes divinos (3, até 5 com o Grau Divino)', 650, y + 8, { size: 15, col: Gd.color });
      (Gd.powers || [Gd.power]).forEach((pw, i) => UI.text((DL.Divine.slotLabel ? DL.Divine.slotLabel(i) : I.label('divine')) + ' · ' + pw.name + (DL.Divine.SLOTS && DL.Divine.SLOTS[i].unlock > 1 ? ' (Grau ' + DL.Divine.SLOTS[i].unlock + ')' : ''), 650 + (i % 2) * 265, y + 28 + Math.floor(i / 2) * 18, { size: 13, fam: UI.FONT_B, col: i < 3 ? '#f4ead0' : '#b8a8c8', maxW: 260 }));
      UI.text('Arma sagrada: ' + Gd.item.name + ' · Abre: ' + DL.BARRIERS[Gd.key].name, 650, y + 86, { size: 13, fam: UI.FONT_B, col: '#5af0ff', maxW: 530 });
      UI.text('[' + I.label('confirm') + '] Escolher', 1170, y + 104, { size: 14, align: 'right', fam: UI.FONT_B, col: UI.GOLD });
    },
  };

  /** Cena após a escolha: o deus aparece, explica o poder e o jogo salva. */
  DUI.afterChoice = function (id) {
    const Gd = DL.GODS[id], W = G().world;
    const lines = Gd.lines.choose.map((t) => ({ name: Gd.name, text: t, npc: 'deus_' + id, col: Gd.color }));
    lines.push({ name: Gd.name, text: 'Dou-lhe três dos meus poderes: use as teclas 1, 2 e 3 (no controle: ' + I.label('divine') + ', ↑+' + I.label('divine') + ' e ↓+' + I.label('divine') + '). A energia divina enche ao lutar, bloquear e esquivar com perfeição.', npc: 'deus_' + id, col: Gd.color });
    lines.push({ name: Gd.name, text: 'No Grau Divino 2 desperta o poder da tecla 4, e no Grau 3 o meu poder supremo, na tecla 5. Segure ' + I.label('divine') + ' com a energia cheia para a Ascensão.', npc: 'deus_' + id, col: Gd.color });
    lines.push({ name: Gd.name, text: 'Barreiras do tipo "' + DL.BARRIERS[Gd.key].name + '" se abrirão diante do meu poder. Supere minhas provações nos santuários para evoluir.', npc: 'deus_' + id, col: Gd.color });
    if (W) {
      W.player.divE = 60;
      W.player.refresh();
      FX_flash(Gd.color);
      DL.Divine.appear(W, lines, () => {
        W.banner = { title: 'Herdeiro de ' + Gd.name, sub: Gd.title, t: 3, col: Gd.color };
        if (W.R) DL.Audio.music(W.mode === 'boss' ? 'victory' : W.R.music);
      });
    } else G().dialog(lines);
  };
  function FX_flash(col) { DL.FX.flash(col, 0.4); DL.FX.shake(4, 0.4); A('fanfare', 0.8); }

  // =====================================================================
  //  Aba "Divindade"
  // =====================================================================
  const flatNodes = (path) => { const out = []; path.tiers.forEach((t, ti) => t.forEach((n) => out.push({ n, ti }))); return out; };
  const nodeRect = (c, r) => ({ x: 560 + c * 214, y: 128 + r * 96, w: 200, h: 84 });
  DUI.update = function () {
    if (!this.dv) this.dv = { c: 0, r: 0 };
    const s = DL.Divine.state();
    if (!s) {
      if (DL.Divine.needsChoice() && (I.pressed('confirm') || I.mouse.clicked)) { I.consumeAll(); G().pushOverlay('pantheon', {}); }
      return;
    }
    const d = this.dv;
    if (I.pressed('left')) { d.c = (d.c + 2) % 3; A('menu'); }
    if (I.pressed('right')) { d.c = (d.c + 1) % 3; A('menu'); }
    if (I.pressed('up')) { d.r = (d.r + 4) % 5; A('menu'); }
    if (I.pressed('down')) { d.r = (d.r + 1) % 5; A('menu'); }
    let go = I.pressed('confirm');
    if (I.mouse.clicked) for (let c = 0; c < 3; c++) for (let r = 0; r < 5; r++) { const R = nodeRect(c, r); if (UI.hit(R.x, R.y, R.w, R.h)) { if (d.c === c && d.r === r) go = true; d.c = c; d.r = r; } }
    if (go) {
      I.consumeAll();
      const nd = flatNodes(DL.DIVINE_TREE[d.c])[d.r].n;
      const why = DL.Divine.cantLearn(nd.id);
      if (!why) { DL.Divine.learn(nd.id); A('divine', 0.7); if (G().world) G().world.player.refresh(); }
      else { A('error'); UI.toast(why, '#ff6a6a'); }
    }
  };
  DUI.draw = function () {
    const c = UI.ctx, s = DL.Divine.state();
    if (!s) {
      UI.text('Nenhuma herança divina', 640, 260, { size: 34, align: 'center', col: '#5af0ff' });
      UI.para(DL.Divine.needsChoice() ? 'Os deuses aguardam sua decisão. [' + I.label('confirm') + '] para abrir o Panteão.' : 'Derrote o primeiro grande inimigo de Eldoria (o chefe da Vila de Aurora) para chamar a atenção do Panteão.', 340, 300, 600, { size: 19, align: 'center' });
      return;
    }
    const Gd = DL.GODS[s.god];
    // painel do deus
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(84, 118, 450, 560);
    godSprite(c, s.god, 170, 300, 3.2);
    UI.text(Gd.name, 260, 150, { size: 30, col: Gd.color, glow: Gd.color });
    UI.text(Gd.title, 260, 178, { size: 13, fam: UI.FONT_B, col: '#c8b8a0', maxW: 260 });
    UI.text('Grau Divino ' + s.rank + ' / 5', 260, 206, { size: 17, col: '#fff4d0' });
    UI.text('Pontos divinos: ' + s.pts, 260, 232, { size: 17, col: s.pts ? '#5af0ff' : '#8a7a6a' });
    if (s.secondary) UI.text('Padroeiro secundário: ' + DL.GODS[s.secondary].name, 260, 256, { size: 13, fam: UI.FONT_B, col: DL.GODS[s.secondary].color });
    UI.text('Relação', 104, 330, { size: 15, col: UI.GOLD });
    UI.bar(104, 344, 410, 12, s.favor, 120, Gd.color);
    for (const R of DL.Divine.FAVOR_REWARDS) { const x = 104 + 410 * R.at / 120; c.fillStyle = s.rewards.includes(R.id) ? '#ffd23f' : '#5a4a50'; c.fillRect(x - 2, 340, 4, 20); }
    const nextR = DL.Divine.FAVOR_REWARDS.find((R) => !s.rewards.includes(R.id));
    UI.text(nextR ? 'Próxima dádiva (' + nextR.at + '): ' + nextR.text : 'Devoção máxima alcançada', 104, 372, { size: 12, fam: UI.FONT_B, col: '#c8b8a0', maxW: 420 });
    UI.text('Poderes', 104, 400, { size: 15, col: Gd.color });
    (Gd.powers || [Gd.power]).forEach((pw, i) => {
      const open = !DL.Divine.slotUnlocked || DL.Divine.slotUnlocked(i);
      UI.text((DL.Divine.slotLabel ? DL.Divine.slotLabel(i) : I.label('divine')) + '  ' + pw.name + (open ? '' : ' — Grau ' + DL.Divine.SLOTS[i].unlock), 104, 418 + i * 15, { size: 12, fam: UI.FONT_B, col: open ? '#f4ead0' : '#6a5a64', maxW: 420 });
    });
    UI.text('Ascensão: ' + Gd.ascend.name + (s.rank >= 2 ? ' [segurar ' + I.label('divine') + ']' : ' (Grau 2)'), 104, 500, { size: 14, col: s.rank >= 2 ? '#fff4d0' : '#7a6a70' });
    UI.para(Gd.ascend.desc, 104, 512, 420, { size: 11, col: '#d8c8a8' });
    const m = s.mission;
    UI.text('Missão divina', 104, 548, { size: 15, col: UI.GOLD });
    UI.text(m ? (m.done ? '✓ Concluída — aguarde a próxima' : m.text + ' (' + m.prog + '/' + m.n + ')') : '—', 104, 568, { size: 14, fam: UI.FONT_B, col: '#f4ead0', maxW: 420 });
    const nt = DL.Divine.nextTrial();
    UI.text('Provação', 104, 596, { size: 15, col: UI.GOLD });
    UI.text(nt ? DL.TRIAL_KINDS[nt.kind].name + (nt.why ? ' — ' + nt.why : ' — disponível nos santuários') : 'Todas as provações superadas', 104, 618, { size: 13, fam: UI.FONT_B, col: nt && !nt.why ? '#7affb0' : '#c8b8a0', maxW: 420 });
    UI.text('Provações: ' + s.trials.map((t) => (t ? '◆' : '◇')).join(' '), 104, 650, { size: 15, col: Gd.color });
    // árvore
    DL.DIVINE_TREE.forEach((path, ci) => {
      const x0 = nodeRect(ci, 0).x;
      UI.text(path.name, x0 + 100, 112, { size: 17, align: 'center', col: path.color });
      flatNodes(path).forEach(({ n, ti }, ri) => {
        const R = nodeRect(ci, ri), rank = s.nodes[n.id] || 0, sel = this.dv && this.dv.c === ci && this.dv.r === ri;
        const why = DL.Divine.cantLearn(n.id);
        c.fillStyle = rank ? U.rgba(path.color, 0.22) : '#16101a'; c.fillRect(R.x, R.y, R.w, R.h);
        c.strokeStyle = sel ? '#fff4d0' : rank ? path.color : '#4a3a44'; c.lineWidth = sel ? 3 : 1.5; c.strokeRect(R.x, R.y, R.w, R.h);
        UI.text(n.name, R.x + 8, R.y + 18, { size: 14, col: rank ? '#fff4d0' : why && why !== 'Sem pontos divinos' ? '#7a6a70' : '#d8c8a8', maxW: R.w - 50 });
        UI.text(rank + '/' + n.max, R.x + R.w - 8, R.y + 18, { size: 14, align: 'right', col: path.color });
        UI.text('Grau ' + (ti + 1) + (n.excl ? ' · exclusivo' : ''), R.x + 8, R.y + 70, { size: 11, fam: UI.FONT_B, col: s.rank > ti ? '#8a7a6a' : '#ff6a6a' });
      });
    });
    const d = this.dv || { c: 0, r: 0 };
    const nd = flatNodes(DL.DIVINE_TREE[d.c])[d.r].n, why = DL.Divine.cantLearn(nd.id);
    UI.text(nd.name, 560, 618, { size: 17, col: UI.GOLD });
    UI.para(nd.desc + (why ? '  — ' + why : '  — [' + I.label('confirm') + '] desbloquear'), 560, 630, 630, { size: 13, col: why ? '#c8b8a0' : '#7affb0' });
  };

  /** Entrada do santuário: provações. */
  DUI.shrineEntry = function () {
    const s = DL.Divine.state();
    if (!s) return { label: 'Altar do Panteão', disabled: !DL.Divine.needsChoice(), desc: DL.Divine.needsChoice() ? 'Os deuses aguardam sua escolha.' : 'Derrote um chefe para chamar a atenção dos deuses.', action: () => G().pushOverlay('pantheon', {}) };
    const nt = DL.Divine.nextTrial(), Gd = DL.GODS[s.god];
    const W = G().world;
    const ok = nt && !nt.why && W && W.mode === 'field' && !W.trial;
    return {
      label: nt ? 'Provação de ' + Gd.name : 'Altar de ' + Gd.name,
      disabled: !ok,
      desc: !nt ? 'Todas as provações superadas.' : nt.why ? 'Bloqueada: ' + nt.why : DL.TRIAL_KINDS[nt.kind].name + ' — vence para subir de Grau Divino.',
      action: () => { G().closeOverlays(); DL.Trials.start(W, nt.idx, nt.kind); },
    };
  };

  // =====================================================================
  //  Forja
  // =====================================================================
  const MODES = ['Melhorar', 'Desmontar', 'Fabricar'];
  Ov.forge = {
    enter() { this.mode = 0; this.sel = 0; this.rtype = 0; this.msg = null; A('forge', 0.6); },
    list() {
      const p = DL.profile, h = DL.Prog.hero(), out = [];
      if (this.mode !== 1) for (const sl of DL.SLOTS) if (h.equip[sl.id]) out.push({ it: h.equip[sl.id], eq: true });
      for (const it of p.inv) out.push({ it, eq: false });
      return out;
    },
    discount() { return DL.Divine && DL.Divine.godId() === 'hefesto' ? 0.75 : 1; },
    update() {
      if (I.pressed('back')) { I.consumeAll(); A('back'); G().popOverlay(this); if (G().world) G().world.player.refresh(); return; }
      if (I.pressed('tabPrev')) { this.mode = (this.mode + 2) % 3; this.sel = 0; A('menu'); }
      if (I.pressed('tabNext')) { this.mode = (this.mode + 1) % 3; this.sel = 0; A('menu'); }
      if (I.mouse.clicked) MODES.forEach((m, i) => { if (UI.hit(120 + i * 210, 120, 200, 40)) { this.mode = i; this.sel = 0; A('menu'); I.mouse.clicked = false; } });
      const n = this.mode === 2 ? DL.RECIPES.length : this.list().length;
      if (n && I.pressed('up')) { this.sel = (this.sel + n - 1) % n; A('menu'); }
      if (n && I.pressed('down')) { this.sel = (this.sel + 1) % n; A('menu'); }
      if (this.mode === 2 && (I.pressed('left') || I.pressed('right'))) { const T = DL.SLOTS.length; this.rtype = (this.rtype + (I.pressed('left') ? T - 1 : 1)) % T; A('menu'); }
      this.sel = Math.min(this.sel, Math.max(0, n - 1));
      let go = I.pressed('confirm');
      if (I.mouse.clicked) for (let i = 0; i < Math.min(n, 11); i++) if (UI.hit(120, 180 + i * 42, 600, 38)) { if (this.sel === i + this.off()) go = true; this.sel = i + this.off(); }
      if (go) { I.consumeAll(); this.act(); }
    },
    off() { return Math.max(0, this.sel - 10); },
    act() {
      const p = DL.profile;
      if (this.mode === 2) {
        const R = DL.RECIPES[this.sel], k = this.discount();
        const gold = Math.round(R.gold * k), frag = Math.round(R.frag * k);
        if (p.gold < gold || p.mats.frag < frag || p.mats.ess < R.ess) { A('error'); UI.toast('Materiais insuficientes', '#ff6a6a'); return; }
        if (p.inv.length >= DL.Prog.INV_MAX) { A('error'); UI.toast('Inventário cheio', '#ff6a6a'); return; }
        p.gold -= gold; p.mats.frag -= frag; p.mats.ess -= R.ess;
        const it = DL.makeItem({ lvl: DL.Prog.hero().lvl, rarity: R.rarity, type: DL.SLOTS[this.rtype].id, cls: p.active });
        DL.Prog.addItem(it);
        A('forge'); A('fanfare', 0.5);
        UI.toast('Forjou: ' + it.name, DL.RARITY[it.rarity].color);
        if (DL.Divine) DL.Divine.notify('forge');
        return;
      }
      const e = this.list()[this.sel];
      if (!e) { A('error'); return; }
      const it = e.it;
      if (this.mode === 0) {
        if ((it.up || 0) >= DL.MAX_UP) { A('error'); UI.toast('Nível máximo de melhoria', '#ff6a6a'); return; }
        const c = DL.upgradeCost(it), k = this.discount();
        const gold = Math.round(c.gold * k), frag = Math.round(c.frag * k);
        if (p.gold < gold || p.mats.frag < frag || p.mats.ess < c.ess) { A('error'); UI.toast('Materiais insuficientes', '#ff6a6a'); return; }
        p.gold -= gold; p.mats.frag -= frag; p.mats.ess -= c.ess;
        DL.upgradeItem(it);
        A('forge');
        UI.toast(DL.itemLabel(it) + '!', DL.RARITY[it.rarity].color);
        if (DL.Divine && it.up >= 3) DL.Divine.notify('forge');
      } else {
        if (it.divine) { A('error'); UI.toast('Uma arma sagrada não pode ser desmontada.', '#ff6a6a'); return; }
        const v = DL.salvageValue(it);
        const i = p.inv.indexOf(it);
        if (i < 0) return;
        p.inv.splice(i, 1);
        p.mats.frag += v.frag; p.mats.ess += v.ess;
        A('break');
        UI.toast('Desmontou ' + it.name + ': +' + v.frag + ' fragmentos' + (v.ess ? ' +' + v.ess + ' essência' : ''), '#c6d0dc');
      }
      DL.Save.write();
    },
    draw() {
      const c = UI.ctx, p = DL.profile;
      dim(0.72);
      UI.panel(90, 50, 1100, 640, { title: 'Forja' });
      MODES.forEach((m, i) => {
        const x = 120 + i * 210, sel = i === this.mode;
        c.fillStyle = sel ? '#5a2a10' : '#24181e'; c.fillRect(x, 120, 200, 40);
        c.strokeStyle = sel ? '#ff8a3a' : UI.GOLD2; c.lineWidth = 2; c.strokeRect(x, 120, 200, 40);
        UI.text(m, x + 100, 141, { size: 18, align: 'center', col: sel ? '#fff4d0' : '#a89880' });
      });
      UI.icon(S.icons.fragmento, 790, 124, 2); UI.text(String(p.mats.frag), 830, 141, { size: 18, fam: UI.FONT_B, col: '#c6d0dc' });
      UI.icon(S.icons.essencia, 900, 124, 2); UI.text(String(p.mats.ess), 940, 141, { size: 18, fam: UI.FONT_B, col: '#5af0ff' });
      UI.icon(S.icons.ouro, 1010, 124, 2); UI.text(U.fmt(p.gold), 1050, 141, { size: 18, fam: UI.FONT_B, col: '#ffd23f' });
      const k = this.discount();
      if (this.mode === 2) {
        UI.text('Tipo: ◄ ' + DL.SLOTS[this.rtype].name + ' ►', 120, 196, { size: 17, col: UI.GOLD });
        DL.RECIPES.forEach((R, i) => {
          const y = 220 + i * 60, sel = i === this.sel;
          UI.button(120, y, 600, 50, '', sel, false);
          UI.text('Forjar ' + DL.SLOTS[this.rtype].name + ' ' + DL.RARITY[R.rarity].name, 140, y + 25, { size: 18, col: DL.RARITY[R.rarity].color });
          UI.text(Math.round(R.frag * k) + ' frag · ' + Math.round(R.gold * k) + ' ouro' + (R.ess ? ' · ' + R.ess + ' ess' : ''), 700, y + 25, { size: 14, align: 'right', fam: UI.FONT_B, col: '#d8c8a8' });
        });
        UI.para('A forja cria um equipamento do nível do herói, com a raridade escolhida. Fragmentos caem de inimigos e baús, ou vêm de equipamentos desmontados. Essências divinas vêm de chefes, missões divinas e provações.', 760, 200, 400, { size: 15 });
      } else {
        const L = this.list(), off = this.off();
        if (!L.length) UI.text('Nada para ' + (this.mode ? 'desmontar' : 'melhorar') + '.', 140, 200, { size: 17, fam: UI.FONT_B, col: '#8a7a6a' });
        L.slice(off, off + 11).forEach((e, j) => {
          const i = j + off, y = 180 + j * 42, sel = i === this.sel, R = DL.RARITY[e.it.rarity];
          c.fillStyle = sel ? 'rgba(255,138,58,0.18)' : 'rgba(0,0,0,0.25)'; c.fillRect(120, y, 600, 38);
          if (sel) { c.strokeStyle = '#ff8a3a'; c.lineWidth = 2; c.strokeRect(120, y, 600, 38); }
          UI.icon(S.icons[e.it.icon], 126, y + 3, 2);
          UI.text((e.eq ? '[E] ' : '') + DL.itemLabel(e.it), 166, y + 19, { size: 16, col: R.color, maxW: 400 });
          UI.text(R.name + ' · Nv ' + e.it.lvl, 710, y + 19, { size: 13, align: 'right', fam: UI.FONT_B, col: '#a89880' });
        });
        const e = L[this.sel];
        if (e) {
          const it = e.it, x = 760;
          UI.text(DL.itemLabel(it), x, 200, { size: 20, col: DL.RARITY[it.rarity].color, maxW: 400 });
          let y = 232;
          for (const s in it.stats) { UI.text(DL.STAT_NAMES[s] || s, x, y, { size: 15, fam: UI.FONT_B }); UI.text(DL.fmtStat(s, it.stats[s]), x + 400, y, { size: 15, align: 'right', fam: UI.FONT_B, col: '#fff4d0' }); y += 24; }
          y += 16;
          if (this.mode === 0) {
            if ((it.up || 0) >= DL.MAX_UP) UI.text('Melhoria máxima (+' + DL.MAX_UP + ')', x, y, { size: 17, col: '#ffd23f' });
            else {
              const cst = DL.upgradeCost(it);
              UI.text('Melhorar para +' + ((it.up || 0) + 1) + ' (+8% nos atributos)', x, y, { size: 16, col: UI.GOLD }); y += 28;
              UI.text('Custo: ' + Math.round(cst.frag * k) + ' fragmentos · ' + Math.round(cst.gold * k) + ' ouro' + (cst.ess ? ' · ' + cst.ess + ' essência' : ''), x, y, { size: 15, fam: UI.FONT_B, col: '#d8c8a8', maxW: 410 });
              if (k < 1) UI.text('Desconto de Hefesto: 25%', x, y + 26, { size: 13, fam: UI.FONT_B, col: '#ff8a3a' });
            }
          } else {
            const v = DL.salvageValue(it);
            UI.text(it.divine ? 'Armas sagradas não podem ser desmontadas.' : 'Rende ' + v.frag + ' fragmentos' + (v.ess ? ' e ' + v.ess + ' essência' : ''), x, y, { size: 16, col: it.divine ? '#ff6a6a' : '#c6d0dc' });
          }
        }
      }
      UI.text('[Q/E] Modo · [' + I.label('confirm') + '] Confirmar · [Esc] Voltar', 640, 668, { size: 15, align: 'center', fam: UI.FONT_B, col: '#d8c8a8' });
    },
  };

  // =====================================================================
  //  Mercador de equipamentos (também usado pelo mercador misterioso)
  // =====================================================================
  Ov.merchant = {
    enter(o = {}) {
      this.sel = 0;
      this.title = o.title || 'Mercador de Equipamentos';
      this.mystery = !!o.mystery;
      const lvl = DL.Prog.hero().lvl;
      this.stock = o.stock || DL.shopStock(lvl, 7, this.mystery ? 2.2 : 0.6);
      if (this.mystery) for (const it of this.stock) it.price = Math.round(it.price * 1.35);
    },
    update() {
      const n = this.stock.length + 1;
      if (I.pressed('up')) { this.sel = (this.sel + n - 1) % n; A('menu'); }
      if (I.pressed('down')) { this.sel = (this.sel + 1) % n; A('menu'); }
      let go = I.pressed('confirm');
      if (I.mouse.clicked) for (let i = 0; i < n; i++) if (UI.hit(120, 170 + i * 56, 600, 50)) { if (this.sel === i) go = true; this.sel = i; }
      if (I.pressed('back')) { I.consumeAll(); A('back'); G().popOverlay(this); return; }
      if (!go) return;
      I.consumeAll();
      if (this.sel === this.stock.length) { G().popOverlay(this); return; }
      const it = this.stock[this.sel], p = DL.profile;
      if (!it) return;
      if (p.gold < it.price) { A('error'); UI.toast('Ouro insuficiente', '#ff6a6a'); return; }
      if (!DL.Prog.addItem(it)) { A('error'); UI.toast('Inventário cheio', '#ff6a6a'); return; }
      p.gold -= it.price;
      this.stock.splice(this.sel, 1);
      A('coin');
      UI.toast('Comprou ' + it.name, DL.RARITY[it.rarity].color);
    },
    draw() {
      const c = UI.ctx;
      dim(0.7);
      UI.panel(90, 60, 1100, 620, { title: this.title });
      UI.icon(S.icons.ouro, 900, 110, 2); UI.text(U.fmt(DL.profile.gold) + ' ouro', 940, 127, { size: 18, fam: UI.FONT_B, col: '#ffd23f' });
      this.stock.forEach((it, i) => {
        const y = 170 + i * 56, sel = i === this.sel, R = DL.RARITY[it.rarity];
        c.fillStyle = sel ? 'rgba(230,180,80,0.15)' : 'rgba(0,0,0,0.25)'; c.fillRect(120, y, 600, 50);
        if (sel) { c.strokeStyle = UI.GOLD; c.lineWidth = 2; c.strokeRect(120, y, 600, 50); }
        UI.icon(S.icons[it.icon], 128, y + 9, 2);
        UI.text(it.name, 170, y + 18, { size: 16, col: R.color, maxW: 380 });
        UI.text(R.name + ' · ' + DL.SLOTS.find((s) => s.id === it.type).name + (it.cls ? ' · ' + DL.HEROES[it.cls].name : ''), 170, y + 38, { size: 12, fam: UI.FONT_B, col: '#a89880' });
        UI.text(it.price + ' ouro', 710, y + 25, { size: 16, align: 'right', fam: UI.FONT_B, col: DL.profile.gold >= it.price ? '#ffd23f' : '#ff6a6a' });
      });
      const by = 170 + this.stock.length * 56;
      UI.button(120, by, 600, 44, 'Sair', this.sel === this.stock.length, false);
      const it = this.stock[this.sel];
      if (it) {
        const hm = DL.Overlays.heromenu;
        const cur = DL.Prog.hero().equip[it.type];
        hm.drawItemTip(it, 760, 180, 400, DL.Prog.canEquip(DL.profile.active, it) ? cur || null : undefined);
      }
    },
  };

  // =====================================================================
  //  Tela de morte
  // =====================================================================
  Ov.gameover = {
    enter() {
      this.t = 0;
      DL.Audio.music(null);
      A('enemyDie');
      const W = G().world;
      this.stats = W ? Object.assign({ time: W.time }, W.stats) : null;
      this.style = W && DL.Style ? DL.Style.state(W) : null;
      this.region = W ? W.R.name + (W.mode === 'boss' ? ' — ' + DL.BOSSES[W.R.boss].name : W.mode === 'secret' ? ' — Desafio secreto' : '') : '';
      this.god = DL.Divine && DL.Divine.god();
      const saved = DL.Save.summary();
      this.menu = new UI.ListMenu([
        { label: 'Tentar novamente', desc: 'Volta ao último santuário. Seu progresso salvo é mantido (perde 10% do ouro).', action: () => G().respawn() },
        { label: 'Carregar último salvamento', disabled: !saved, desc: saved ? 'Salvo em ' + saved.region + ' · ' + saved.hero + ' Nv ' + saved.lvl : 'Nenhum salvamento.', action: () => { G().closeOverlays(); G().continueGame(); } },
        { label: 'Mapa do mundo', action: () => { G().closeOverlays(); G().toWorldMap(); } },
        { label: 'Tela de título', action: () => { DL.Save.write(); G().closeOverlays(); G().setScreen('title'); } },
      ], { x: 900, y: 360, w: 440, h: 46, gap: 12 });
    },
    update(dt) { this.t += dt; if (this.t > 1) this.menu.update(); },
    draw() {
      const c = UI.ctx, a = Math.min(1, this.t);
      c.fillStyle = 'rgba(30,0,4,' + 0.78 * a + ')'; c.fillRect(0, 0, 1280, 720);
      UI.text('VOCÊ CAIU', 640, 110, { size: 76, align: 'center', col: '#ff4a3a', glow: '#ff0000', alpha: a, lw: 8 });
      UI.text(this.region, 640, 168, { size: 20, align: 'center', fam: UI.FONT_B, col: '#f4ead0', alpha: a });
      if (this.god) UI.text('"' + this.god.lines.hurt + '" — ' + this.god.name, 640, 202, { size: 17, align: 'center', fam: UI.FONT_B, col: this.god.color, alpha: a, maxW: 1100 });
      if (this.stats && this.t > 0.5) {
        const s = this.stats, st = this.style;
        UI.panel(120, 250, 520, 400, { title: 'Relatório da batalha', alpha: 0.9 });
        const rows = [
          ['Tempo de combate', fmtT(s.time)], ['Dano causado', U.fmt(Math.round(s.dealt))], ['Dano recebido', U.fmt(Math.round(s.taken))],
          ['Inimigos derrotados', s.kills], ['Bloqueios perfeitos', s.parries], ['Esquivas perfeitas', s.perfect || 0], ['Execuções', s.executions || 0],
          ['Maior combo', st ? st.best : 0], ['Melhor ranking', st ? DL.Style.RANKS[st.bestRank].n : '—'],
        ];
        rows.forEach(([n, v], i) => {
          UI.text(n, 150, 312 + i * 36, { size: 17, fam: UI.FONT_B });
          UI.text(String(v), 610, 312 + i * 36, { size: 17, align: 'right', fam: UI.FONT_B, col: '#fff4d0' });
        });
      }
      if (this.t > 1) this.menu.draw();
    },
  };

  // =====================================================================
  //  Resultado (provação, chefe secreto, evento)
  // =====================================================================
  Ov.results = {
    pauses: true,
    enter(o) { this.o = o; this.t = 0; A(o.win ? 'fanfare' : 'error'); },
    update(dt) {
      this.t += dt;
      if (this.t > 0.6 && (I.pressed('confirm') || I.pressed('back') || I.mouse.clicked)) { I.consumeAll(); G().popOverlay(this); if (this.o.cb) this.o.cb(); }
    },
    draw() {
      const o = this.o;
      dim(0.6);
      UI.panel(340, 170, 600, 380, { title: o.title });
      UI.text(o.win ? 'VITÓRIA' : 'FRACASSO', 640, 250, { size: 48, align: 'center', col: o.win ? '#ffd23f' : '#ff6a6a', glow: o.win ? '#ffb02a' : '#ff0000' });
      (o.rows || []).forEach(([n, v], i) => {
        UI.text(n, 390, 310 + i * 32, { size: 17, fam: UI.FONT_B });
        UI.text(String(v), 890, 310 + i * 32, { size: 17, align: 'right', fam: UI.FONT_B, col: '#fff4d0' });
      });
      if (this.t > 0.6) UI.text('[' + I.label('confirm') + '] Continuar', 640, 520, { size: 16, align: 'center', fam: UI.FONT_B, col: UI.GOLD });
    },
  };

  // =====================================================================
  //  Diálogo com escolhas
  // =====================================================================
  /** G.choice(texto, [{label, desc, action}], speaker) */
  DL.Game.choice = function (text, options, sp = {}) { G().pushOverlay('choice', { text, options, sp }); };
  Ov.choice = {
    enter(o) {
      this.o = o;
      this.menu = new UI.ListMenu(o.options.map((op) => ({ label: op.label, desc: op.desc, action: () => { G().popOverlay(this); op.action(); } })), { x: 640, y: 380, w: 760, h: 46, gap: 10, size: 18 });
    },
    update() { this.menu.update(); },
    draw() {
      const c = UI.ctx, sp = this.o.sp || {};
      dim(0.5);
      UI.panel(200, 170, 880, 190 + this.o.options.length * 56, { title: sp.name || 'Escolha' });
      if (sp.npc) {
        const set = S.mob(sp.npc);
        c.save(); c.beginPath(); c.rect(230, 220, 110, 110); c.clip();
        c.fillStyle = '#0c080e'; c.fillRect(230, 220, 110, 110);
        sprite(c, S.mobFrame(sp.npc, 'idle', UI.t, 2), set.ax, set.ay, 285, 380, Math.min(4, 90 / set.h * 1.4), false);
        c.restore();
      }
      UI.para(this.o.text, sp.npc ? 360 : 240, 226, sp.npc ? 680 : 800, { size: 18 });
      this.menu.draw();
    },
  };

  // ---- configurações extras ----
  const baseRows = Ov.settings.rows;
  Ov.settings.rows = function () {
    const rows = baseRows.call(this), s = DL.settings;
    const extra = [
      { label: 'Qualidade gráfica', val: ['Baixa', 'Média', 'Alta'][s.quality], adj: (d) => { s.quality = (s.quality + (d < 0 ? 2 : 1)) % 3; } },
      { label: 'Efeitos cinematográficos', val: s.cinematic ? 'Ligado' : 'Desligado', adj: () => { s.cinematic = !s.cinematic; } },
      { label: 'Clima dinâmico', val: s.weather ? 'Ligado' : 'Desligado', adj: () => { s.weather = !s.weather; } },
      { label: 'Assistência de mira', val: Math.round(s.aim * 100) + '%', adj: (d) => { s.aim = U.clamp(Math.round((s.aim + d * 0.1) * 10) / 10, 0, 1); } },
    ];
    rows.splice(5, 0, ...extra);
    return rows;
  };

  // =====================================================================
  //  Nova Jornada+ (New Game Plus)
  // =====================================================================
  const NGP = (DL.NGP = {});
  NGP.can = () => !!(DL.profile && DL.profile.finished);
  /** Deuses dominados em campanhas anteriores (podem ser padroeiros secundários). */
  NGP.legacyGods = (p) => [...new Set(((p || DL.profile).legacy || []).map((l) => l.god).filter(Boolean))];
  NGP.build = function (old) {
    const p = DL.Prog.newProfile(old.active);
    const keep = ['heroes', 'inv', 'gold', 'mats', 'potions', 'secretBosses', 'eventsSeen'];
    for (const k of keep) p[k] = JSON.parse(JSON.stringify(old[k]));
    p.ngp = (old.ngp || 0) + 1;
    p.legacy = (old.legacy || []).concat([{ god: old.divine ? old.divine.god : null, ngp: old.ngp || 0, time: old.stats.time, hero: old.active, at: Date.now() }]);
    p.titles = (old.titles || []).slice();
    const title = p.ngp === 1 ? 'Lenda de Eldoria' : 'Lenda de Eldoria ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][Math.min(7, p.ngp)];
    if (!p.titles.includes(title)) p.titles.push(title);
    p.stats = Object.assign({}, old.stats, { deaths: old.stats.deaths });
    p.story = {};
    // recompensa exclusiva: relíquia do legado (ascendida) para o herói ativo
    const lvl = p.heroes[p.active].lvl;
    const rel = DL.makeItem({ lvl: lvl + 2, rarity: 5, type: 'runa' });
    DL.ascendItem(rel);
    rel.name = 'Relíquia do Legado ' + p.ngp;
    for (const k in rel.stats) rel.stats[k] = typeof rel.stats[k] === 'number' ? rel.stats[k] * (1 + 0.15 * p.ngp) : rel.stats[k];
    DL.roundStats(rel);
    p.inv.push(rel);
    p.potions.elixir = (p.potions.elixir || 0) + 1;
    return p;
  };
  NGP.start = function () {
    const old = DL.profile;
    if (!NGP.can()) return;
    DL.Save.archive(JSON.parse(JSON.stringify(old)));
    DL.profile = NGP.build(old);
    DL.Save.write();
    const n = DL.profile.ngp;
    G().fade(() => {
      G().enterRegion(1);
      setTimeout(() => G().dialog([
        { name: 'Ancião Thalor', text: 'Você voltou... mas não é mais o mesmo. Sinto o eco de uma jornada que já terminou.', npc: 'anciao' },
        { name: 'Ancião Thalor', text: 'Maldrak renasceu mais forte, e seus generais aprenderam novos golpes. Os inimigos estão mais ferozes nesta Nova Jornada+' + n + '.', npc: 'anciao' },
        { name: 'Ancião Thalor', text: 'Os deuses voltarão a observá-lo após o primeiro chefe. Desta vez, você pode escolher outro patrono, e um deus que você já dominou poderá abençoá-lo também.', npc: 'anciao' },
        { name: 'Legado', text: 'Seus heróis, itens e títulos foram mantidos. Recebeu: Relíquia do Legado ' + n + ' e um Elixir. A campanha anterior foi guardada no arquivo.', col: '#ff8aff' },
      ]), 1200);
    });
  };
  NGP.confirm = function () {
    G().confirm('Iniciar a Nova Jornada+? A campanha concluída fica guardada no arquivo; heróis, itens, títulos e materiais seguem com você.', () => NGP.start());
  };
  // após escolher o deus na NG+, oferece o padroeiro secundário entre os deuses já dominados
  const baseAfter = DUI.afterChoice;
  DUI.afterChoice = function (id) {
    const opts = NGP.legacyGods().filter((g) => g !== id);
    if (!DL.profile.ngp || !opts.length) return baseAfter(id);
    G().pushOverlay('pantheon', { secondary: true, exclude: id, allow: opts, onDone: (sid) => {
      if (sid) { DL.profile.divine.secondary = sid; DL.Save.write(); DL.UI.toast('Padroeiro secundário: ' + DL.GODS[sid].name, DL.GODS[sid].color); }
      baseAfter(id);
    } });
  };

  // ---- entradas no título e nos créditos ----
  const title = DL.Screens.title, baseEnter = title.enter;
  title.enter = function () {
    baseEnter.call(this);
    const sum = DL.Save.summary();
    if (sum && sum.finished) {
      const p = DL.Save.load();
      const items = this.menu.items;
      items.splice(2, 0, { label: 'Nova Jornada+', desc: 'Recomece com seus heróis contra inimigos mais fortes' + (sum.god ? ' · Último patrono: ' + sum.god : ''), action: () => { DL.profile = p; NGP.confirm(); } });
    }
    const arch = DL.Save.archived();
    if (arch.length) {
      const last = arch[arch.length - 1];
      const items = this.menu.items;
      const i = items.findIndex((x) => x.label === 'Créditos');
      items.splice(i, 0, { label: 'Lendas arquivadas', desc: arch.length + ' campanha(s) · última: ' + DL.HEROES[last.hero].name + ' Nv ' + last.lvl + (last.god ? ' · ' + DL.GODS[last.god].name : ''), action: () => G().pushOverlay('archive') });
    }
    // cabe na tela: compacta a lista quando há entradas extras
    const n = this.menu.items.length;
    if (n > 6) { this.menu.h = 40; this.menu.gap = 6; this.menu.y = Math.min(330, 680 - n * 46 - 30); }
  };
  const cred = DL.Screens.credits, baseCredDraw = cred.draw;
  cred.draw = function (dt) {
    baseCredDraw.call(this, dt);
    if (NGP.can()) UI.text('A Nova Jornada+ foi liberada no menu principal', 640, 676, { size: 15, align: 'center', fam: UI.FONT_B, col: '#ff8aff', alpha: 0.6 + 0.4 * Math.sin(UI.t * 3) });
  };
  DL.Overlays.archive = {
    pauses: true,
    enter() { this.list = DL.Save.archived().slice().reverse(); this.t = 0; },
    update() { this.t += 1 / 60; if (this.t > 0.2 && (I.pressed('back') || I.pressed('confirm') || I.mouse.clicked)) { I.consumeAll(); G().popOverlay(this); } },
    draw() {
      dim(0.85);
      UI.panel(240, 90, 800, 540);
      UI.text('Lendas arquivadas', 640, 130, { size: 34, align: 'center', col: UI.GOLD });
      this.list.forEach((a, i) => {
        const y = 190 + i * 70;
        const Gd = a.god && DL.GODS[a.god];
        UI.text((a.ngp ? 'Nova Jornada+' + a.ngp : 'Primeira jornada') + ' · ' + new Date(a.at).toLocaleDateString('pt-BR'), 280, y, { size: 18, col: '#fff4d0' });
        UI.text(DL.HEROES[a.hero].name + ' Nv ' + a.lvl + ' · ' + (Gd ? 'Herdeiro de ' + Gd.name : 'Sem patrono') + ' · ' + Math.floor((a.time || 0) / 60) + ' min', 280, y + 24, { size: 15, fam: UI.FONT_B, col: Gd ? Gd.color : '#c8b8a0' });
      });
      UI.text('[' + I.label('back') + '] voltar', 640, 600, { size: 14, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
    },
  };
})();
