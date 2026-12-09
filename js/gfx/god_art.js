/* =========================================================================
 * Arte: os deuses do Panteão desenhados em vetor (DL.GodArt).
 * Cada deus tem silhueta, traje, coroa, atributo sagrado e aura próprios:
 *   Zeus (raio e coroa de louros dourada), Poseidon (tridente e coroa de
 *   coral), Hades (elmo da invisibilidade e chamas da alma), Ares (armadura
 *   carmesim, elmo de crina, lança e escudo), Atena (elmo coríntio, égide
 *   com a górgona e coruja), Apolo (coroa solar e lira), Ártemis (diadema
 *   de lua e arco de prata), Hefesto (avental de couro, martelo e brasas),
 *   Hermes (pétaso alado, sandálias aladas e caduceu) e Deméter (coroa de
 *   trigo, foice e flores).
 * Desenho com origem nos pés; escala 1 ≈ 64 px de altura.
 * ========================================================================= */
(function () {
  const U = DL.U;
  const GA = (DL.GodArt = {});

  const STY = {
    zeus: { skin: '#f0c8a0', hair: '#f4f4ff', beard: '#f4f4ff', hairStyle: 'long', robe: '#f4f0e2', robe2: '#d8d0bc', trim: '#ffd23f', cape: '#3a6fd8', cape2: '#1e3f8a', bulk: 1.15, eyes: '#9ff3ff', crown: 'laurel', item: 'bolt', halo: 'storm', chest: 'bare' },
    poseidon: { skin: '#a8d0c8', hair: '#3a8a9a', beard: '#2a7a8a', hairStyle: 'wild', robe: '#2a6a8a', robe2: '#1e4a6a', trim: '#e0c060', cape: '#0e3a5a', cape2: '#082a42', bulk: 1.15, eyes: '#e0fbff', crown: 'coral', item: 'trident', halo: 'waves', chest: 'bare' },
    hades: { skin: '#c0c0d0', hair: '#2a1a3a', beard: '#2a1a3a', hairStyle: 'long', robe: '#3a2450', robe2: '#22143a', trim: '#b47cff', cape: '#5a2a7a', cape2: '#2a0e3a', bulk: 1.05, eyes: '#c88aff', crown: 'darkhelm', item: 'bident', halo: 'souls', chest: 'armor', armor: '#4a3a62', armor2: '#7a6a9a' },
    ares: { skin: '#d89a78', hair: '#3a1a10', beard: '#3a1a10', hairStyle: 'short', robe: '#8a1a1a', robe2: '#5a0e0e', trim: '#ffd23f', cape: '#a01818', cape2: '#600a0a', bulk: 1.2, eyes: '#ff6a4a', crown: 'plume', item: 'spearshield', halo: 'embers', chest: 'armor', armor: '#9a6a3a', armor2: '#d8a050', skirt: true },
    atena: { skin: '#f0d0b0', hair: '#5a3a1a', hairStyle: 'bun', robe: '#e8e2d4', robe2: '#c8c0ac', trim: '#5a7aa0', cape: '#3a5a8a', cape2: '#22385a', bulk: 0.95, eyes: '#e8d79a', crown: 'corinthian', item: 'aegis', halo: 'owl', chest: 'armor', armor: '#c8b070', armor2: '#f0dca0', female: true },
    apolo: { skin: '#f4d0a8', hair: '#ffd86b', hairStyle: 'curls', robe: '#fff6dc', robe2: '#e8d8a8', trim: '#ffb02a', cape: '#ff9a3a', cape2: '#c86a1a', bulk: 1, eyes: '#fff6c2', crown: 'sun', item: 'lyre', halo: 'sun', chest: 'bare' },
    artemis: { skin: '#e8d0c0', hair: '#c8c8d8', hairStyle: 'ponytail', robe: '#3a4a6a', robe2: '#26324a', trim: '#c8d8ff', cape: '#5a6a9a', cape2: '#3a4a6a', bulk: 0.9, eyes: '#c8d8ff', crown: 'moon', item: 'bow', halo: 'moon', chest: 'tunic', female: true, short: true },
    hefesto: { skin: '#c88a68', hair: '#2a1a10', beard: '#2a1a10', hairStyle: 'short', robe: '#5a3a2a', robe2: '#3a2618', trim: '#ff8a3a', cape: null, bulk: 1.3, eyes: '#ffb03b', crown: 'none', item: 'hammer', halo: 'forge', chest: 'apron', hunch: 2 },
    hermes: { skin: '#f0c8a0', hair: '#e0a040', hairStyle: 'short', robe: '#f0f4ff', robe2: '#c8d4e8', trim: '#7fd8ff', cape: '#e0c060', cape2: '#a08030', bulk: 0.9, eyes: '#ffffff', crown: 'petasos', item: 'caduceus', halo: 'wind', chest: 'tunic', short: true, wingedFeet: true },
    demeter: { skin: '#e8c0a0', hair: '#c08a3a', hairStyle: 'long', robe: '#5a8a3a', robe2: '#3a6a2a', trim: '#e0c060', cape: '#8ab04a', cape2: '#5a8030', bulk: 1, eyes: '#e0ffb0', crown: 'wheat', item: 'sickle', halo: 'flowers', chest: 'bare', female: true },
  };
  GA.STY = STY;

  // ---- primitivas -------------------------------------------------------------------------------
  function poly(g, pts, col) { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fill(); }
  function circ(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); g.fill(); }
  function ell(g, x, y, rx, ry, col, rot = 0) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); g.fill(); }
  function line(g, x0, y0, x1, y1, col, w) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  /** Lua crescente (recorte por clip, sem apagar o cenário). */
  function crescent(g, x, y, r, ox, oy, col) {
    g.save();
    g.beginPath(); g.rect(x - r * 3, y - r * 3, r * 6, r * 6); g.arc(x + ox, y + oy, r * 0.92, 0, Math.PI * 2, true); g.clip();
    circ(g, x, y, r, col);
    g.restore();
  }
  function glow(g, x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, U.rgba(col, a)); gr.addColorStop(1, U.rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

  /**
   * Desenha o deus. o: { scale, time, alpha, flip, pose ('idle'|'cast'), aura }.
   */
  GA.draw = function (g, id, x, y, o = {}) {
    const st = STY[id], Gd = DL.GODS[id];
    if (!st || !Gd) return;
    const s = o.scale || 1, t = o.time || 0, cast = o.pose === 'cast';
    g.save();
    g.globalAlpha *= o.alpha === undefined ? 1 : o.alpha;
    g.translate(x, y);
    if (o.flip) g.scale(-1, 1);
    g.scale(s, s);
    const bob = Math.sin(t * 1.8) * 1.2;
    g.translate(0, -3 + bob); // levita um pouco
    const B = st.bulk, sh = 9.5 * B, headY = -55 + (st.hunch || 0), col = Gd.color, col2 = Gd.color2;

    // ---- aura e auréola ----
    if (o.aura !== false) {
      glow(g, 0, -32, 46, col, 0.28 + 0.06 * Math.sin(t * 3));
      ell(g, 0, 3 - bob, 16, 3, 'rgba(0,0,0,0.25)');
    }
    halo(g, st.halo, 0, headY, t, col, col2);

    // ---- capa ----
    if (st.cape) {
      const w1 = Math.sin(t * 2.2) * 3, w2 = Math.sin(t * 2.2 + 1) * 4;
      poly(g, [[-sh + 1, -46], [sh - 1, -46], [sh + 6 + w1, -10], [sh + 3 + w2, 0], [-sh - 3 + w2, 0], [-sh - 6 + w1, -10]], st.cape2);
      poly(g, [[-sh + 2, -46], [sh - 2, -46], [sh + 3 + w1, -12], [-sh - 3 + w1, -12]], st.cape);
    }
    // ---- braço de trás (segura o atributo, exceto arqueira) ----
    const armBackUp = cast;
    const bx = -sh + 1, by = -45;
    const handB = armBackUp ? [bx - 6, by - 14] : [bx - 3, by + 15];
    line(g, bx, by, handB[0], handB[1], st.skin, 3.2 * B);
    // ---- pernas / saia / túnica ----
    if (st.short) {
      poly(g, [[-7 * B, -32], [7 * B, -32], [8.5 * B, -16], [-8.5 * B, -16]], st.robe);
      poly(g, [[-8.5 * B, -17], [8.5 * B, -17], [8.5 * B, -15.5], [-8.5 * B, -15.5]], st.trim);
      line(g, -3, -16, -3.5, -2, st.skin, 3.2); line(g, 3, -16, 3.5, -2, st.skin, 3.2);
      poly(g, [[-6, -6], [-1.5, -6], [-1, 0], [-6.5, 0]], '#6a4a2a'); poly(g, [[1.5, -6], [6, -6], [6.5, 0], [1, 0]], '#6a4a2a');
      if (st.wingedFeet) for (const fx of [-6, 6]) { const fl = Math.sin(t * 14) * 1.5; poly(g, [[fx, -4], [fx + (fx < 0 ? -6 : 6), -8 - fl], [fx + (fx < 0 ? -5 : 5), -3]], '#ffffff'); }
    } else {
      const sway = Math.sin(t * 1.5) * 1.5;
      poly(g, [[-7 * B, -32], [7 * B, -32], [10 * B + sway, 0], [-10 * B + sway, 0]], st.robe);
      // dobras
      g.globalAlpha *= 0.55;
      for (const fx of [-4, 0, 4]) line(g, fx * B, -28, fx * B * 1.5 + sway, -1, st.robe2, 1.2);
      g.globalAlpha /= 0.55;
      poly(g, [[-10 * B + sway, -2.5], [10 * B + sway, -2.5], [10 * B + sway, 0], [-10 * B + sway, 0]], st.trim);
      if (st.skirt) for (let i = -3; i <= 3; i++) poly(g, [[i * 2.6 - 1.2, -32], [i * 2.6 + 1.2, -32], [i * 3 + 1.2, -20], [i * 3 - 1.2, -20]], i % 2 ? st.armor : st.armor2);
    }
    // ---- tronco ----
    const waist = 6.5 * B;
    poly(g, [[-sh, -47], [sh, -47], [waist, -31], [-waist, -31]], st.chest === 'bare' ? st.robe : st.robe2);
    if (st.chest === 'bare') { // toga sobre um ombro
      poly(g, [[-sh, -47], [-sh + 5, -47], [waist, -31], [waist - 5, -31]], st.skin);
      line(g, -sh + 2, -46, waist - 1, -32, st.trim, 1.4);
    } else if (st.chest === 'armor') {
      poly(g, [[-sh + 1, -46], [sh - 1, -46], [waist - 0.5, -32], [-waist + 0.5, -32]], st.armor);
      line(g, 0, -45, 0, -33, st.armor2, 1);
      line(g, -sh + 3, -42, -2, -40, st.armor2, 1.2); line(g, sh - 3, -42, 2, -40, st.armor2, 1.2);
      circ(g, -sh + 1, -46, 3.2 * B, st.armor2); circ(g, sh - 1, -46, 3.2 * B, st.armor2);
    } else if (st.chest === 'apron') {
      poly(g, [[-sh, -47], [sh, -47], [waist, -31], [-waist, -31]], st.skin);
      poly(g, [[-5 * B, -42], [5 * B, -42], [7 * B, -14], [-7 * B, -14]], '#6a4a2a');
      line(g, -5 * B, -42, -sh + 2, -47, '#4a3018', 1.2); line(g, 5 * B, -42, sh - 2, -47, '#4a3018', 1.2);
      for (let i = 0; i < 3; i++) { const ex = Math.sin(t * 3 + i * 2) * 5, ey = -20 - ((t * 20 + i * 13) % 30); circ(g, ex, ey, 0.9, '#ffb03b'); }
    } else { // túnica
      line(g, -sh + 2, -46, waist - 1, -32, st.trim, 1.2);
    }
    poly(g, [[-waist - 0.5, -33], [waist + 0.5, -33], [waist + 0.5, -30.5], [-waist - 0.5, -30.5]], st.trim);
    // ---- cabeça ----
    line(g, 0, -47, 0, headY + 4, st.skin, 3.5);
    // cabelo de trás
    if (st.hairStyle === 'long' || st.hairStyle === 'wild') poly(g, [[-5.5, headY - 3], [5.5, headY - 3], [6.5 + (st.hairStyle === 'wild' ? Math.sin(t * 3) * 1.5 : 0), headY + 12], [-6.5, headY + 12]], st.hair);
    if (st.hairStyle === 'ponytail') { const pw = Math.sin(t * 3) * 2; line(g, 3, headY - 3, 7 + pw, headY + 10, st.hair, 2.6); }
    ell(g, 0, headY, 5.2, 6, st.skin);
    // cabelo da frente
    if (st.hairStyle === 'curls') for (let i = -2; i <= 2; i++) circ(g, i * 2.4, headY - 5 + Math.abs(i) * 0.8, 2.2, st.hair);
    else if (st.hairStyle === 'bun') { ell(g, 0, headY - 4, 5.4, 3, st.hair); circ(g, 4.5, headY - 6, 2.5, st.hair); }
    else ell(g, 0, headY - 4.2, 5.6, 2.8, st.hair);
    if (st.hairStyle === 'long' || st.hairStyle === 'wild') { poly(g, [[-5.5, headY - 3], [-3.5, headY - 3], [-4.5, headY + 6], [-6, headY + 6]], st.hair); poly(g, [[5.5, headY - 3], [3.5, headY - 3], [4.5, headY + 6], [6, headY + 6]], st.hair); }
    // barba
    if (st.beard) poly(g, [[-4.6, headY + 1], [4.6, headY + 1], [3 + (st.hairStyle === 'wild' ? 1 : 0), headY + 10], [0, headY + 12.5], [-3, headY + 10]], st.beard);
    // olhos brilhantes
    const blink = Math.floor(t * 0.7) % 7 === 0 && (t * 0.7) % 1 < 0.12;
    if (!blink) { circ(g, -1.9, headY - 0.5, 0.9, st.eyes); circ(g, 1.9, headY - 0.5, 0.9, st.eyes); glow(g, 0, headY - 0.5, 5, st.eyes, 0.35); }
    if (st.female && !st.beard) { circ(g, 0, headY + 3, 0.6, '#c06a6a'); }
    crown(g, st, headY, t, col);
    // ---- braço da frente + atributo ----
    const fx0 = sh - 1, fy0 = -45;
    const handF = cast ? [fx0 + 9, fy0 - 12] : [fx0 + 4, fy0 + 14];
    line(g, fx0, fy0, handF[0], handF[1], st.skin, 3.2 * B);
    if (st.chest === 'armor') circ(g, fx0, fy0, 3.2 * B, st.armor2);
    item(g, st.item, handF, handB, t, col, col2, cast, st);
    circ(g, handF[0], handF[1], 1.8 * B, st.skin);
    // ---- partículas sagradas ----
    for (let i = 0; i < 6; i++) {
      const a = t * 0.8 + i * 1.05, rr = 18 + (i % 3) * 5;
      circ(g, Math.cos(a) * rr, -30 + Math.sin(a * 1.3) * 22, 0.8 + (i % 2) * 0.5, i % 2 ? col : col2);
    }
    g.restore();
  };

  function halo(g, kind, x, y, t, col, col2) {
    g.save();
    switch (kind) {
      case 'storm':
        g.strokeStyle = U.rgba(col, 0.6); g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 6; i++) { const a = t * 0.6 + i * Math.PI / 3; const x0 = x + Math.cos(a) * 11, y0 = y + Math.sin(a) * 11; line(g, x0, y0, x0 + Math.cos(a) * 4 + Math.sin(t * 20 + i) * 1.5, y0 + Math.sin(a) * 4, col2, 1); }
        break;
      case 'sun':
        for (let i = 0; i < 12; i++) { const a = t * 0.3 + i * Math.PI / 6; poly(g, [[x + Math.cos(a - 0.12) * 9, y + Math.sin(a - 0.12) * 9], [x + Math.cos(a) * (15 + (i % 2) * 3), y + Math.sin(a) * (15 + (i % 2) * 3)], [x + Math.cos(a + 0.12) * 9, y + Math.sin(a + 0.12) * 9]], U.rgba(col, 0.8)); }
        circ(g, x, y, 9, U.rgba(col2, 0.5));
        break;
      case 'moon':
        glow(g, x, y - 2, 18, col, 0.35);
        crescent(g, x, y - 2, 11, 5, -3, U.rgba(col, 0.7));
        break;
      case 'souls':
        for (let i = 0; i < 5; i++) { const a = t * 1.2 + i * 1.25; const px = x + Math.cos(a) * 12, py = y + Math.sin(a) * 6 - 2; glow(g, px, py, 4, col, 0.7); circ(g, px, py, 1.2, '#ffffff'); }
        break;
      case 'waves':
        g.strokeStyle = U.rgba(col, 0.6); g.lineWidth = 1.4;
        for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; const r = 11 + k * 3 + Math.sin(a * 6 + t * 3) * 1; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
        break;
      case 'forge':
        glow(g, x, y + 30, 30, '#ff6a1a', 0.35);
        break;
      case 'owl': case 'embers': case 'wind': case 'flowers': {
        g.strokeStyle = U.rgba(col, 0.45); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke();
        if (kind === 'flowers') for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.4; circ(g, x + Math.cos(a) * 11, y + Math.sin(a) * 11, 1.4, i % 2 ? '#ff8ac8' : '#ffd23f'); }
        if (kind === 'embers') for (let i = 0; i < 5; i++) circ(g, x + Math.sin(t * 2 + i) * 14, y + 20 - ((t * 15 + i * 9) % 40), 0.9, '#ffb03b');
        if (kind === 'wind') for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; g.beginPath(); g.arc(x, y, 13 + i, a, a + 1); g.stroke(); }
        break;
      }
    }
    g.restore();
  }

  function crown(g, st, hy, t, col) {
    switch (st.crown) {
      case 'laurel':
        for (let i = 0; i < 5; i++) { ell(g, -5 + i * 0.4, hy - 4 + i * 1.2, 2, 1, '#ffd23f', -0.6); ell(g, 5 - i * 0.4, hy - 4 + i * 1.2, 2, 1, '#ffd23f', 0.6); }
        break;
      case 'coral':
        for (const [cx, h] of [[-4, 5], [-1.5, 7], [1.5, 7], [4, 5]]) { line(g, cx, hy - 4, cx, hy - 4 - h, '#e0c060', 1.3); circ(g, cx, hy - 4 - h, 1, '#ff8a8a'); }
        poly(g, [[-5.5, hy - 5], [5.5, hy - 5], [5.5, hy - 3], [-5.5, hy - 3]], '#e0c060');
        break;
      case 'darkhelm':
        poly(g, [[-6, hy + 1], [-6, hy - 6], [0, hy - 10], [6, hy - 6], [6, hy + 1], [3, hy + 1], [3, hy - 2], [-3, hy - 2], [-3, hy + 1]], '#2a2236');
        line(g, -5, hy - 7, -8, hy - 13, '#4a3a5a', 1.6); line(g, 5, hy - 7, 8, hy - 13, '#4a3a5a', 1.6);
        for (let i = 0; i < 3; i++) { const fy = hy - 10 - ((t * 18 + i * 5) % 12); glow(g, Math.sin(t * 4 + i) * 2, fy, 3, '#a45cff', 0.7); }
        break;
      case 'plume':
        poly(g, [[-6, hy + 2], [-6, hy - 5], [0, hy - 8], [6, hy - 5], [6, hy + 2], [2, hy + 2], [2, hy - 2], [-2, hy - 2], [-2, hy + 2]], '#c89a50');
        for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 - 0.9 + i * 0.25; poly(g, [[0, hy - 8], [Math.cos(a) * 11 - 3, hy - 8 + Math.sin(a) * 9 + Math.sin(t * 3 + i) * 0.6], [Math.cos(a + 0.2) * 11 - 3, hy - 8 + Math.sin(a + 0.2) * 9]], i % 2 ? '#c01818' : '#e02a2a'); }
        break;
      case 'corinthian':
        poly(g, [[-6, hy], [-6, hy - 6], [0, hy - 9], [6, hy - 6], [6, hy], [2.5, hy], [2.5, hy - 3], [-2.5, hy - 3], [-2.5, hy]], '#c8b070');
        for (let i = 0; i < 7; i++) poly(g, [[-1, hy - 9], [-6 + i * 1.2, hy - 15 - Math.sin(i / 6 * Math.PI) * 3], [1, hy - 9]], '#5a7aa0');
        break;
      case 'sun':
        poly(g, [[-5.5, hy - 4], [5.5, hy - 4], [5.5, hy - 2.5], [-5.5, hy - 2.5]], '#ffb02a');
        for (let i = -2; i <= 2; i++) poly(g, [[i * 2.2 - 1, hy - 4], [i * 2.2, hy - 8 - (2 - Math.abs(i)) * 1.5], [i * 2.2 + 1, hy - 4]], '#ffd23f');
        break;
      case 'moon':
        poly(g, [[-5.5, hy - 4.5], [5.5, hy - 4.5], [5.5, hy - 3.2], [-5.5, hy - 3.2]], '#c8d8ff');
        crescent(g, 0, hy - 8, 3, 1.6, -1, '#e8f0ff');
        break;
      case 'petasos': {
        ell(g, 0, hy - 4.5, 8, 2, '#c8a050'); ell(g, 0, hy - 6.5, 4.5, 2.5, '#b08a40');
        const fl = Math.sin(t * 10) * 1.5;
        for (const sd of [-1, 1]) poly(g, [[sd * 4.5, hy - 6], [sd * 11, hy - 11 - fl], [sd * 10, hy - 7], [sd * 12, hy - 7 - fl * 0.5], [sd * 6, hy - 4]], '#ffffff');
        break;
      }
      case 'wheat':
        for (let i = -3; i <= 3; i++) { const cx = i * 1.7; line(g, cx, hy - 4, cx * 1.3, hy - 9 - (3 - Math.abs(i)), '#c8a040', 1); ell(g, cx * 1.3, hy - 10 - (3 - Math.abs(i)), 0.9, 1.8, '#e0c060'); }
        circ(g, -4, hy - 3, 1.3, '#ff8ac8'); circ(g, 4, hy - 3, 1.3, '#ffffff');
        break;
    }
  }

  function item(g, kind, hf, hb, t, col, col2, cast, st) {
    const [x, y] = hf;
    switch (kind) {
      case 'bolt': {
        glow(g, x + 2, y - 8, 14, col, 0.6);
        poly(g, [[x - 1, y + 4], [x + 3, y - 4], [x, y - 4], [x + 5, y - 16], [x + 1, y - 7], [x + 4, y - 7], [x - 2, y + 4]], '#ffe94a');
        line(g, x + 1, y - 2, x + 4, y - 13, '#ffffff', 0.8);
        if (Math.floor(t * 8) % 3 === 0) line(g, x + 5, y - 16, x + 9, y - 20, col2, 0.8);
        break;
      }
      case 'trident':
        line(g, x, y + 18, x, y - 22, '#c9962e', 1.6);
        for (const dx of [-3.5, 0, 3.5]) { line(g, x + dx, y - 22, x + dx, y - 29 + (dx ? 2 : 0), '#e0e8f0', 1.4); poly(g, [[x + dx - 1, y - 29 + (dx ? 2 : 0)], [x + dx, y - 32 + (dx ? 2 : 0)], [x + dx + 1, y - 29 + (dx ? 2 : 0)]], '#ffffff'); }
        line(g, x - 3.5, y - 22, x + 3.5, y - 22, '#e0e8f0', 1.4);
        glow(g, x, y - 26, 8, col, 0.5);
        break;
      case 'bident':
        line(g, x, y + 18, x, y - 22, '#3a3048', 1.8);
        for (const dx of [-2.5, 2.5]) line(g, x + dx, y - 22, x + dx, y - 30, '#8a8a9a', 1.4);
        line(g, x - 2.5, y - 22, x + 2.5, y - 22, '#8a8a9a', 1.4);
        glow(g, x, y - 26, 9, col, 0.6);
        break;
      case 'spearshield':
        line(g, x, y + 16, x, y - 26, '#6a4a2a', 1.5); poly(g, [[x - 1.6, y - 26], [x, y - 33], [x + 1.6, y - 26]], '#d0d4dc');
        { const [sx, sy] = hb; circ(g, sx - 2, sy - 2, 8, '#a87a3a'); circ(g, sx - 2, sy - 2, 6.5, '#c89a50'); circ(g, sx - 2, sy - 2, 2, '#ffd23f'); }
        break;
      case 'aegis': {
        line(g, x, y + 16, x, y - 26, '#8a7a5a', 1.4); poly(g, [[x - 1.5, y - 26], [x, y - 32], [x + 1.5, y - 26]], '#f0f0f8');
        const [sx, sy] = hb;
        circ(g, sx - 2, sy - 2, 8.5, '#c8b070'); circ(g, sx - 2, sy - 2, 7, '#e8dca8');
        circ(g, sx - 2, sy - 2, 2.6, '#7a9a6a'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + t; line(g, sx - 2, sy - 2, sx - 2 + Math.cos(a) * 4, sy - 2 + Math.sin(a) * 4, '#5a7a4a', 0.8); }
        // coruja no ombro
        const ox = -9, oy = -50;
        ell(g, ox, oy, 2.6, 3.2, '#a89878'); circ(g, ox - 0.9, oy - 1, 0.7, '#ffd23f'); circ(g, ox + 0.9, oy - 1, 0.7, '#ffd23f');
        break;
      }
      case 'lyre':
        g.strokeStyle = '#ffd23f'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 4, y - 12); g.quadraticCurveTo(x - 6, y, x, y + 2); g.quadraticCurveTo(x + 6, y, x + 4, y - 12); g.stroke();
        line(g, x - 4, y - 12, x + 4, y - 12, '#ffd23f', 1.2);
        for (const dx of [-1.5, 0, 1.5]) line(g, x + dx, y - 11, x + dx, y + 1, '#fff6c2', 0.5);
        glow(g, x, y - 5, 10, col, 0.4);
        break;
      case 'bow': {
        const [bx, by] = cast ? [x, y] : hb;
        g.strokeStyle = '#c8d8ff'; g.lineWidth = 1.6; g.beginPath(); g.arc(bx - 3, by, 13, -1.1, 1.1); g.stroke();
        line(g, bx - 3 + Math.cos(-1.1) * 13, by + Math.sin(-1.1) * 13, bx - 3 + Math.cos(1.1) * 13, by + Math.sin(1.1) * 13, '#ffffff', 0.5);
        glow(g, bx + 7, by, 7, col, 0.5);
        break;
      }
      case 'hammer':
        line(g, x, y + 4, x, y - 14, '#6a4a2a', 1.8);
        poly(g, [[x - 6, y - 19], [x + 6, y - 19], [x + 6, y - 13], [x - 6, y - 13]], '#7a7a82'); poly(g, [[x - 6, y - 19], [x + 6, y - 19], [x + 6, y - 17.5], [x - 6, y - 17.5]], '#b8b8c0');
        glow(g, x, y - 16, 9, '#ff8a2a', 0.35 + 0.15 * Math.sin(t * 6));
        break;
      case 'caduceus':
        line(g, x, y + 14, x, y - 20, '#e0c060', 1.3);
        for (let i = 0; i < 2; i++) { g.strokeStyle = i ? '#7affb0' : '#4ac87a'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k <= 12; k++) { const yy = y + 10 - k * 2.4, xx = x + Math.sin(k * 0.9 + i * Math.PI + t * 3) * 2.5; if (k) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke(); }
        for (const sd of [-1, 1]) poly(g, [[x, y - 20], [x + sd * 6, y - 24], [x + sd * 2, y - 19]], '#ffffff');
        break;
      case 'sickle':
        line(g, x, y + 4, x, y - 8, '#6a4a2a', 1.6);
        g.strokeStyle = '#d0d4dc'; g.lineWidth = 1.6; g.beginPath(); g.arc(x + 4, y - 8, 5, Math.PI, Math.PI * 2.2); g.stroke();
        { const [sx, sy] = hb; for (let i = -1; i <= 1; i++) { line(g, sx, sy + 3, sx + i * 2.5, sy - 9, '#c8a040', 0.9); ell(g, sx + i * 2.5, sy - 10, 1, 2, '#e0c060'); } }
        break;
    }
  }

  /** Atalho para a interface (escala da tela 1280×720). */
  GA.drawUI = function (g, id, x, y, scale, pose, alpha) { GA.draw(g, id, x, y, { scale, time: DL.UI ? DL.UI.t : 0, pose, alpha }); };
})();
