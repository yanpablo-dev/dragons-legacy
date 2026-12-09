/* =========================================================================
 * Jogo: fase — geração procedural (determinística por região) do terreno,
 * plataformas, abismos, perigos, baús, santuários, portais, NPCs e
 * pontos de surgimento de inimigos. Também desenha cenário e objetos.
 * Tiles: 0 vazio, 1 sólido, 2 plataforma (uma via), 3 perigo.
 * ========================================================================= */
(function () {
  const U = DL.U, T = DL.TILE, P = DL.Paint, S = DL.Sprites;
  const bgCache = {}, tileCache = {};

  class Level {
    constructor(R, mode, site) {
      this.R = R;
      this.mode = mode; // 'field' | 'boss' | 'secret' (interiores e covis secretos)
      this.site = site || null;
      this.ice = !!R.ice;
      this.chests = []; this.shrines = []; this.npcs = []; this.signs = []; this.torches = []; this.decor = [];
      this.spawns = []; this.hazards = []; this.portal = null; this.relic = null; this.highPlats = [];
      if (mode === 'boss') this.genBoss();
      else if (mode === 'secret') this.genSecret(site);
      else this.gen();
      this.tiles = tileCache[R.id] || (tileCache[R.id] = S.buildTiles(R));
      this.bg = bgCache[R.id] || (bgCache[R.id] = S.buildBackground(R));
      this.prerender();
      if (DL.Scenery) DL.Scenery.build(this);
    }
    idx(tx, ty) { return ty * this.w + tx; }
    get(tx, ty) {
      if (tx < 0 || tx >= this.w) return 1;
      if (ty < 0 || ty >= this.h) return 0;
      return this.t[ty * this.w + tx];
    }
    set(tx, ty, v) { if (tx >= 0 && tx < this.w && ty >= 0 && ty < this.h) this.t[ty * this.w + tx] = v; }
    solid(tx, ty) { return this.get(tx, ty) === 1; }
    plat(tx, ty) { return this.get(tx, ty) === 2; }
    hazard(tx, ty) { return this.get(tx, ty) === 3; }
    /** Primeira linha sólida (ou plataforma) da coluna, a partir de cima. */
    groundRow(tx, from = 0) {
      for (let ty = from; ty < this.h; ty++) { const v = this.get(tx, ty); if (v === 1 || v === 2) return ty; }
      return this.h;
    }
    get pxW() { return this.w * T; }
    get pxH() { return this.h * T; }

    // ---- Geração da fase de exploração ------------------------------------------
    gen() {
      const R = this.R;
      const rnd = U.rng(R.id * 7919 + 13);
      const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
      const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
      const w = (this.w = R.length), h = (this.h = 17);
      this.t = new Uint8Array(w * h);
      const village = R.theme === 'village';
      const safe = village ? 60 : 14;
      this.safeX = safe * T;
      const gtop = new Array(w).fill(13);
      const pits = [];
      let x = 0, gy = 13;
      while (x < w) {
        const len = ri(6, 14);
        if (R.pits && x > safe + 6 && x < w - 30 && rnd() < 0.27) {
          const pw = ri(2, 3) + (R.id >= 5 && rnd() < 0.35 ? 1 : 0);
          for (let i = 0; i < pw && x < w; i++, x++) { gtop[x] = h; pits.push(x); }
          continue;
        }
        if (x > safe && x < w - 18) gy = U.clamp(gy + pick([-2, -1, -1, 0, 0, 1, 1, 2]), 9, 14);
        for (let i = 0; i < len && x < w; i++) gtop[x++] = gy;
      }
      for (let i = w - 18; i < w; i++) gtop[i] = gtop[w - 19] < h ? gtop[w - 19] : 13;
      this.gtop = gtop;
      for (let tx = 0; tx < w; tx++) for (let ty = gtop[tx]; ty < h; ty++) this.set(tx, ty, 1);
      // fundo dos abismos
      const deadly = R.hazard === 'lava' || R.hazard === 'void';
      for (const px of pits) {
        this.set(px, h - 1, 3);
        if (deadly) this.set(px, h - 2, 3);
      }
      // perigos de superfície (espinhos/espinheiros/gelo)
      for (let tx = safe + 4; tx < w - 22; tx++) {
        if (rnd() < 0.035 && gtop[tx] < h && gtop[tx] === gtop[tx + 1] && gtop[tx] === gtop[tx + 2]) {
          const n = ri(2, 3);
          for (let i = 0; i < n; i++) if (gtop[tx + i] === gtop[tx]) this.set(tx + i, gtop[tx] - 1, 3);
          tx += 8;
        }
      }
      // plataformas
      for (let px = safe - (village ? 0 : 6); px < w - 20; px += ri(8, 14)) {
        const pw = ri(3, 6);
        let base = h;
        for (let i = -1; i <= pw; i++) base = Math.min(base, gtop[px + i] === undefined ? h : gtop[px + i]);
        if (base >= h) base = 13;
        const row = base - 3;
        if (row < 3) continue;
        let ok = true;
        for (let i = 0; i < pw; i++) if (this.get(px + i, row) !== 0 || this.get(px + i, row + 1) === 1) ok = false;
        if (!ok) continue;
        for (let i = 0; i < pw; i++) this.set(px + i, row, 2);
        if (rnd() < 0.5 && row - 3 >= 2) {
          const ux = px + ri(1, 3), uw = ri(3, 4), urow = row - 3;
          let ok2 = true;
          for (let i = 0; i < uw; i++) if (this.get(ux + i, urow) !== 0) ok2 = false;
          if (ok2) {
            for (let i = 0; i < uw; i++) this.set(ux + i, urow, 2);
            this.highPlats.push({ x: ux, y: urow, w: uw });
          }
        }
      }
      // santuários (início e meio)
      const surfaceY = (tx) => this.groundRow(tx) * T;
      const firmX = (tx) => { while (tx < w - 1 && (gtop[tx] >= h || this.get(tx, gtop[tx] - 1) === 3)) tx++; return tx; };
      const s1 = 6;
      this.shrines.push({ id: 0, x: s1 * T + 8, y: gtop[s1] * T });
      const s2 = firmX(Math.floor(w / 2));
      this.shrines.push({ id: 1, x: s2 * T + 8, y: gtop[s2] * T });
      this.spawn = { x: 3 * T, y: gtop[3] * T };
      // baús comuns
      const rec = DL.profile.regions[R.id];
      [0.27, 0.52, 0.78].forEach((f, i) => {
        const cx = firmX(Math.floor(w * f) + ri(-3, 3));
        this.chests.push({ id: i, x: cx * T + 8, y: gtop[cx] * T, tier: rnd() < 0.4 ? 1 : 0, opened: rec.chests.includes(i), secret: false });
      });
      // baú secreto e relíquia escondida nas plataformas altas
      const hp = this.highPlats.slice().sort((a, b) => a.y - b.y);
      if (hp.length) {
        const sp = hp[0];
        this.chests.push({ id: 3, x: (sp.x + sp.w / 2) * T, y: sp.y * T, tier: 2, opened: rec.chests.includes(3), secret: true });
        const rp = hp.length > 1 ? hp[hp.length > 2 ? Math.floor(hp.length / 2) : 1] : null;
        if (rp && rp !== sp) this.relic = { x: (rp.x + rp.w / 2) * T, y: rp.y * T - 10, taken: rec.secret };
      }
      if (!this.relic) {
        // fallback: plataforma alta próxima ao fim
        const rx = w - 26;
        for (let i = 0; i < 3; i++) this.set(rx + i, 5, 2);
        for (let i = 0; i < 3; i++) this.set(rx + 4 + i, 8, 2);
        this.relic = { x: (rx + 1.5) * T, y: 5 * T - 10, taken: rec.secret };
      }
      // portal para o chefe
      const ptx = w - 6;
      this.portal = { x: ptx * T + 8, y: gtop[ptx] * T, kind: 'boss', active: true };
      // NPCs e cenário da vila
      if (village) {
        this.npcs.push({ key: 'anciao', x: 14 * T, y: gtop[14] * T, face: -1 });
        this.npcs.push({ key: 'ferreiro', x: 27 * T, y: gtop[27] * T, face: -1 });
        this.npcs.push({ key: 'aldea', x: 38 * T, y: gtop[38] * T, face: 1 });
        this.npcs.push({ key: 'guarda', x: 52 * T, y: gtop[52] * T, face: -1 });
        [[10, 'house'], [23, 'house'], [43, 'house']].forEach(([tx, k]) => this.decor.push({ key: k, x: tx * T, y: gtop[tx] * T, back: true }));
        this.decor.push({ key: 'well', x: 33 * T, y: gtop[33] * T });
        [17, 19, 30, 48].forEach((tx, i) => this.decor.push({ key: i % 2 ? 'barrel' : 'crate', x: tx * T, y: gtop[tx] * T }));
        this.signs.push({ x: 4 * T, y: gtop[4] * T, text: 'Vila de Eldoria. Mova-se com A/D ou setas, pule com Espaço. Fale com os moradores usando F.' });
        this.signs.push({ x: 57 * T, y: gtop[57] * T, text: 'PERIGO! Monstros além deste ponto. O chefe Gorlak acampou no fim da estrada.' });
      } else {
        this.signs.push({ x: 9 * T, y: gtop[9] * T, text: DL.STORY.regionIntro[R.id] });
      }
      // decoração temática
      const deco = { village: ['bush', 'rock'], forest: ['bush', 'bones', 'rock'], mountain: ['rock', 'bones'], cave: ['bones', 'rock'], frozen: ['rock'], castle: ['banner', 'pillar', 'bones'], abyss: ['bones', 'rock'], lair: ['bones', 'rock'] }[R.theme];
      for (let tx = village ? 62 : 4; tx < w - 4; tx += ri(5, 11)) {
        if (gtop[tx] >= h || this.get(tx, gtop[tx] - 1) !== 0) continue;
        this.decor.push({ key: pick(deco), x: tx * T + ri(0, 8), y: gtop[tx] * T, back: true });
      }
      if (R.dark > 0 || R.theme === 'castle' || R.theme === 'lair') {
        for (let tx = 8; tx < w - 4; tx += ri(9, 15)) if (gtop[tx] < h) this.torches.push({ x: tx * T + 8, y: gtop[tx] * T });
      }
      // inimigos
      for (let tx = safe + 2; tx < w - 16; tx += ri(6, 11)) {
        const n = 1 + (rnd() < 0.45 ? 1 : 0) + (R.id > 1 && rnd() < 0.18 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          let type = U.weighted(R.pool, rnd);
          if (R.id === 1 && tx < 100 && type === 'esqueleto') type = 'goblin';
          const D = DL.ENEMIES[type];
          const sx = tx + k * 2;
          if (gtop[sx] >= h && !D.flying) continue;
          const f = tx / w;
          const lvl = Math.round(U.lerp(R.lvl[0], R.lvl[1], f) + (rnd() < 0.3 ? 1 : 0));
          const y = D.flying ? (Math.min(gtop[sx] < h ? gtop[sx] : 13, 13) - 4) * T : surfaceY(sx);
          this.spawns.push({ type, x: sx * T + 8, y, lvl: Math.min(R.lvl[1] + 1, lvl), elite: rnd() < R.elite });
        }
      }
    }

    // ---- Arena do chefe ---------------------------------------------------------------
    genBoss() {
      const R = this.R;
      const big = R.boss === 'maldrak';
      const w = (this.w = big ? 42 : 34), h = (this.h = 17);
      this.t = new Uint8Array(w * h);
      for (let tx = 0; tx < w; tx++) for (let ty = 14; ty < h; ty++) this.set(tx, ty, 1);
      for (let ty = 0; ty < h; ty++) { this.set(0, ty, 1); this.set(w - 1, ty, 1); }
      const plat = (x0, x1, row) => { for (let x = x0; x <= x1; x++) this.set(x, row, 2); };
      plat(3, 7, 10);
      plat(w - 8, w - 4, 10);
      plat(Math.floor(w / 2) - 3, Math.floor(w / 2) + 2, 6);
      if (big) { plat(11, 14, 8); plat(w - 15, w - 12, 8); }
      this.gtop = new Array(w).fill(14);
      this.spawn = { x: 4 * T, y: 14 * T };
      this.bossSpawn = { x: (w - 8) * T, y: 14 * T };
      this.safeX = 0;
      for (let tx = 2; tx < w - 2; tx += 6) this.torches.push({ x: tx * T + 8, y: 14 * T });
    }

    // ---- Pré-renderização dos tiles -------------------------------------------------------
    prerender() {
      const { c, g } = P.canvas(this.w * T, this.h * T);
      const tl = this.tiles;
      const rnd = U.rng(this.R.id * 31 + (this.mode === 'boss' ? 5 : 0));
      for (let ty = 0; ty < this.h; ty++)
        for (let tx = 0; tx < this.w; tx++) {
          const v = this.get(tx, ty);
          const v4 = Math.floor(rnd() * 4);
          if (v === 1) {
            const above = ty > 0 ? this.get(tx, ty - 1) : 0;
            let depth = 0;
            for (let k = 1; k <= 3; k++) if (ty - k >= 0 && this.get(tx, ty - k) === 1) depth++;
            const img = above !== 1 ? tl.top[v4] : depth >= 3 ? tl.deep[v4] : tl.fill[v4];
            g.drawImage(img, tx * T, ty * T);
            // bordas laterais escuras
            if (this.get(tx - 1, ty) !== 1 && tx > 0) P.rect(g, tx * T, ty * T, 1, T, 'rgba(0,0,0,0.35)');
            if (this.get(tx + 1, ty) !== 1 && tx < this.w - 1) P.rect(g, tx * T + T - 1, ty * T, 1, T, 'rgba(0,0,0,0.35)');
          } else if (v === 2) {
            const l = this.get(tx - 1, ty) === 2, r = this.get(tx + 1, ty) === 2;
            g.drawImage(tl.plat[!l ? 0 : !r ? 2 : 1], tx * T, ty * T);
          } else if (v === 3) this.hazards.push({ tx, ty });
        }
      this.tileCanvas = c;
    }

    // ---- Desenho --------------------------------------------------------------------------
    drawBg(g, cam) {
      for (const L of this.bg) {
        if (!L.f) { g.drawImage(L.c, 0, 0); continue; }
        const ox = -Math.floor((cam.x * L.f) % L.c.width);
        const oy = -Math.round(cam.y * L.f * 0.5);
        g.drawImage(L.c, ox, oy);
        g.drawImage(L.c, ox + L.c.width, oy);
      }
    }
    drawTiles(g, cam, time) {
      const cx = Math.round(cam.x), cy = Math.round(cam.y);
      const sw = Math.min(DL.VW, this.tileCanvas.width - cx), sh = Math.min(DL.VH, this.tileCanvas.height - cy);
      if (sw > 0 && sh > 0) g.drawImage(this.tileCanvas, cx, cy, sw, sh, 0, 0, sw, sh);
      const fr = Math.floor(time * 6) % 3;
      const hz = this.R.hazard;
      for (const hz2 of this.hazards) {
        const x = hz2.tx * T - cx, y = hz2.ty * T - cy;
        if (x < -T || x > DL.VW || y < -T || y > DL.VH) continue;
        g.drawImage(this.tiles.hazard[(fr + hz2.tx) % 3], x, y);
        if (hz === 'lava' && hz2.tx % 2 === 0) DL.FX.light(hz2.tx * T + 8, hz2.ty * T + 6, 40, '#ff6a1a', 0.5);
        if (hz === 'void' && hz2.tx % 3 === 0) DL.FX.light(hz2.tx * T + 8, hz2.ty * T + 6, 26, '#8a3cff', 0.4);
      }
    }
    drawDecor(g, cam, time) {
      for (const d of this.decor) {
        const img = S.props[d.key];
        if (!img) continue;
        const x = d.x - cam.x, y = d.y - cam.y;
        if (x < -80 || x > DL.VW + 80) continue;
        g.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height));
      }
      for (const tch of this.torches) {
        const x = tch.x - cam.x, y = tch.y - cam.y;
        if (x < -20 || x > DL.VW + 20) continue;
        g.drawImage(S.props.torch, Math.round(x - 3), Math.round(y - 14));
        const fl = Math.sin(time * 20 + tch.x) * 0.8;
        P.rect(g, x - 1.5, y - 18 + fl, 3, 4, '#ff8a1a');
        P.rect(g, x - 0.5, y - 19 + fl, 1, 2, '#ffe14a');
        DL.FX.light(tch.x, tch.y - 16, 58 + fl * 3, '#ffb04a', 0.6);
      }
    }
    drawObjects(g, cam, time, W) {
      const near = (o, r = 26) => W.player && Math.abs(W.player.cx - o.x) < r && Math.abs(W.player.feet - o.y) < 40;
      // santuários
      for (const s of this.shrines) {
        const x = s.x - cam.x, y = s.y - cam.y;
        if (x < -40 || x > DL.VW + 40) continue;
        P.glow(g, x, y - 20, 26 + Math.sin(time * 3) * 3, '#4aa3ff', 0.35);
        g.drawImage(S.props.shrine, Math.round(x - 11), Math.round(y - 34));
        DL.FX.light(s.x, s.y - 20, 70, '#7fd8ff', 0.5);
        if (Math.random() < 0.08) DL.FX.burst(s.x + U.rand(-6, 6), s.y - 30, { n: 1, color: '#9ff3ff', spd: 10, life: 1, grav: -30, size: 1, glow: true });
        if (near(s)) W.hint = { x: s.x, y: s.y - 44, text: 'Santuário' };
      }
      // placas
      for (const s of this.signs) {
        const x = s.x - cam.x, y = s.y - cam.y;
        if (x < -20 || x > DL.VW + 20) continue;
        g.drawImage(S.props.sign, Math.round(x - 8), Math.round(y - 16));
        if (near(s, 18)) W.hint = { x: s.x, y: s.y - 24, text: 'Ler' };
      }
      // baús
      for (const c of this.chests) {
        if (c.hidden) continue;
        const x = c.x - cam.x, y = c.y - cam.y;
        if (x < -20 || x > DL.VW + 20) continue;
        if (!c.opened) {
          if (c.tier === 2) P.glow(g, x, y - 7, 20 + Math.sin(time * 4) * 3, '#ffd23f', 0.4);
          g.drawImage(S.props['chest' + c.tier], Math.round(x - 9), Math.round(y - 14));
          if (near(c, 20)) W.hint = { x: c.x, y: c.y - 22, text: 'Abrir' };
        } else g.drawImage(S.props['chest' + c.tier + 'o'], Math.round(x - 9), Math.round(y - 16));
      }
      // relíquia escondida
      if (this.relic && !this.relic.taken) {
        const x = this.relic.x - cam.x, y = this.relic.y - cam.y + Math.sin(time * 3) * 2;
        P.glow(g, x, y, 16, '#ffffff', 0.5);
        g.save();
        g.translate(Math.round(x), Math.round(y));
        g.rotate(time * 1.5);
        P.poly(g, [[0, -6], [2, -2], [6, 0], [2, 2], [0, 6], [-2, 2], [-6, 0], [-2, -2]], '#fff6c2');
        g.restore();
        DL.FX.light(this.relic.x, this.relic.y, 40, '#ffffff', 0.4);
      }
      // NPCs
      for (const n of this.npcs) {
        const x = n.x - cam.x, y = n.y - cam.y;
        if (x < -40 || x > DL.VW + 40) continue;
        if (n.obj) {
          P.glow(g, x, y - 20, 24 + Math.sin(time * 3) * 3, '#e8d79a', 0.45);
          g.drawImage(S.props.shrine, Math.round(x - 11), Math.round(y - 34));
          DL.FX.light(n.x, n.y - 20, 70, '#e8d79a', 0.5);
          if (near(n, 24)) W.hint = { x: n.x, y: n.y - 44, text: 'Templo efêmero' };
          continue;
        }
        const set = S.mob(n.key);
        P.draw(g, S.mobFrame(n.key, 'idle', time + n.x, 2), x, y, set.ax, set.ay, n.face < 0);
        if (near(n, 24)) W.hint = { x: n.x, y: n.y - 40, text: 'Conversar' };
        else if (n.key === 'anciao' && !DL.profile.flags.talkedElder) {
          P.rect(g, x - 1, y - 44 + Math.sin(time * 5) * 2, 3, 7, '#ffd23f');
          P.rect(g, x - 1, y - 35 + Math.sin(time * 5) * 2, 3, 3, '#ffd23f');
        }
      }
      // portal
      const pt = this.portal;
      if (pt && pt.active) {
        const x = pt.x - cam.x, y = pt.y - cam.y - 26;
        if (x > -60 && x < DL.VW + 60) {
          const col = pt.kind === 'boss' ? '#c04cff' : '#4affc0';
          P.glow(g, x, y, 40, col, 0.5);
          for (let k = 0; k < 4; k++) {
            g.strokeStyle = U.rgba(k % 2 ? '#ffffff' : col, 0.8);
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(x, y, 12 - k * 2.5, 24 - k * 5, 0, time * (2 + k) + k, time * (2 + k) + k + 4.2);
            g.stroke();
          }
          DL.FX.light(pt.x, pt.y - 26, 80, col, 0.6);
          if (near(pt, 24)) W.hint = { x: pt.x, y: pt.y - 60, text: pt.kind === 'boss' ? 'Enfrentar o chefe' : pt.kind === 'return' ? 'Voltar à superfície' : 'Retornar ao mapa' };
        }
      }
    }
  }
  DL.Level = Level;
})();
