/* =========================================================================
 * Interface: primitivas visuais com estética medieval (painéis de pedra e
 * ouro, barras, botões, textos), notificações e listas navegáveis.
 * Coordenadas virtuais 1280x720.
 * ========================================================================= */
(function () {
  const U = DL.U, I = DL.Input;
  const UI = (DL.UI = { ctx: null, toasts: [], t: 0 });
  UI.GOLD = '#e6b450';
  UI.GOLD2 = '#8a6420';
  UI.FONT_T = '"Cinzel", "Trajan Pro", Georgia, serif';
  UI.FONT_B = '"Georgia", "Palatino Linotype", serif';

  UI.font = (size, weight = '700', fam = UI.FONT_T) => { UI.ctx.font = `${weight} ${Math.round(size)}px ${fam}`; };
  /** Texto com sombra/contorno. o: {size, col, align, base, weight, fam, stroke, alpha, maxW, shadow} */
  UI.text = function (str, x, y, o = {}) {
    const c = UI.ctx;
    UI.font(o.size || 20, o.weight || '700', o.fam || UI.FONT_T);
    c.textAlign = o.align || 'left';
    c.textBaseline = o.base || 'middle';
    if (o.alpha !== undefined) c.globalAlpha = o.alpha;
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = o.glowR || 16; }
    if (o.stroke !== false) {
      c.lineWidth = o.lw || Math.max(3, (o.size || 20) / 6);
      c.strokeStyle = o.stroke || 'rgba(10,6,12,0.9)';
      c.lineJoin = 'round';
      c.strokeText(str, x, y, o.maxW);
    }
    c.fillStyle = o.col || '#f4ead0';
    c.fillText(str, x, y, o.maxW);
    c.shadowBlur = 0;
    c.globalAlpha = 1;
  };
  UI.measure = (str, size, weight = '700', fam = UI.FONT_T) => { UI.font(size, weight, fam); return UI.ctx.measureText(str).width; };
  UI.para = function (str, x, y, w, o = {}) {
    UI.font(o.size || 18, o.weight || '400', o.fam || UI.FONT_B);
    const lines = U.wrapText(UI.ctx, str, w);
    const lh = (o.size || 18) * (o.lh || 1.35);
    lines.forEach((l, i) => UI.text(l, x, y + i * lh, Object.assign({ fam: UI.FONT_B, weight: '400', stroke: false, base: 'top' }, o)));
    return lines.length * lh;
  };

  /** Painel medieval: pedra escura, moldura dourada e cantos ornamentados. */
  UI.panel = function (x, y, w, h, o = {}) {
    const c = UI.ctx;
    c.save();
    c.globalAlpha = o.alpha === undefined ? 0.94 : o.alpha;
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, o.top || '#2a2030');
    gr.addColorStop(1, o.bot || '#14101a');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);
    c.globalAlpha = 1;
    c.strokeStyle = UI.GOLD2;
    c.lineWidth = 4;
    c.strokeRect(x + 2, y + 2, w - 4, h - 4);
    c.strokeStyle = UI.GOLD;
    c.lineWidth = 1.5;
    c.strokeRect(x + 6, y + 6, w - 12, h - 12);
    for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
      c.fillStyle = UI.GOLD;
      c.beginPath();
      c.moveTo(cx, cy - 9); c.lineTo(cx + 9, cy); c.lineTo(cx, cy + 9); c.lineTo(cx - 9, cy);
      c.fill();
      c.fillStyle = '#7a1a2a';
      c.fillRect(cx - 3, cy - 3, 6, 6);
    }
    if (o.title) {
      const tw = UI.measure(o.title, 24) + 60;
      c.fillStyle = '#3a1a24';
      c.fillRect(x + w / 2 - tw / 2, y - 18, tw, 36);
      c.strokeStyle = UI.GOLD;
      c.lineWidth = 2;
      c.strokeRect(x + w / 2 - tw / 2, y - 18, tw, 36);
      UI.text(o.title, x + w / 2, y, { size: 24, align: 'center', col: UI.GOLD });
    }
    c.restore();
  };

  UI.bar = function (x, y, w, h, v, max, col, o = {}) {
    const c = UI.ctx;
    const k = U.clamp(max > 0 ? v / max : 0, 0, 1);
    c.fillStyle = '#0c080e';
    c.fillRect(x - 2, y - 2, w + 4, h + 4);
    c.fillStyle = o.back || '#2a1a22';
    c.fillRect(x, y, w, h);
    if (o.ghost !== undefined) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x, y, w * U.clamp(o.ghost, 0, 1), h); }
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, U.shade(col, 0.35));
    gr.addColorStop(0.5, col);
    gr.addColorStop(1, U.shade(col, -0.35));
    c.fillStyle = gr;
    c.fillRect(x, y, w * k, h);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.fillRect(x, y, w * k, Math.max(1, h * 0.25));
    c.strokeStyle = o.border || UI.GOLD2;
    c.lineWidth = 1.5;
    c.strokeRect(x - 1, y - 1, w + 2, h + 2);
    if (o.marks) for (const m of o.marks) { c.fillStyle = '#ffffff'; c.fillRect(x + w * m - 1, y, 2, h); }
    if (o.label) UI.text(o.label, x + w / 2, y + h / 2 + 1, { size: Math.max(11, h * 0.75), align: 'center', fam: UI.FONT_B, weight: '700', col: '#ffffff', lw: 3 });
  };

  UI.hit = (x, y, w, h) => I.mouse.x >= x && I.mouse.x <= x + w && I.mouse.y >= y && I.mouse.y <= y + h;

  UI.button = function (x, y, w, h, label, sel, disabled, o = {}) {
    const c = UI.ctx;
    const pulse = sel ? 0.5 + 0.5 * Math.sin(UI.t * 6) : 0;
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, disabled ? '#2a262c' : sel ? '#6a2a34' : '#3a2a34');
    gr.addColorStop(1, disabled ? '#1a181c' : sel ? '#3a1018' : '#1e161c');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);
    c.strokeStyle = sel ? U.mix(UI.GOLD, '#ffffff', pulse * 0.4) : UI.GOLD2;
    c.lineWidth = sel ? 2.5 : 1.5;
    c.strokeRect(x, y, w, h);
    if (sel) {
      c.fillStyle = UI.GOLD;
      c.beginPath(); c.moveTo(x - 16, y + h / 2 - 7); c.lineTo(x - 6, y + h / 2); c.lineTo(x - 16, y + h / 2 + 7); c.fill();
      c.beginPath(); c.moveTo(x + w + 16, y + h / 2 - 7); c.lineTo(x + w + 6, y + h / 2); c.lineTo(x + w + 16, y + h / 2 + 7); c.fill();
    }
    UI.text(label, x + w / 2, y + h / 2 + 1, { size: o.size || 22, align: 'center', col: disabled ? '#6a6070' : sel ? '#fff4d0' : '#d8c8a8' });
  };

  UI.icon = function (img, x, y, s = 3, alpha = 1) {
    if (!img) return;
    const c = UI.ctx;
    c.imageSmoothingEnabled = false;
    if (alpha !== 1) c.globalAlpha = alpha;
    c.drawImage(img, Math.round(x), Math.round(y), img.width * s, img.height * s);
    c.globalAlpha = 1;
  };
  UI.slot = function (x, y, s, sel, col) {
    const c = UI.ctx;
    c.fillStyle = '#120c14';
    c.fillRect(x, y, s, s);
    c.strokeStyle = sel ? '#fff4d0' : col || '#4a3a44';
    c.lineWidth = sel ? 3 : 2;
    c.strokeRect(x + 1, y + 1, s - 2, s - 2);
    if (col && col !== '#4a3a44') { c.fillStyle = U.rgba(col, 0.15); c.fillRect(x + 3, y + 3, s - 6, s - 6); }
  };

  UI.toast = function (text, col = '#f4ead0') {
    UI.toasts.push({ text, col, t: 4.2 });
    if (UI.toasts.length > 5) UI.toasts.shift();
  };
  UI.drawToasts = function (dt) {
    let y = 250;
    for (let i = UI.toasts.length - 1; i >= 0; i--) {
      const t = UI.toasts[i];
      t.t -= dt;
      if (t.t <= 0) { UI.toasts.splice(i, 1); continue; }
    }
    for (const t of UI.toasts) {
      const a = Math.min(1, t.t * 2, (4.2 - t.t) * 5);
      const w = UI.measure(t.text, 18, '700', UI.FONT_B) + 40;
      UI.ctx.globalAlpha = a * 0.85;
      UI.ctx.fillStyle = '#120a14';
      UI.ctx.fillRect(20, y - 18, w, 36);
      UI.ctx.fillStyle = t.col;
      UI.ctx.fillRect(20, y - 18, 4, 36);
      UI.ctx.globalAlpha = 1;
      UI.text(t.text, 36, y, { size: 18, fam: UI.FONT_B, col: t.col, alpha: a });
      y += 42;
    }
  };

  /**
   * Lista vertical navegável (teclado, controle e mouse).
   * items: [{label, action(), disabled, desc}]
   */
  class ListMenu {
    constructor(items, o = {}) {
      this.items = items;
      this.sel = o.sel || 0;
      this.x = o.x || 640; this.y = o.y || 300; this.w = o.w || 360; this.h = o.h || 48; this.gap = o.gap || 14; this.size = o.size || 22;
      this.onBack = o.onBack;
      this.fixSel(1);
    }
    fixSel(dir) {
      const n = this.items.length;
      for (let k = 0; k < n && this.items[this.sel] && this.items[this.sel].disabled; k++) this.sel = (this.sel + dir + n) % n;
    }
    rect(i) { return { x: this.x - this.w / 2, y: this.y + i * (this.h + this.gap), w: this.w, h: this.h }; }
    update() {
      const n = this.items.length;
      if (I.pressed('up')) { this.sel = (this.sel - 1 + n) % n; this.fixSel(-1); DL.Audio.sfx('menu'); }
      if (I.pressed('down')) { this.sel = (this.sel + 1) % n; this.fixSel(1); DL.Audio.sfx('menu'); }
      if (I.mouse.moved) this.items.forEach((it, i) => { const r = this.rect(i); if (!it.disabled && UI.hit(r.x, r.y, r.w, r.h) && this.sel !== i) { this.sel = i; DL.Audio.sfx('menu'); } });
      let go = I.pressed('confirm');
      if (I.mouse.clicked) { const r = this.rect(this.sel); if (UI.hit(r.x, r.y, r.w, r.h)) go = true; }
      if (go) {
        const it = this.items[this.sel];
        if (it && !it.disabled) { DL.Audio.sfx('select'); I.consumeAll(); it.action(); return; }
        DL.Audio.sfx('error');
      }
      if (I.pressed('back') && this.onBack) { DL.Audio.sfx('back'); I.consumeAll(); this.onBack(); }
    }
    draw() {
      this.items.forEach((it, i) => {
        const r = this.rect(i);
        UI.button(r.x, r.y, r.w, r.h, it.label, i === this.sel, it.disabled, { size: this.size });
      });
      const it = this.items[this.sel];
      if (it && it.desc) UI.text(it.desc, this.x, this.rect(this.items.length).y + 10, { size: 16, align: 'center', fam: UI.FONT_B, weight: '400', col: '#c8b8a0' });
    }
  }
  UI.ListMenu = ListMenu;

  /** Fundo animado de partículas (menus). */
  UI.embers = [];
  UI.drawEmbers = function (dt, col = '#ff8a3a') {
    const c = UI.ctx;
    if (UI.embers.length < 70 && Math.random() < 0.6) UI.embers.push({ x: Math.random() * 1280, y: 740, vy: -U.rand(20, 70), vx: U.rand(-10, 10), life: U.rand(6, 12), s: U.rand(1.5, 3.5) });
    c.globalCompositeOperation = 'lighter';
    for (let i = UI.embers.length - 1; i >= 0; i--) {
      const e = UI.embers[i];
      e.life -= dt; e.x += (e.vx + Math.sin(UI.t + i) * 8) * dt; e.y += e.vy * dt;
      if (e.life <= 0 || e.y < -10) { UI.embers.splice(i, 1); continue; }
      c.fillStyle = U.rgba(col, Math.min(1, e.life / 3) * 0.7);
      c.fillRect(e.x, e.y, e.s, e.s);
    }
    c.globalCompositeOperation = 'source-over';
  };
})();
