/* =========================================================================
 * Gráficos: "pintor" de pixel art procedural.
 * Os sprites são desenhados com formas simples em canvas pequenos e depois
 * "pixelizados": alfa binário + luz no topo + sombra embaixo + contorno.
 * Isso gera pixel art nítida sem depender de arquivos de imagem.
 * Para usar sprites desenhados à mão, basta trocar os canvas gerados por
 * imagens carregadas com o mesmo tamanho/âncora (ver DL.Sprites).
 * ========================================================================= */
(function () {
  const U = DL.U;
  const P = (DL.Paint = {});

  P.canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  };

  /**
   * Pixeliza o canvas: alfa 0/255, sombreamento de borda e contorno escuro.
   * opts: {outline:'#hex'|null, thr:100, shade:true}
   */
  P.finalize = (c, opts = {}) => {
    const outline = opts.outline === undefined ? '#100a16' : opts.outline;
    const thr = opts.thr || 100;
    const shade = opts.shade !== false;
    const g = c.getContext('2d');
    const w = c.width, h = c.height;
    const im = g.getImageData(0, 0, w, h);
    const d = im.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] < thr ? 0 : 255;
    const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y * w + x) * 4 + 3]);
    if (shade) {
      const src = new Uint8ClampedArray(d);
      const sa = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (!src[i + 3]) continue;
          let k = 0;
          if (!sa(x, y - 1)) k = 0.22;
          else if (!sa(x, y + 1) || !sa(x, y + 2)) k = -0.28;
          else if (!sa(x - 1, y)) k = 0.08;
          if (k > 0) {
            d[i] += (255 - d[i]) * k; d[i + 1] += (255 - d[i + 1]) * k; d[i + 2] += (255 - d[i + 2]) * k;
          } else if (k < 0) {
            d[i] *= 1 + k; d[i + 1] *= 1 + k; d[i + 2] *= 1 + k;
          }
        }
    }
    if (outline) {
      const [or, og, ob] = U.hex2rgb(outline);
      const src = new Uint8ClampedArray(d);
      const sa = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (src[i + 3]) continue;
          if (sa(x - 1, y) || sa(x + 1, y) || sa(x, y - 1) || sa(x, y + 1)) {
            d[i] = or; d[i + 1] = og; d[i + 2] = ob; d[i + 3] = 255;
          }
        }
    }
    g.putImageData(im, 0, 0);
    void a;
    return c;
  };

  // ---- Primitivas ------------------------------------------------------------
  P.rect = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  P.px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  P.ell = (g, x, y, rx, ry, col, rot = 0) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
    g.fill();
  };
  P.circ = (g, x, y, r, col) => P.ell(g, x, y, r, r, col);
  P.line = (g, x0, y0, x1, y1, col, w = 1, cap = 'round') => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = cap;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  P.poly = (g, pts, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  };
  P.curve = (g, pts, col, w) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
  };
  /** Brilho radial aditivo (usado em tempo real, não em sprites pixelizados). */
  P.glow = (g, x, y, r, col, a = 0.6) => {
    if (r <= 0) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, U.rgba(col, a));
    gr.addColorStop(1, U.rgba(col, 0));
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };

  /** Cria uma versão "flash" (silhueta de uma cor) — usada quando algo leva dano. */
  const flashCache = new WeakMap();
  P.flash = (c, col = '#ffffff') => {
    let m = flashCache.get(c);
    if (!m) { m = {}; flashCache.set(c, m); }
    if (m[col]) return m[col];
    const { c: o, g } = P.canvas(c.width, c.height);
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, c.width, c.height);
    return (m[col] = o);
  };

  /** Recolore um sprite multiplicando por uma cor (variações de inimigos). */
  P.tint = (c, col, amt = 0.5) => {
    const { c: o, g } = P.canvas(c.width, c.height);
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = amt;
    g.fillStyle = col;
    g.fillRect(0, 0, c.width, c.height);
    return o;
  };

  /** Desenha um sprite com âncora nos pés (ax, ay) e espelhamento. */
  P.draw = (g, c, x, y, ax, ay, flip, alpha = 1) => {
    if (!c) return;
    if (alpha !== 1) g.globalAlpha = alpha;
    if (flip) {
      g.save();
      g.translate(Math.round(x), Math.round(y));
      g.scale(-1, 1);
      g.drawImage(c, -ax, -ay);
      g.restore();
    } else g.drawImage(c, Math.round(x - ax), Math.round(y - ay));
    if (alpha !== 1) g.globalAlpha = 1;
  };
})();
