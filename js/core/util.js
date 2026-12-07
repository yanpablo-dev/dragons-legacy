/* =========================================================================
 * DRAGON'S LEGACY — Núcleo: utilidades gerais
 * Cria o namespace global DL e funções matemáticas, cores e RNG.
 * ========================================================================= */
'use strict';
window.DL = window.DL || {};
(function () {
  const U = (DL.U = {});

  // Constantes de resolução: o mundo é desenhado em 480x270 (pixel art) e
  // a interface em um espaço virtual de 1280x720, ambos escalados para a tela.
  DL.TILE = 16;
  DL.VW = 480;
  DL.VH = 270;
  DL.UIW = 1280;
  DL.UIH = 720;
  DL.DEBUG = /[?&]debug=1/.test(location.search);

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  U.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.chance = (p) => Math.random() < p;
  U.choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.sign = (v) => (v < 0 ? -1 : 1);
  U.approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
  U.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  U.overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  U.uid = () => Math.random().toString(36).slice(2, 10);

  /** Escolha ponderada: lista de [valor, peso]. */
  U.weighted = (list, rnd = Math.random) => {
    let tot = 0;
    for (const it of list) tot += it[1];
    let r = rnd() * tot;
    for (const it of list) {
      r -= it[1];
      if (r <= 0) return it[0];
    }
    return list[list.length - 1][0];
  };

  /** Gerador pseudoaleatório determinístico (mulberry32) — mapas reproduzíveis. */
  U.rng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---- Cores -------------------------------------------------------------
  const cache = {};
  U.hex2rgb = (h) => {
    if (cache[h]) return cache[h];
    let s = h.replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    const n = parseInt(s, 16);
    return (cache[h] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  };
  U.rgb2hex = (r, g, b) =>
    '#' + [r, g, b].map((v) => U.clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  /** Clareia (amt>0) ou escurece (amt<0) uma cor hexadecimal. */
  U.shade = (h, amt) => {
    const [r, g, b] = U.hex2rgb(h);
    if (amt >= 0) return U.rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
    return U.rgb2hex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
  };
  U.mix = (a, b, t) => {
    const A = U.hex2rgb(a), B = U.hex2rgb(b);
    return U.rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  };
  U.rgba = (h, a) => {
    const [r, g, b] = U.hex2rgb(h);
    return `rgba(${r},${g},${b},${a})`;
  };

  U.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  U.easeInOut = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

  /** Quebra um texto em linhas que caibam em maxW (usa a fonte atual do ctx). */
  U.wrapText = (ctx, text, maxW) => {
    const out = [];
    for (const para of String(text).split('\n')) {
      const words = para.split(' ');
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) {
          out.push(line);
          line = w;
        } else line = test;
      }
      out.push(line);
    }
    return out;
  };

  U.fmt = (n) => Math.round(n).toLocaleString('pt-BR');
  U.pct = (n) => Math.round(n * 100) + '%';
})();
