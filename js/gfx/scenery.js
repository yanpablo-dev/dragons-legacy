/* =========================================================================
 * Gráficos: cenário detalhado dos mapas (DL.Scenery).
 * - Acabamento das bordas do terreno por tema (grama pendente, neve,
 *   brasas, musgo, cristais) e brilho na quina superior.
 * - Vegetação/gelo/estalactites/correntes pendurados sob plataformas.
 * - Marcos de paisagem por região (árvores gigantes, ruínas, cristais,
 *   torres de gelo, arcos góticos, costelas de dragão...) atrás do terreno.
 * - Plantas e cogumelos luminosos, cachoeiras de lava, rochas flutuantes.
 * - Primeiro plano em silhueta (paralaxe), feixes de luz e vinheta.
 * Tudo é pré-renderizado por fase e respeita a qualidade gráfica.
 * ========================================================================= */
(function () {
  const U = DL.U, P = DL.Paint, T = DL.TILE, FX = DL.FX;
  const Sc = (DL.Scenery = {});

  const PAL = {
    village: { grass: '#6ac04a', grass2: '#4a9a3a', flower: ['#ff8ac8', '#ffd23f', '#ffffff'], hang: 'vine', fg: '#1a2a14', ray: '#fff6c2' },
    forest: { grass: '#3a8a3a', grass2: '#2a6a2a', flower: ['#c88aff', '#7affe0'], hang: 'vine', fg: '#0a140c', ray: '#c8ffb0', glowShroom: '#7affe0' },
    mountain: { grass: '#7a9a4a', grass2: '#5a7a3a', flower: ['#ffffff'], hang: 'root', fg: '#1a1a20', ray: '#fff6dc' },
    cave: { cap: '#3a1a12', ember: '#ff6a1a', hang: 'stalactite', hangCol: '#5a3a2a', fg: '#0a0504' },
    frozen: { cap: '#f0f8ff', cap2: '#c8e8ff', hang: 'icicle', hangCol: '#bff4ff', fg: '#0e1a2a', ray: '#e0f4ff' },
    castle: { cap: '#4a4a5a', moss: '#3a5a3a', hang: 'chain', hangCol: '#5a5a66', fg: '#0a0810' },
    abyss: { cap: '#2a1a3a', crystal: '#a45cff', hang: 'stalactite', hangCol: '#3a2a4a', fg: '#05030a', glowShroom: '#c88aff' },
    lair: { cap: '#2a1414', ember: '#ff3a1a', hang: 'stalactite', hangCol: '#3a1a1a', fg: '#080404' },
  };

  /** Chamado ao final da construção da fase. */
  Sc.build = function (L) {
    const th = L.R.theme, pal = PAL[th] || PAL.village;
    const rnd = U.rng(L.R.id * 977 + (L.mode === 'boss' ? 3 : L.mode === 'secret' ? 7 : 0));
    L.scn = { th, pal, land: [], glows: [], falls: [], floaters: [] };
    if (!L.tileCanvas) return;
    decorateTiles(L, pal, th, rnd);
    if (FX.quality === 0) return;
    // marcos de paisagem (atrás do terreno)
    const gtop = L.gtop || [];
    const step = L.mode === 'boss' ? 9 : 14;
    for (let tx = 6; tx < L.w - 6; tx += step + Math.floor(rnd() * 10)) {
      const gy = gtop[tx];
      if (gy === undefined || gy >= L.h) continue;
      L.scn.land.push({ x: tx * T + 8, y: gy * T, kind: Math.floor(rnd() * 3), s: 0.8 + rnd() * 0.5, flip: rnd() < 0.5 });
    }
    // plantas luminosas
    if (pal.glowShroom) for (let tx = 4; tx < L.w - 4; tx += 4 + Math.floor(rnd() * 7)) {
      const gy = gtop[tx];
      if (gy === undefined || gy >= L.h || L.get(tx, gy - 1) !== 0) continue;
      L.scn.glows.push({ x: tx * T + Math.floor(rnd() * 12) + 2, y: gy * T, n: 1 + Math.floor(rnd() * 3), ph: rnd() * 6 });
    }
    // cachoeiras de lava (cavernas e covil) e rochas flutuantes (abismo)
    if (th === 'cave' || th === 'lair') for (let k = 0; k < Math.floor(L.w / 40); k++) L.scn.falls.push({ x: (20 + k * 40 + Math.floor(rnd() * 20)) * T, w: 6 + Math.floor(rnd() * 6) });
    if (th === 'abyss' || th === 'lair') for (let k = 0; k < Math.floor(L.w / 18); k++) L.scn.floaters.push({ x: (k * 18 + rnd() * 14) * T, y: 30 + rnd() * 80, s: 0.6 + rnd() * 0.8, ph: rnd() * 6 });
    // primeiro plano
    L.scn.fg = buildForeground(th, pal);
  };

  // ---- acabamento do terreno ------------------------------------------------------------------
  function decorateTiles(L, pal, th, rnd) {
    const g = L.tileCanvas.getContext('2d');
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const v = L.get(tx, ty);
      const x = tx * T, y = ty * T;
      if (v === 1 && (ty === 0 || L.get(tx, ty - 1) === 0)) {
        // quina iluminada
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x, y, T, 1);
        // sombra interna logo abaixo da superfície
        const gr = g.createLinearGradient(0, y + 4, 0, y + T * 2);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
        g.fillStyle = gr; g.fillRect(x, y + 4, T, T * 2);
        if (pal.grass) {
          for (let i = 0; i < 7; i++) { const bx = x + i * 2.3 + rnd(); const h = 1 + rnd() * 3; g.fillStyle = i % 2 ? pal.grass : pal.grass2; g.fillRect(Math.round(bx), y - Math.round(h) + 1, 1, Math.round(h)); }
          if (L.get(tx - 1, ty) === 0) { g.fillStyle = pal.grass2; g.fillRect(x - 1, y, 1, 3 + Math.floor(rnd() * 3)); }
          if (L.get(tx + 1, ty) === 0) { g.fillStyle = pal.grass2; g.fillRect(x + T, y, 1, 3 + Math.floor(rnd() * 3)); }
          if (pal.flower && rnd() < 0.12) { g.fillStyle = pal.flower[Math.floor(rnd() * pal.flower.length)]; g.fillRect(x + 3 + Math.floor(rnd() * 10), y - 3, 2, 2); }
        } else if (th === 'frozen') {
          g.fillStyle = pal.cap; g.fillRect(x, y - 1, T, 3);
          g.fillStyle = pal.cap2; g.fillRect(x, y + 2, T, 1);
          if (rnd() < 0.3) { g.fillStyle = pal.cap; g.fillRect(x + 2 + Math.floor(rnd() * 12), y + 2, 2, 2 + Math.floor(rnd() * 3)); }
        } else if (pal.ember) {
          g.fillStyle = pal.cap; g.fillRect(x, y, T, 2);
          if (rnd() < 0.25) { g.fillStyle = pal.ember; const cx = x + 2 + Math.floor(rnd() * 10); g.fillRect(cx, y + 3, 1, 4); g.fillRect(cx + 1, y + 6, 2, 1); }
        } else if (th === 'castle') {
          g.fillStyle = pal.cap; g.fillRect(x, y, T, 2);
          if (rnd() < 0.2) { g.fillStyle = pal.moss; g.fillRect(x + Math.floor(rnd() * 8), y - 1, 4 + Math.floor(rnd() * 5), 2); }
        } else if (th === 'abyss') {
          g.fillStyle = pal.cap; g.fillRect(x, y, T, 2);
          if (rnd() < 0.15) { g.fillStyle = pal.crystal; const cx = x + 3 + Math.floor(rnd() * 9); g.beginPath(); g.moveTo(cx, y + 1); g.lineTo(cx + 2, y - 5); g.lineTo(cx + 4, y + 1); g.fill(); }
        }
      }
      // pendentes sob plataformas e tetos
      if ((v === 2 || (v === 1 && ty > 0)) && ty < L.h - 1 && L.get(tx, ty + 1) === 0 && rnd() < (v === 2 ? 0.45 : 0.3)) {
        const hx = x + 2 + Math.floor(rnd() * 11), hy = y + T, len = 3 + Math.floor(rnd() * 8);
        switch (pal.hang) {
          case 'vine': g.fillStyle = pal.grass2; for (let k = 0; k < len; k++) g.fillRect(hx + Math.round(Math.sin(k * 0.8) * 0.8), hy + k, 1, 1); if (rnd() < 0.4) { g.fillStyle = pal.grass; g.fillRect(hx - 1, hy + len - 1, 3, 2); } break;
          case 'root': g.fillStyle = '#5a4030'; for (let k = 0; k < len * 0.6; k++) g.fillRect(hx + (k % 3 === 2 ? 1 : 0), hy + k, 1, 1); break;
          case 'icicle': g.fillStyle = pal.hangCol; g.beginPath(); g.moveTo(hx - 1.5, hy); g.lineTo(hx + 1.5, hy); g.lineTo(hx, hy + len); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(hx - 1, hy, 1, Math.max(1, len / 3)); break;
          case 'stalactite': g.fillStyle = pal.hangCol; g.beginPath(); g.moveTo(hx - 2.5, hy); g.lineTo(hx + 2.5, hy); g.lineTo(hx, hy + len * 0.8); g.fill(); break;
          case 'chain': if (v === 2) { g.fillStyle = pal.hangCol; for (let k = 0; k < len + 4; k += 2) g.fillRect(hx, hy + k, 1, 1); } break;
        }
      }
    }
  }

  // ---- marcos de paisagem (desenhados em canvases reaproveitáveis) ----------------------------
  const cache = {};
  function landmark(th, kind) {
    const k = th + kind;
    if (cache[k]) return cache[k];
    const { c, g } = P.canvas(120, 120);
    const bx = 60, by = 120;
    const shade = (col, f) => U.mix(col, '#000000', f);
    switch (th) {
      case 'village': case 'forest': case 'mountain': {
        const dark = th === 'forest', mount = th === 'mountain';
        if (kind < 2 && !mount) { // árvore grande
          const trunk = dark ? '#2a1e18' : '#4a3424', leaf = dark ? '#1e3a22' : '#3a7a34', leaf2 = dark ? '#2a4a2a' : '#4a9a40';
          P.poly(g, [[bx - 5, by], [bx + 5, by], [bx + 3, by - 50], [bx - 3, by - 50]], trunk);
          P.line(g, bx, by - 40, bx - 18, by - 62, trunk, 3); P.line(g, bx, by - 46, bx + 16, by - 66, trunk, 3);
          for (const [ox, oy, r] of [[-20, -66, 16], [18, -70, 17], [0, -80, 20], [-8, -58, 13], [12, -56, 12]]) { P.circ(g, bx + ox, by + oy, r, leaf); P.circ(g, bx + ox - 3, by + oy - 4, r * 0.6, leaf2); }
          if (dark) for (let i = 0; i < 4; i++) P.line(g, bx - 22 + i * 14, by - 56, bx - 22 + i * 14 + 1, by - 40 + (i % 2) * 6, '#3a5a3a', 1);
        } else if (kind === 2 || mount) { // ruína / rochedo
          if (mount && kind === 0) { // pinheiro
            P.rect(g, bx - 2, by - 14, 4, 14, '#3a2a1e');
            for (let i = 0; i < 4; i++) P.poly(g, [[bx - 16 + i * 3, by - 10 - i * 14], [bx + 16 - i * 3, by - 10 - i * 14], [bx, by - 32 - i * 14]], i % 2 ? '#2a5a3a' : '#2a4a32');
          } else if (mount && kind === 1) { // cabeça de gigante em pedra
            P.poly(g, [[bx - 26, by], [bx + 26, by], [bx + 22, by - 46], [bx, by - 58], [bx - 22, by - 46]], '#6a6670');
            P.rect(g, bx - 14, by - 36, 8, 5, '#3a3640'); P.rect(g, bx + 6, by - 36, 8, 5, '#3a3640');
            P.poly(g, [[bx - 4, by - 30], [bx + 4, by - 30], [bx, by - 20]], '#5a5660');
            P.rect(g, bx - 10, by - 14, 20, 3, '#3a3640');
            P.line(g, bx + 10, by - 50, bx + 18, by - 20, '#4a4650', 1);
          } else { // arco em ruínas
            P.rect(g, bx - 28, by - 54, 9, 54, '#8a8478'); P.rect(g, bx + 19, by - 40, 9, 40, '#8a8478');
            P.poly(g, [[bx - 28, by - 54], [bx - 10, by - 62], [bx + 4, by - 60], [bx - 19, by - 50]], '#9a9488');
            for (let i = 0; i < 5; i++) P.rect(g, bx - 28, by - 50 + i * 10, 9, 1, '#6a6458');
            P.rect(g, bx - 34, by - 6, 14, 6, '#7a7468');
          }
        }
        break;
      }
      case 'cave': case 'lair': {
        const col = th === 'cave' ? '#ff6a1a' : '#ff2a1a';
        if (kind === 0) { // cristais de fogo
          for (const [ox, h, w] of [[-12, 30, 7], [0, 46, 9], [11, 34, 7], [-4, 22, 6]]) { P.poly(g, [[bx + ox - w / 2, by], [bx + ox + w / 2, by], [bx + ox + w / 4, by - h], [bx + ox, by - h - 6], [bx + ox - w / 4, by - h]], shade(col, 0.25)); P.poly(g, [[bx + ox - 1, by], [bx + ox + w / 4, by - h + 2], [bx + ox, by - h - 4]], U.mix(col, '#ffffff', 0.4)); }
        } else if (kind === 1) { // estalagmites
          for (const [ox, h] of [[-18, 40], [-4, 62], [12, 34], [22, 22]]) P.poly(g, [[bx + ox - 7, by], [bx + ox + 7, by], [bx + ox + 1, by - h], [bx + ox - 1, by - h]], th === 'cave' ? '#3a2018' : '#2a1414');
        } else { // ossada / costela
          for (let i = 0; i < 5; i++) { g.strokeStyle = '#d8d0b8'; g.lineWidth = 3; g.beginPath(); g.arc(bx - 30 + i * 14, by, 26 - i * 2, Math.PI * 1.05, Math.PI * 1.6); g.stroke(); }
          P.rect(g, bx - 36, by - 4, 70, 4, '#c8c0a8');
          P.circ(g, bx + 36, by - 8, 7, '#d8d0b8'); P.rect(g, bx + 33, by - 10, 2, 2, '#1a0a0a');
        }
        break;
      }
      case 'frozen': {
        if (kind === 0) { for (const [ox, h] of [[-14, 50], [0, 74], [14, 42]]) { P.poly(g, [[bx + ox - 8, by], [bx + ox + 8, by], [bx + ox, by - h]], '#8ad0f0'); P.poly(g, [[bx + ox - 2, by], [bx + ox + 3, by], [bx + ox, by - h + 6]], '#e0f8ff'); } }
        else if (kind === 1) { // árvore congelada
          P.rect(g, bx - 2, by - 40, 4, 40, '#5a6a7a');
          for (const [x1, y1] of [[-14, -56], [12, -60], [-8, -66], [6, -48]]) P.line(g, bx, by - 34, bx + x1, by + y1, '#6a7a8a', 2);
          for (const [x1, y1] of [[-14, -56], [12, -60], [-8, -66]]) P.circ(g, bx + x1, by + y1, 4, '#f0f8ff');
        } else { P.ell(g, bx, by, 34, 12, '#e8f4ff'); P.ell(g, bx - 10, by - 6, 18, 9, '#f8fcff'); P.rect(g, bx + 12, by - 30, 3, 26, '#7a5a3a'); P.poly(g, [[bx + 15, by - 30], [bx + 30, by - 26], [bx + 15, by - 22]], '#c03030'); }
        break;
      }
      case 'castle': {
        if (kind === 0) { // arco gótico
          P.rect(g, bx - 30, by - 70, 10, 70, '#3a3848'); P.rect(g, bx + 20, by - 70, 10, 70, '#3a3848');
          g.strokeStyle = '#3a3848'; g.lineWidth = 8; g.beginPath(); g.moveTo(bx - 25, by - 70); g.quadraticCurveTo(bx, by - 110, bx + 25, by - 70); g.stroke();
          P.rect(g, bx - 8, by - 64, 16, 30, '#5a2a6a'); P.poly(g, [[bx - 8, by - 34], [bx, by - 28], [bx + 8, by - 34]], '#5a2a6a');
          P.rect(g, bx - 2, by - 58, 4, 4, '#ffd23f');
        } else if (kind === 1) { // lápides
          for (const [ox, h] of [[-22, 16], [-4, 20], [16, 14]]) { P.rect(g, bx + ox - 5, by - h, 10, h, '#5a5a66'); P.circ(g, bx + ox, by - h, 5, '#5a5a66'); P.rect(g, bx + ox - 1, by - h - 1, 2, 7, '#3a3a44'); P.rect(g, bx + ox - 3, by - h + 1, 6, 2, '#3a3a44'); }
        } else { // grade de ferro
          for (let i = 0; i < 9; i++) { P.rect(g, bx - 36 + i * 9, by - 34, 2, 34, '#2a2a34'); P.poly(g, [[bx - 37 + i * 9, by - 34], [bx - 35 + i * 9, by - 40], [bx - 33 + i * 9, by - 34]], '#2a2a34'); }
          P.rect(g, bx - 36, by - 28, 74, 2, '#2a2a34'); P.rect(g, bx - 36, by - 8, 74, 2, '#2a2a34');
        }
        break;
      }
      case 'abyss': {
        if (kind === 0) for (const [ox, h, w] of [[-10, 40, 8], [4, 58, 10], [16, 30, 7]]) { P.poly(g, [[bx + ox - w / 2, by], [bx + ox + w / 2, by], [bx + ox, by - h]], '#5a2a8a'); P.poly(g, [[bx + ox - 1, by], [bx + ox + w / 3, by], [bx + ox, by - h + 4]], '#c88aff'); }
        else if (kind === 1) { P.rect(g, bx - 8, by - 60, 16, 60, '#3a3048'); P.rect(g, bx - 11, by - 64, 22, 5, '#4a4058'); P.poly(g, [[bx - 8, by - 60], [bx + 8, by - 60], [bx + 4, by - 76], [bx - 6, by - 70]], '#3a3048'); for (let i = 0; i < 4; i++) P.rect(g, bx - 8, by - 52 + i * 12, 16, 1, '#2a2038'); }
        else { P.ell(g, bx, by - 2, 26, 6, '#2a1a3a'); for (let i = 0; i < 5; i++) P.circ(g, bx - 18 + i * 9, by - 6, 3, '#d8d0b8'); }
        break;
      }
    }
    cache[k] = c;
    return c;
  }

  // ---- primeiro plano --------------------------------------------------------------------------
  function buildForeground(th, pal) {
    const W2 = DL.VW * 2, H = 60;
    const { c, g } = P.canvas(W2, H);
    const rnd = U.rng(th.length * 131);
    const col = pal.fg;
    for (let x = 0; x < W2; x += 6 + Math.floor(rnd() * 30)) {
      const h = 10 + rnd() * 40;
      if (th === 'village' || th === 'forest' || th === 'mountain') {
        for (let i = 0; i < 6; i++) { const lx = x + i * 3; P.poly(g, [[lx, H], [lx + 4, H], [lx + 2 + (rnd() - 0.5) * 8, H - h * (0.5 + rnd() * 0.5)]], col); }
      } else if (th === 'castle') {
        if (rnd() < 0.3) { for (let k = 0; k < h; k += 3) P.rect(g, x, H - h + k, 2, 2, col); }
        else P.rect(g, x, H - h * 0.3, 10, h * 0.3, col);
      } else {
        P.poly(g, [[x - 10, H], [x + 10, H], [x + 2, H - h * 0.7], [x - 2, H - h * 0.8]], col);
      }
    }
    return c;
  }

  // ---- desenho ---------------------------------------------------------------------------------
  Sc.drawBack = function (g, cam, t, L) {
    const S = L.scn;
    if (!S || FX.quality === 0) return;
    // rochas flutuantes
    for (const f of S.floaters) {
      const x = f.x - cam.x * 0.85, y = f.y + Math.sin(t + f.ph) * 4 - cam.y * 0.4;
      if (x < -30 || x > DL.VW + 30) continue;
      P.poly(g, [[x - 10 * f.s, y], [x + 10 * f.s, y], [x + 6 * f.s, y + 6 * f.s], [x, y + 12 * f.s], [x - 6 * f.s, y + 6 * f.s]], '#2a2038');
      P.rect(g, x - 10 * f.s, y - 1, 20 * f.s, 2, '#4a3a5a');
      if (S.th === 'abyss') P.glow(g, x, y + 6, 10 * f.s, '#a45cff', 0.25);
    }
    // cachoeiras de lava
    for (const f of S.falls) {
      const x = f.x - cam.x;
      if (x < -20 || x > DL.VW + 20) continue;
      const gr = g.createLinearGradient(0, 0, 0, DL.VH);
      gr.addColorStop(0, 'rgba(255,90,20,0)'); gr.addColorStop(0.3, 'rgba(255,110,30,0.55)'); gr.addColorStop(1, 'rgba(255,200,60,0.75)');
      g.fillStyle = gr; g.fillRect(x, 0, f.w, DL.VH);
      for (let k = 0; k < 4; k++) { const yy = ((t * 80 + k * 50) % DL.VH); P.rect(g, x + 1, yy, f.w - 2, 6, 'rgba(255,230,120,0.5)'); }
      FX.light(f.x + f.w / 2, cam.y + DL.VH * 0.6, 70, '#ff6a1a', 0.45);
    }
    // marcos de paisagem
    for (const m of S.land) {
      const x = m.x - cam.x, y = m.y - cam.y;
      if (x < -90 || x > DL.VW + 90) continue;
      const img = landmark(S.th === 'lair' ? 'lair' : S.th, m.kind);
      g.save(); g.globalAlpha = 0.9; g.translate(Math.round(x), Math.round(y) + 2); if (m.flip) g.scale(-1, 1); g.scale(m.s, m.s);
      g.drawImage(img, -60, -120); g.restore();
      if ((S.th === 'cave' || S.th === 'lair') && m.kind === 0) FX.light(m.x, m.y - 24, 60, S.th === 'cave' ? '#ff6a1a' : '#ff2a1a', 0.5);
      if (S.th === 'abyss' && m.kind === 0) FX.light(m.x, m.y - 24, 50, '#a45cff', 0.5);
      if (S.th === 'castle' && m.kind === 0) FX.light(m.x, m.y - 56, 30, '#ffd23f', 0.4);
    }
  };
  /** Cogumelos/plantas luminosas: na camada dos objetos, à frente do terreno. */
  Sc.drawMid = function (g, cam, t, L) {
    const S = L.scn;
    if (!S || FX.quality === 0) return;
    const col = S.pal.glowShroom;
    for (const m of S.glows) {
      const x = m.x - cam.x, y = m.y - cam.y;
      if (x < -10 || x > DL.VW + 10) continue;
      const pulse = 0.6 + 0.4 * Math.sin(t * 2 + m.ph);
      for (let i = 0; i < m.n; i++) {
        const ox = i * 4 - (m.n - 1) * 2, h = 3 + ((i * 7 + m.x) % 3);
        P.rect(g, x + ox, y - h, 1, h, '#c8c0b0');
        P.ell(g, x + ox + 0.5, y - h, 2.5, 1.5, U.mix(col, '#ffffff', 0.2 * pulse));
      }
      FX.light(m.x, m.y - 4, 22 + 6 * pulse, col, 0.45);
    }
  };
  Sc.drawFront = function (g, cam, t, L, W) {
    const S = L.scn;
    if (!S || FX.quality === 0 || !S.fg || L.mode === 'boss') return;
    const w = S.fg.width, ox = -Math.floor((cam.x * 1.35) % w);
    g.globalAlpha = 0.92;
    g.drawImage(S.fg, ox, DL.VH - S.fg.height + 8);
    g.drawImage(S.fg, ox + w, DL.VH - S.fg.height + 8);
    g.globalAlpha = 1;
  };
  /** Feixes de luz (dia, ao ar livre) — antes da iluminação. */
  Sc.drawRays = function (g, cam, t, L, W) {
    const S = L.scn;
    if (!S || FX.quality < 2 || !S.pal.ray) return;
    const dark = DL.Env ? DL.Env.darkness(W) : L.R.dark || 0;
    if (dark > 0.35 || (W.env && !W.env.outdoor && S.th !== 'frozen')) return;
    const a = 0.07 * (1 - dark * 2.5);
    if (a <= 0) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 157 - cam.x * 0.2) % (DL.VW + 200) + DL.VW + 200) % (DL.VW + 200) - 100;
      const w = 18 + (i % 2) * 14, sway = Math.sin(t * 0.3 + i) * 10;
      const gr = g.createLinearGradient(0, 0, 0, DL.VH);
      gr.addColorStop(0, U.rgba(S.pal.ray, a * (1 + 0.3 * Math.sin(t * 0.7 + i)))); gr.addColorStop(1, U.rgba(S.pal.ray, 0));
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x + sway, 0); g.lineTo(x + w + sway, 0); g.lineTo(x + w + 70, DL.VH); g.lineTo(x + 70, DL.VH); g.fill();
    }
    g.restore();
  };
  let vig = null;
  Sc.drawVignette = function (g) {
    if (FX.quality === 0) return;
    if (!vig) {
      const { c, g: v } = P.canvas(DL.VW, DL.VH);
      const gr = v.createRadialGradient(DL.VW / 2, DL.VH / 2, DL.VH * 0.45, DL.VW / 2, DL.VH / 2, DL.VW * 0.62);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.42)');
      v.fillStyle = gr; v.fillRect(0, 0, DL.VW, DL.VH);
      vig = c;
    }
    g.drawImage(vig, 0, 0);
  };
})();
