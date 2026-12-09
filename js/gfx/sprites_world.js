/* =========================================================================
 * Gráficos: cenário (tiles, fundos com parallax), objetos (baús, santuários,
 * placas, casas, cristais) e ícones de itens/habilidades/elementos.
 * ========================================================================= */
(function () {
  const P = DL.Paint, U = DL.U;
  const S = DL.Sprites;
  const T = 16;

  // ---- Tiles -----------------------------------------------------------------
  S.buildTiles = function (R) {
    const pal = R.pal;
    const rnd = U.rng(R.id * 131 + 7);
    const tiles = { top: [], fill: [], deep: [], plat: [], hazard: [], edgeL: null, edgeR: null };
    const speckle = (g, col, n, y0 = 0, y1 = T) => {
      for (let i = 0; i < n; i++) P.px(g, Math.floor(rnd() * T), y0 + Math.floor(rnd() * (y1 - y0)), col);
    };
    for (let v = 0; v < 4; v++) {
      // superfície
      let { c, g } = P.canvas(T, T);
      P.rect(g, 0, 0, T, T, pal.dirt);
      speckle(g, pal.dirt2, 18, 4);
      for (let s = 0; s < 2; s++) {
        const sx = Math.floor(rnd() * 12), sy = 7 + Math.floor(rnd() * 6);
        P.rect(g, sx, sy, 3, 2, pal.rock);
        P.px(g, sx, sy, U.shade(pal.rock, 0.3));
      }
      P.rect(g, 0, 0, T, 4, pal.top);
      for (let x = 0; x < T; x++) {
        const h = 3 + Math.floor(rnd() * 3);
        P.rect(g, x, 0, 1, h, pal.top);
        if (rnd() < 0.3) P.px(g, x, h, pal.top2);
      }
      P.rect(g, 0, 0, T, 1, U.shade(pal.top, 0.35));
      if (pal.tuft) for (let s = 0; s < 3; s++) P.px(g, Math.floor(rnd() * T), 0, pal.tuft);
      tiles.top.push(c);
      // preenchimento
      ({ c, g } = P.canvas(T, T));
      P.rect(g, 0, 0, T, T, pal.dirt);
      speckle(g, pal.dirt2, 22);
      if (rnd() < 0.7) {
        const sx = Math.floor(rnd() * 11), sy = Math.floor(rnd() * 12);
        P.rect(g, sx, sy, 4, 3, pal.rock);
        P.rect(g, sx, sy, 4, 1, U.shade(pal.rock, 0.25));
        P.rect(g, sx, sy + 2, 4, 1, U.shade(pal.rock, -0.3));
      }
      if (pal.vein && rnd() < 0.4) P.rect(g, Math.floor(rnd() * 14), Math.floor(rnd() * 14), 2, 2, pal.vein);
      tiles.fill.push(c);
      ({ c, g } = P.canvas(T, T));
      P.rect(g, 0, 0, T, T, U.shade(pal.dirt, -0.35));
      speckle(g, U.shade(pal.dirt2, -0.35), 16);
      tiles.deep.push(c);
    }
    // plataformas (uma via)
    for (let p = 0; p < 3; p++) {
      const { c, g } = P.canvas(T, 8);
      P.rect(g, 0, 0, T, 6, pal.plat);
      P.rect(g, 0, 0, T, 1, U.shade(pal.plat, 0.35));
      P.rect(g, 0, 5, T, 1, U.shade(pal.plat, -0.4));
      for (let x = 3; x < T; x += 6) P.rect(g, x, 1, 1, 4, U.shade(pal.plat, -0.25));
      if (p === 0) P.rect(g, 0, 0, 2, 6, U.shade(pal.plat, -0.2));
      if (p === 2) P.rect(g, T - 2, 0, 2, 6, U.shade(pal.plat, -0.2));
      if (pal.platTop) P.rect(g, 0, 0, T, 2, pal.platTop);
      tiles.plat.push(c);
    }
    // perigos
    const hz = R.hazard;
    for (let f = 0; f < 3; f++) {
      const { c, g } = P.canvas(T, T);
      if (hz === 'lava' || hz === 'void') {
        const base = hz === 'lava' ? '#ff5a12' : '#1a0a26';
        const hi = hz === 'lava' ? '#ffd23f' : '#8a3cff';
        P.rect(g, 0, 3, T, 13, base);
        P.rect(g, 0, 8, T, 8, U.shade(base, -0.3));
        for (let x = 0; x < T; x++) {
          const y = 3 + Math.round(Math.sin((x + f * 5) * 0.8) * 1.2);
          P.rect(g, x, y, 1, 2, hi);
        }
        for (let s = 0; s < 3; s++) P.px(g, (s * 5 + f * 3) % T, 9 + s, hi);
      } else {
        const col = hz === 'ice' ? '#bff4ff' : hz === 'thorns' ? '#4a6a2a' : '#a8a8b8';
        P.rect(g, 0, 13, T, 3, hz === 'thorns' ? '#2a3a1a' : '#4a4a58');
        for (let s = 0; s < 4; s++) P.poly(g, [[s * 4, 14], [s * 4 + 2, 5 + (s % 2) * 2], [s * 4 + 4, 14]], col);
        if (hz === 'thorns') for (let s = 0; s < 4; s++) P.px(g, s * 4 + 2, 8, '#c03040');
      }
      P.finalize(c, { outline: null, shade: false });
      tiles.hazard.push(c);
    }
    return tiles;
  };

  // ---- Fundos (parallax) --------------------------------------------------------
  const BW = 960, BH = 270;
  /** Ruído periódico (repete a cada BW px) para cordilheiras sem emenda. */
  function ridge(rnd, amp, base, oct = 4) {
    const comps = [];
    for (let o = 0; o < oct; o++) comps.push({ f: (1 + Math.floor(rnd() * 3)) * (o + 1), p: rnd() * 6.28, a: amp / (o + 1.2) });
    return (x) => {
      let y = base;
      for (const c of comps) y += Math.sin((x / BW) * Math.PI * 2 * c.f + c.p) * c.a;
      return y;
    };
  }
  function fillRidge(g, fn, col, jag = 0, rnd) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, BH);
    for (let x = 0; x <= BW; x += 4) g.lineTo(x, fn(x) + (jag && rnd ? (rnd() - 0.5) * jag : 0));
    g.lineTo(BW, BH);
    g.closePath();
    g.fill();
  }
  const wrapDo = (x, w, fn) => { fn(x); if (x + w > BW) fn(x - BW); if (x < 0) fn(x + BW); };

  function tree(g, x, y, h, trunk, leaf, kind) {
    if (kind === 'pine') {
      P.rect(g, x - 1, y - h * 0.3, 3, h * 0.3, trunk);
      for (let k = 0; k < 4; k++) {
        const w = (h * 0.38) * (1 - k * 0.2), ty = y - h * 0.25 - k * h * 0.2;
        P.poly(g, [[x - w, ty], [x + 0.5, ty - h * 0.35], [x + w + 1, ty]], leaf);
      }
    } else if (kind === 'dead') {
      P.line(g, x, y, x, y - h, trunk, 3);
      P.line(g, x, y - h * 0.6, x - h * 0.3, y - h * 0.85, trunk, 2);
      P.line(g, x, y - h * 0.75, x + h * 0.25, y - h * 0.95, trunk, 2);
    } else {
      P.rect(g, x - 2, y - h * 0.5, 4, h * 0.5, trunk);
      P.circ(g, x, y - h * 0.65, h * 0.32, leaf);
      P.circ(g, x - h * 0.22, y - h * 0.5, h * 0.24, leaf);
      P.circ(g, x + h * 0.22, y - h * 0.52, h * 0.25, leaf);
    }
  }
  function house(g, x, y, w, h, wall, roof, win) {
    P.rect(g, x, y - h, w, h, wall);
    P.poly(g, [[x - 4, y - h], [x + w / 2, y - h - w * 0.45], [x + w + 4, y - h]], roof);
    P.rect(g, x + w * 0.4, y - h * 0.55, w * 0.22, h * 0.55, U.shade(wall, -0.4));
    if (win) { P.rect(g, x + 4, y - h * 0.75, 5, 5, win); P.rect(g, x + w - 9, y - h * 0.75, 5, 5, win); }
  }
  function tower(g, x, y, w, h, col, win) {
    P.rect(g, x, y - h, w, h, col);
    for (let k = 0; k < w; k += 4) P.rect(g, x + k, y - h - 4, 2, 4, col);
    P.poly(g, [[x - 2, y - h - 4], [x + w / 2, y - h - w * 1.1], [x + w + 2, y - h - 4]], U.shade(col, -0.2));
    if (win) for (let k = 0; k < 3; k++) P.rect(g, x + w / 2 - 1, y - h + 10 + k * 18, 2, 5, win);
  }

  S.buildBackground = function (R) {
    const pal = R.pal;
    const rnd = U.rng(R.id * 977 + 3);
    const layers = [];
    // céu
    let { c, g } = P.canvas(BW, BH);
    const gr = g.createLinearGradient(0, 0, 0, BH);
    gr.addColorStop(0, pal.sky[0]);
    gr.addColorStop(0.65, pal.sky[1]);
    gr.addColorStop(1, pal.sky[2] || pal.sky[1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, BW, BH);
    if (pal.stars) for (let i = 0; i < 140; i++) P.px(g, rnd() * BW, rnd() * BH * 0.6, rnd() < 0.2 ? '#ffffff' : U.rgba('#ffffff', 0.5));
    if (pal.moon) { P.glow(g, 760, 60, 60, pal.moon, 0.35); P.circ(g, 760, 60, 16, pal.moon); P.circ(g, 754, 56, 3, U.shade(pal.moon, -0.12)); }
    if (pal.sun) { P.glow(g, 200, 70, 90, pal.sun, 0.45); P.circ(g, 200, 70, 18, pal.sun); }
    if (pal.aurora) {
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = U.rgba(['#5affb0', '#5ad0ff', '#b05aff'][k], 0.18);
        g.lineWidth = 14;
        g.beginPath();
        for (let x = 0; x <= BW; x += 8) g.lineTo(x, 50 + k * 18 + Math.sin(x / 90 + k) * 18);
        g.stroke();
      }
    }
    if (pal.clouds) for (let i = 0; i < 10; i++) {
      const x = rnd() * BW, y = 20 + rnd() * 70, w = 30 + rnd() * 50;
      wrapDo(x, w, (xx) => { P.ell(g, xx, y, w * 0.6, 8, U.rgba(pal.clouds, 0.8)); P.ell(g, xx + w * 0.3, y - 5, w * 0.35, 8, U.rgba(pal.clouds, 0.8)); });
    }
    if (pal.glowSky) P.glow(g, BW / 2, BH, 380, pal.glowSky, 0.35);
    layers.push({ c, f: 0 });

    // camada distante
    ({ c, g } = P.canvas(BW, BH));
    const th = R.theme;
    const r1 = ridge(rnd, th === 'mountain' || th === 'frozen' ? 55 : 30, th === 'cave' ? 60 : 150, 4);
    if (th === 'cave') {
      g.fillStyle = pal.far;
      g.beginPath();
      g.moveTo(0, 0);
      for (let x = 0; x <= BW; x += 4) g.lineTo(x, r1(x) * 0.6);
      g.lineTo(BW, 0);
      g.fill();
      fillRidge(g, (x) => 200 + (r1(x) - 60) * 0.5, pal.far);
    } else fillRidge(g, r1, pal.far, th === 'mountain' || th === 'lair' ? 6 : 0, rnd);
    if (pal.snowcaps) {
      for (let x = 0; x < BW; x += 2) {
        const y = r1(x);
        if (y < 125) P.rect(g, x, y, 2, (125 - y) * 0.6 + 2, pal.snowcaps);
      }
    }
    if (th === 'castle') {
      const base = 170;
      P.rect(g, 520, base - 60, 180, 100, pal.mid);
      tower(g, 500, base + 40, 26, 150, pal.mid, '#ffcf4a');
      tower(g, 690, base + 40, 26, 130, pal.mid, '#ffcf4a');
      tower(g, 590, base + 40, 34, 190, pal.mid, '#ff6a3a');
    }
    if (th === 'lair') {
      P.poly(g, [[380, BH], [480, 120], [520, 120], [620, BH]], pal.mid);
      P.glow(g, 500, 118, 70, '#ff4a1a', 0.6);
    }
    layers.push({ c, f: 0.12 });

    // camada média
    ({ c, g } = P.canvas(BW, BH));
    const r2 = ridge(rnd, 18, 205, 3);
    const midCol = pal.mid;
    if (th !== 'cave' && th !== 'abyss') fillRidge(g, r2, midCol);
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * BW + rnd() * 20;
      const y = th === 'cave' || th === 'abyss' ? 230 : r2(x) + 4;
      wrapDo(x, 40, (xx) => {
        if (th === 'village') {
          if (i % 4 === 0) house(g, xx, y, 34 + rnd() * 10, 22 + rnd() * 8, U.shade(midCol, 0.15), U.shade(pal.accent, -0.3), '#ffd27a');
          else tree(g, xx, y, 34 + rnd() * 20, U.shade(midCol, -0.2), U.shade(midCol, 0.08), 'round');
        } else if (th === 'forest') tree(g, xx, y, 60 + rnd() * 40, U.shade(midCol, -0.3), U.shade(midCol, 0.05), rnd() < 0.5 ? 'pine' : 'round');
        else if (th === 'mountain' || th === 'frozen') tree(g, xx, y, 30 + rnd() * 26, U.shade(midCol, -0.3), th === 'frozen' ? '#d8ecf8' : U.shade(midCol, 0.1), 'pine');
        else if (th === 'cave') {
          const h = 30 + rnd() * 60;
          P.poly(g, [[xx - 8, 0], [xx, h], [xx + 8, 0]], midCol);
          P.poly(g, [[xx - 10 + 20, BH], [xx + 20, BH - h * 0.7], [xx + 30, BH]], midCol);
          if (rnd() < 0.4) P.glow(g, xx + 20, BH - 20, 30, pal.accent, 0.3);
        } else if (th === 'castle') {
          if (i % 3 === 0) tower(g, xx, y + 30, 18, 70 + rnd() * 40, midCol, '#ffcf4a');
          else tree(g, xx, y, 30 + rnd() * 20, midCol, midCol, 'dead');
        } else if (th === 'abyss') {
          const fy2 = 60 + rnd() * 120, w = 16 + rnd() * 30;
          P.poly(g, [[xx - w, fy2], [xx + w, fy2], [xx + w * 0.4, fy2 + w * 1.2], [xx - w * 0.3, fy2 + w * 0.8]], midCol);
          P.rect(g, xx - w, fy2 - 2, w * 2, 3, U.shade(midCol, 0.25));
          if (i % 5 === 0) { P.ell(g, xx, fy2 - 30, 10, 5, '#2a0a30'); P.circ(g, xx, fy2 - 30, 3, '#ff3a6a'); }
        } else if (th === 'lair') {
          const h = 40 + rnd() * 60;
          P.poly(g, [[xx - 10, y + 20], [xx - 2, y - h], [xx + 10, y + 20]], midCol);
          if (rnd() < 0.3) { P.circ(g, xx, y - h * 0.4, 5, '#e8dcc0'); P.rect(g, xx - 3, y - h * 0.4, 2, 2, '#1a0a0a'); }
        }
      });
    }
    layers.push({ c, f: 0.35 });

    // névoa / vegetação próxima
    ({ c, g } = P.canvas(BW, BH));
    const fogGr = g.createLinearGradient(0, 170, 0, BH);
    fogGr.addColorStop(0, U.rgba(pal.fog, 0));
    fogGr.addColorStop(1, U.rgba(pal.fog, 0.55));
    g.fillStyle = fogGr;
    g.fillRect(0, 170, BW, 100);
    if (th === 'forest' || th === 'village') {
      for (let i = 0; i < 30; i++) {
        const x = rnd() * BW;
        wrapDo(x, 30, (xx) => P.ell(g, xx, 262, 14 + rnd() * 14, 10 + rnd() * 8, U.shade(pal.mid, -0.35)));
      }
    }
    layers.push({ c, f: 0.6 });
    return layers;
  };

  // ---- Objetos -------------------------------------------------------------------
  S.props = {};
  function prop(key, w, h, fn, opts) {
    const { c, g } = P.canvas(w, h);
    fn(g, w, h);
    P.finalize(c, opts || {});
    S.props[key] = c;
  }
  S.buildProps = function () {
    // baús: madeira, ferro, ouro (secreto)
    const chestCols = [['#8a5a2a', '#c9962e'], ['#5a6070', '#c8ccd8'], ['#8a2a6a', '#ffd23f']];
    chestCols.forEach(([wood, metal], ti) => {
      prop('chest' + ti, 18, 14, (g) => {
        P.rect(g, 1, 5, 16, 9, wood);
        P.rect(g, 1, 1, 16, 5, U.shade(wood, 0.15));
        P.rect(g, 1, 5, 16, 1, metal);
        P.rect(g, 3, 1, 2, 13, metal); P.rect(g, 13, 1, 2, 13, metal);
        P.rect(g, 8, 4, 2, 4, metal);
      });
      prop('chest' + ti + 'o', 18, 16, (g) => {
        P.rect(g, 1, 7, 16, 9, wood);
        P.rect(g, 2, 8, 14, 3, '#1a0e0a');
        P.poly(g, [[1, 7], [17, 7], [15, 0], [3, 0]], U.shade(wood, 0.15));
        P.rect(g, 3, 7, 2, 9, metal); P.rect(g, 13, 7, 2, 9, metal);
      });
    });
    prop('shrine', 22, 34, (g) => {
      P.rect(g, 3, 28, 16, 6, '#6a6a7a');
      P.rect(g, 6, 10, 10, 18, '#8a8a9a');
      P.rect(g, 4, 8, 14, 3, '#6a6a7a');
      P.rect(g, 9, 14, 4, 8, '#4aa3ff');
      P.poly(g, [[7, 8], [11, 0], [15, 8]], '#9fe0ff');
    });
    prop('sign', 16, 16, (g) => {
      P.rect(g, 7, 6, 2, 10, '#5a3a1e');
      P.rect(g, 1, 2, 14, 7, '#9a6a3a');
      P.rect(g, 3, 4, 10, 1, '#5a3a1e'); P.rect(g, 3, 6, 7, 1, '#5a3a1e');
    });
    prop('torch', 6, 14, (g) => { P.rect(g, 2, 4, 2, 10, '#5a3a1e'); P.rect(g, 1, 3, 4, 2, '#3a3a44'); });
    prop('crate', 14, 14, (g) => { P.rect(g, 0, 0, 14, 14, '#8a5a2a'); P.line(g, 1, 1, 13, 13, '#5a3a1e', 1.5); P.rect(g, 0, 0, 14, 2, '#a8743c'); });
    prop('barrel', 12, 14, (g) => { P.ell(g, 6, 7, 6, 7, '#7a4a22'); P.rect(g, 0, 3, 12, 1, '#4a4a52'); P.rect(g, 0, 10, 12, 1, '#4a4a52'); });
    prop('bones', 16, 6, (g) => { P.line(g, 1, 4, 10, 3, '#e6e1cf', 2); P.circ(g, 12, 3, 2.5, '#e6e1cf'); P.px(g, 12, 3, '#201010'); });
    prop('rock', 18, 10, (g) => { P.ell(g, 9, 6, 8, 5, '#6a6a74'); P.ell(g, 6, 5, 4, 3, '#8a8a94'); });
    prop('bush', 22, 12, (g) => { P.ell(g, 11, 8, 10, 5, '#2e6a30'); P.circ(g, 7, 6, 5, '#3a8a3a'); P.circ(g, 14, 5, 5, '#3a8a3a'); });
    prop('banner', 12, 26, (g) => { P.rect(g, 1, 0, 10, 2, '#3a3a44'); P.poly(g, [[2, 2], [10, 2], [10, 24], [6, 19], [2, 24]], '#5a1018'); P.circ(g, 6, 10, 2.5, '#ffcf4a'); });
    prop('pillar', 14, 48, (g) => { P.rect(g, 2, 4, 10, 42, '#4a4458'); P.rect(g, 0, 0, 14, 5, '#5a5468'); P.rect(g, 0, 44, 14, 4, '#5a5468'); P.rect(g, 4, 6, 2, 38, '#5a5468'); });
    prop('house', 72, 60, (g) => {
      P.rect(g, 6, 26, 60, 34, '#c8b08a');
      for (let y = 30; y < 60; y += 8) P.rect(g, 6, y, 60, 1, '#a8906a');
      P.rect(g, 6, 26, 3, 34, '#6a4a2a'); P.rect(g, 63, 26, 3, 34, '#6a4a2a');
      P.poly(g, [[0, 28], [36, 2], [72, 28]], '#a8402e');
      for (let y = 8; y < 28; y += 5) P.line(g, 36 - (y - 2) * 1.35, y, 36 + (y - 2) * 1.35, y, '#8a3020', 1);
      P.rect(g, 30, 40, 12, 20, '#5a3a1e');
      P.rect(g, 14, 34, 9, 8, '#ffd27a'); P.rect(g, 49, 34, 9, 8, '#ffd27a');
      P.rect(g, 18, 34, 1, 8, '#6a4a2a'); P.rect(g, 53, 34, 1, 8, '#6a4a2a');
      P.rect(g, 52, 4, 6, 14, '#7a6a5a');
    });
    prop('well', 26, 26, (g) => {
      P.rect(g, 3, 16, 20, 10, '#7a7a84'); P.rect(g, 3, 16, 20, 2, '#9a9aa4');
      P.rect(g, 4, 2, 2, 14, '#5a3a1e'); P.rect(g, 20, 2, 2, 14, '#5a3a1e');
      P.poly(g, [[1, 4], [13, -2], [25, 4]], '#a8402e');
    });
    // cristais elementais
    for (const el of DL.ELEMENTS) {
      const col = DL.ELEM[el].color;
      prop('crystal_' + el, 14, 22, (g) => {
        P.poly(g, [[7, 0], [13, 8], [10, 21], [4, 21], [1, 8]], col);
        P.poly(g, [[7, 0], [9, 8], [7, 21], [4, 21], [1, 8]], U.shade(col, 0.4));
      });
    }
  };

  // ---- Ícones (16x16) ---------------------------------------------------------------
  S.icons = {};
  function icon(key, fn) {
    const { c, g } = P.canvas(16, 16);
    fn(g);
    P.finalize(c, { outline: '#0c0810', shade: true });
    S.icons[key] = c;
  }
  S.iconFor = function (key, col) {
    const k = key + (col || '');
    if (S.icons[k]) return S.icons[k];
    const base = S.icons[key];
    if (!base || !col) return base;
    return (S.icons[k] = P.tint(base, col, 0.35));
  };
  S.buildIcons = function () {
    icon('sword', (g) => { P.line(g, 3, 13, 12, 4, '#dfe6ef', 2.4); P.line(g, 4, 9, 8, 13, '#c9962e', 2); P.line(g, 2, 14, 4, 12, '#5a3a1e', 2); P.line(g, 5, 11, 12, 4, '#ffffff', 0.8); });
    icon('greatsword', (g) => { P.line(g, 3, 13, 13, 3, '#c8ccd8', 3.4); P.line(g, 3, 9, 8, 14, '#8e1e2a', 2); });
    icon('bow', (g) => { g.strokeStyle = '#a8743c'; g.lineWidth = 2.2; g.beginPath(); g.arc(4, 8, 8, -1.2, 1.2); g.stroke(); P.line(g, 7, 1, 7, 15, '#f0e8d0', 0.9); P.line(g, 3, 8, 14, 8, '#d9c08a', 1); P.poly(g, [[14, 6], [16, 8], [14, 10]], '#dfe6ef'); });
    icon('staff', (g) => { P.line(g, 3, 15, 11, 4, '#7a4a22', 2); P.circ(g, 12, 3.5, 3, '#7fd8ff'); P.px(g, 11, 2, '#ffffff'); });
    icon('katana', (g) => { P.curve(g, [[3, 13], [8, 8], [14, 2]], '#eef3f8', 1.8); P.line(g, 1, 15, 4, 12, '#16121c', 2.2); P.line(g, 3, 11, 5, 13, '#c9962e', 1.5); });
    icon('spear', (g) => { P.line(g, 2, 14, 12, 4, '#7a4a22', 1.8); P.poly(g, [[15, 1], [10, 4], [12, 6]], '#dfe6ef'); P.line(g, 10, 5, 12, 7, '#c0392b', 1); });
    icon('hammer', (g) => { P.line(g, 3, 14, 10, 7, '#7a4a22', 2); P.poly(g, [[7, 3], [12, 1], [15, 6], [10, 9]], '#c8ccd8'); P.line(g, 9, 3, 13, 7, '#d9a53a', 1); });
    icon('armadura', (g) => { P.poly(g, [[3, 2], [13, 2], [14, 6], [12, 7], [12, 14], [4, 14], [4, 7], [2, 6]], '#9aa7b8'); P.rect(g, 6, 2, 4, 3, '#5b6577'); P.rect(g, 7, 6, 2, 7, '#c6d0dc'); });
    icon('runa', (g) => { P.ell(g, 8, 8, 6, 7, '#6a6a7a'); P.line(g, 6, 4, 10, 8, '#7fd8ff', 1.3); P.line(g, 10, 8, 6, 12, '#7fd8ff', 1.3); P.line(g, 6, 4, 6, 12, '#7fd8ff', 1.3); });
    icon('amuleto', (g) => { P.curve(g, [[3, 1], [8, 7], [13, 1]], '#c9962e', 1.2); P.poly(g, [[8, 6], [12, 10], [8, 15], [4, 10]], '#d9342b'); P.px(g, 7, 9, '#ffffff'); });
    icon('pocao_vida', (g) => { P.rect(g, 6, 1, 4, 4, '#c8b08a'); P.ell(g, 8, 10, 5.5, 5.5, '#e0303a'); P.px(g, 6, 8, '#ffffff'); });
    icon('pocao_mana', (g) => { P.rect(g, 6, 1, 4, 4, '#c8b08a'); P.ell(g, 8, 10, 5.5, 5.5, '#3a6aff'); P.px(g, 6, 8, '#ffffff'); });
    icon('elixir', (g) => { P.rect(g, 6, 1, 4, 4, '#c8b08a'); P.ell(g, 8, 10, 5.5, 5.5, '#ffcf3a'); P.px(g, 6, 8, '#ffffff'); P.px(g, 10, 11, '#ffffff'); });
    icon('ouro', (g) => { P.circ(g, 8, 8, 6, '#ffcf3a'); P.circ(g, 8, 8, 4, '#e0a020'); P.rect(g, 7, 5, 2, 6, '#fff0a0'); });
    icon('xp', (g) => { P.poly(g, [[8, 1], [15, 8], [8, 15], [1, 8]], '#7affb0'); P.poly(g, [[8, 4], [12, 8], [8, 12], [4, 8]], '#d0ffe8'); });
    icon('chave', (g) => { P.circ(g, 5, 5, 3.5, '#ffcf3a'); P.line(g, 7, 7, 14, 14, '#ffcf3a', 2); P.line(g, 12, 12, 14, 10, '#ffcf3a', 1.5); });
    icon('mapa', (g) => { P.rect(g, 2, 3, 12, 10, '#e8d8b0'); P.line(g, 5, 4, 10, 11, '#a8402e', 1); P.px(g, 10, 11, '#d9342b'); });
    icon('ultimate', (g) => { P.poly(g, [[8, 0], [10, 6], [16, 6], [11, 10], [13, 16], [8, 12], [3, 16], [5, 10], [0, 6], [6, 6]], '#ffcf3a'); P.circ(g, 8, 8, 2.5, '#ffffff'); });
    icon('combo', (g) => { P.circ(g, 6, 8, 4.5, '#ff6a1f'); P.circ(g, 10, 8, 4.5, '#7fd8ff'); P.circ(g, 8, 8, 2.5, '#ffffff'); });
    icon('escudo', (g) => { P.poly(g, [[2, 2], [14, 2], [14, 8], [8, 15], [2, 8]], '#3a6fd8'); P.line(g, 8, 3, 8, 13, '#f2d27a', 1.5); P.line(g, 3, 6, 13, 6, '#f2d27a', 1.5); });
    icon('dragao', (g) => { P.ell(g, 7, 9, 5, 4, '#e0662a'); P.circ(g, 12, 5, 3, '#e0662a'); P.poly(g, [[6, 7], [2, 1], [9, 5]], '#b8452a'); P.px(g, 13, 4, '#3aa0ff'); });
    icon('relampago', (g) => { P.poly(g, [[9, 0], [3, 9], [8, 9], [6, 16], [13, 6], [8, 6], [11, 0]], '#ffe94a'); });
    icon('chama', (g) => { P.poly(g, [[8, 0], [13, 8], [12, 13], [8, 16], [4, 13], [3, 8], [6, 4]], '#ff6a1f'); P.poly(g, [[8, 6], [11, 11], [8, 15], [5, 11]], '#ffd23f'); });
    icon('rocha', (g) => { P.poly(g, [[2, 14], [4, 6], [8, 2], [13, 5], [15, 14]], '#a8743c'); P.line(g, 6, 8, 9, 12, '#6a4a2a', 1); P.poly(g, [[8, 2], [9, 5], [6, 6]], '#6bbf3a'); });
    icon('vento', (g) => { P.curve(g, [[1, 5], [10, 5], [13, 2]], '#bff4e8', 1.6); P.curve(g, [[1, 9], [12, 9], [15, 12]], '#7fd8ff', 1.6); P.curve(g, [[3, 13], [8, 13]], '#bff4e8', 1.4); });
    icon('sol', (g) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; P.line(g, 8, 8, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, '#ffd86b', 1.3); } P.circ(g, 8, 8, 4, '#fff6c2'); });
    icon('trevas', (g) => { P.circ(g, 8, 8, 7, '#8a3cff'); P.circ(g, 10, 6, 6, '#1a0a26'); P.px(g, 5, 9, '#ff3b6a'); });
    // ---- expansão: novos equipamentos, materiais e símbolos divinos ----
    icon('capacete', (g) => { P.poly(g, [[3, 10], [3, 6], [6, 2], [10, 2], [13, 6], [13, 10]], '#9aa7b8'); P.rect(g, 3, 9, 10, 3, '#5b6577'); P.rect(g, 7, 6, 2, 6, '#2a2a34'); P.px(g, 8, 1, '#d23a2e'); });
    icon('botas', (g) => { P.poly(g, [[4, 2], [9, 2], [9, 10], [14, 11], [14, 14], [4, 14]], '#7a4a22'); P.rect(g, 4, 12, 10, 2, '#3a2618'); P.rect(g, 4, 4, 5, 1, '#c9962e'); });
    icon('anel', (g) => { g.strokeStyle = '#e0b040'; g.lineWidth = 2.2; g.beginPath(); g.arc(8, 10, 4.5, 0, Math.PI * 2); g.stroke(); P.poly(g, [[8, 1], [11, 4], [8, 7], [5, 4]], '#5af0ff'); P.px(g, 7, 3, '#ffffff'); });
    icon('tridente', (g) => { P.line(g, 3, 15, 11, 5, '#c9962e', 1.8); P.line(g, 9, 3, 13, 7, '#7fe0ff', 1.6); P.line(g, 11, 5, 15, 1, '#7fe0ff', 1.6); P.line(g, 9, 3, 9, 0, '#7fe0ff', 1.4); P.line(g, 13, 7, 16, 7, '#7fe0ff', 1.4); });
    icon('foice', (g) => { P.line(g, 4, 15, 9, 2, '#3a2a3a', 1.8); P.curve(g, [[9, 2], [14, 3], [15, 8]], '#c8c0e0', 2); P.px(g, 14, 4, '#8a3cff'); });
    icon('machado', (g) => { P.line(g, 3, 15, 11, 4, '#6a3a1e', 2); P.poly(g, [[9, 1], [15, 3], [15, 9], [11, 7]], '#c8ccd4'); P.line(g, 15, 3, 15, 9, '#ff3a2a', 1); });
    icon('egide', (g) => { P.circ(g, 8, 8, 7, '#c9962e'); P.circ(g, 8, 8, 5, '#e8e2d0'); P.circ(g, 8, 8, 2.5, '#5a7aa0'); P.px(g, 8, 8, '#ffffff'); });
    icon('martelo_forja', (g) => { P.line(g, 3, 14, 10, 7, '#5a3a1e', 2.2); P.poly(g, [[6, 3], [12, 0], [16, 6], [10, 9]], '#3a3a44'); P.line(g, 8, 4, 13, 8, '#ff7a1a', 1.2); });
    icon('fragmento', (g) => { P.poly(g, [[8, 1], [13, 6], [11, 15], [5, 15], [3, 6]], '#8a94a4'); P.poly(g, [[8, 1], [10, 6], [8, 12], [5, 6]], '#c6d0dc'); });
    icon('essencia', (g) => { P.circ(g, 8, 9, 5.5, '#5af0ff'); P.circ(g, 8, 9, 3, '#e8ffff'); P.poly(g, [[8, 0], [10, 4], [6, 4]], '#5af0ff'); });
    icon('divino', (g) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; P.line(g, 8, 8, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, '#5af0ff', 1.2); } P.circ(g, 8, 8, 3.5, '#fff6c2'); P.px(g, 8, 8, '#ffffff'); });
    icon('pergaminho', (g) => { P.rect(g, 3, 3, 10, 11, '#e8d8b0'); P.rect(g, 2, 2, 12, 2, '#a8743c'); P.rect(g, 2, 13, 12, 2, '#a8743c'); P.line(g, 5, 6, 11, 6, '#7a5a3a', 1); P.line(g, 5, 9, 10, 9, '#7a5a3a', 1); });
    icon('caveira', (g) => { P.circ(g, 8, 7, 5.5, '#e6e1cf'); P.rect(g, 5, 11, 6, 3, '#e6e1cf'); P.rect(g, 5, 6, 2, 2, '#16121c'); P.rect(g, 9, 6, 2, 2, '#16121c'); });
  };
  S.ELEM_ICON = { raio: 'relampago', fogo: 'chama', terra: 'rocha', ar: 'vento', luz: 'sol', trevas: 'trevas' };

  S.buildAll = function () {
    S.buildHeroes();
    S.buildProps();
    S.buildIcons();
  };
})();
