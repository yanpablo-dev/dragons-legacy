/* =========================================================================
 * Gráficos: efeitos — partículas, números de dano, tremor de tela,
 * flash, "hit stop" (congelamento no impacto) e iluminação dinâmica.
 * ========================================================================= */
(function () {
  const U = DL.U, P = DL.Paint;
  const FX = (DL.FX = {
    parts: [], texts: [], lights: [], shakeT: 0, shakeMag: 0, flashT: 0, flashMax: 0, flashCol: '#fff',
    hitstop: 0, shakeEnabled: true, numbers: true, tint: null,
    // qualidade gráfica: limite de partículas e fração emitida (baixa/média/alta)
    maxParts: 900, density: 1, lightsOn: true,
    // câmera cinematográfica: câmera lenta e zoom (controlados por game/cinema.js)
    slowT: 0, slowK: 1, zoom: 1, cinematic: true,
  });
  FX.setQuality = function (q) {
    FX.quality = q;
    FX.maxParts = [320, 650, 900][q] || 900;
    FX.density = [0.45, 0.75, 1][q] || 1;
    FX.lightsOn = q > 0;
  };

  FX.reset = function () {
    FX.parts.length = 0;
    FX.texts.length = 0;
    FX.shakeT = FX.flashT = FX.hitstop = 0;
    FX.slowT = 0; FX.slowK = 1;
    FX.tint = null;
  };
  /** Câmera lenta por t segundos (k = fração da velocidade normal). */
  FX.slowmo = function (t, k = 0.3) {
    if (!FX.cinematic) return;
    FX.slowT = Math.max(FX.slowT, t); FX.slowK = Math.min(k, FX.slowT > 0 ? FX.slowK : 1);
  };

  /**
   * Explosão de partículas.
   * o: {n, color|colors, spd, spdMin, life, size, grav, drag, up, angle, spread, glow, shape}
   */
  FX.burst = function (x, y, o = {}) {
    let n = o.n || 10;
    if (FX.density < 1 && n > 1) n = Math.max(1, Math.round(n * FX.density));
    else if (FX.density < 1 && Math.random() > FX.density + 0.25) return;
    for (let i = 0; i < n; i++) {
      if (FX.parts.length >= FX.maxParts) FX.parts.shift();
      const a = o.angle !== undefined ? o.angle + (Math.random() - 0.5) * (o.spread || 1) : Math.random() * Math.PI * 2;
      const sp = U.rand(o.spdMin || (o.spd || 60) * 0.3, o.spd || 60);
      const life = U.rand((o.life || 0.6) * 0.6, o.life || 0.6);
      FX.parts.push({
        x: x + (o.jx ? U.rand(-o.jx, o.jx) : 0), y: y + (o.jy ? U.rand(-o.jy, o.jy) : 0),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        life, max: life, size: o.size || 2, grav: o.grav === undefined ? 200 : o.grav, drag: o.drag || 0,
        col: o.colors ? U.choice(o.colors) : o.color || '#ffffff', glow: !!o.glow, shape: o.shape || 'sq',
      });
    }
  };
  FX.spark = (x, y, col = '#fff6c2', n = 8) => FX.burst(x, y, { n, colors: [col, '#ffffff'], spd: 150, life: 0.3, size: 1.5, grav: 100, glow: true });
  FX.dust = (x, y, n = 6) => FX.burst(x, y, { n, colors: ['#c8b8a0', '#a89880'], spd: 40, life: 0.45, size: 2, grav: -10, angle: -Math.PI / 2, spread: 2.4 });
  FX.blood = (x, y, col = '#a01828', n = 8) => FX.burst(x, y, { n, color: col, spd: 120, life: 0.5, size: 2, grav: 420 });
  FX.elem = function (x, y, el, n = 10, spd = 80) {
    const E = DL.ELEM[el];
    if (!E) return;
    FX.burst(x, y, { n, colors: [E.color, E.color2, '#ffffff'], spd, life: 0.55, size: 2, grav: el === 'fogo' ? -60 : el === 'terra' ? 300 : 20, glow: true, jx: 4, jy: 4 });
  };
  FX.ring = function (x, y, col, r = 30, life = 0.35, w = 2) {
    FX.parts.push({ ring: true, x, y, r0: 2, r, life, max: life, col, w });
  };

  /** Número/texto flutuante (coordenadas do mundo). */
  FX.text = function (x, y, str, col = '#ffffff', big = false, life = 0.9) {
    if (!FX.numbers && typeof str === 'number') return;
    FX.texts.push({ x: x + U.rand(-4, 4), y, str: String(str), col, big, life, max: life, vy: big ? -55 : -40 });
    if (FX.texts.length > 60) FX.texts.shift();
  };

  FX.shake = function (mag, t = 0.25) {
    if (!FX.shakeEnabled) return;
    if (mag >= FX.shakeMag || FX.shakeT <= 0) { FX.shakeMag = mag; FX.shakeT = t; }
  };
  FX.flash = function (col = '#ffffff', t = 0.15) { FX.flashCol = col; FX.flashT = t; FX.flashMax = t; };
  FX.stop = function (t = 0.05) { FX.hitstop = Math.max(FX.hitstop, t); };
  FX.light = function (x, y, r, col = '#ffd27a', a = 0.5) { FX.lights.push({ x, y, r, col, a }); };

  FX.update = function (dt) {
    for (let i = FX.parts.length - 1; i >= 0; i--) {
      const p = FX.parts[i];
      p.life -= dt;
      if (p.life <= 0) { FX.parts.splice(i, 1); continue; }
      if (p.ring) continue;
      p.vy += p.grav * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = FX.texts.length - 1; i >= 0; i--) {
      const t = FX.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 1 - 2.5 * dt;
      if (t.life <= 0) FX.texts.splice(i, 1);
    }
    if (FX.shakeT > 0) FX.shakeT -= dt;
    if (FX.flashT > 0) FX.flashT -= dt;
  };
  /** Avança a câmera lenta com o tempo real (chamado pelo mundo). */
  FX.tickSlow = function (realDt) {
    if (FX.slowT > 0) { FX.slowT -= realDt; if (FX.slowT <= 0) { FX.slowT = 0; FX.slowK = 1; } }
    return FX.slowT > 0 ? FX.slowK : 1;
  };

  FX.shakeOffset = function () {
    if (FX.shakeT <= 0) return { x: 0, y: 0 };
    const m = FX.shakeMag * Math.min(1, FX.shakeT * 5);
    return { x: Math.round(U.rand(-m, m)), y: Math.round(U.rand(-m, m)) };
  };

  /** Desenha partículas no buffer de baixa resolução (coordenadas de câmera). */
  FX.draw = function (g, cam) {
    for (const p of FX.parts) {
      const k = p.life / p.max;
      const x = p.x - cam.x, y = p.y - cam.y;
      if (x < -40 || y < -40 || x > DL.VW + 40 || y > DL.VH + 40) continue;
      if (p.ring) {
        g.globalAlpha = k;
        g.strokeStyle = p.col;
        g.lineWidth = p.w;
        g.beginPath();
        g.arc(x, y, U.lerp(p.r, p.r0, k), 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
        continue;
      }
      const s = Math.max(1, Math.round(p.size * (0.4 + 0.6 * k)));
      if (p.glow) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.35 * k;
        g.fillStyle = p.col;
        g.fillRect(Math.round(x - s), Math.round(y - s), s * 3, s * 3);
        g.globalCompositeOperation = 'source-over';
      }
      g.globalAlpha = Math.min(1, k * 1.5);
      g.fillStyle = p.col;
      g.fillRect(Math.round(x), Math.round(y), s, s);
    }
    g.globalAlpha = 1;
  };

  /** Escuridão com "buracos" de luz (cavernas, castelo, abismo). */
  let lightBuf = null;
  FX.drawLighting = function (g, cam, darkness, ambient = '#000000') {
    if (darkness <= 0) { FX.lights.length = 0; return; }
    if (!lightBuf) lightBuf = P.canvas(DL.VW, DL.VH);
    const lg = lightBuf.g;
    lg.globalCompositeOperation = 'source-over';
    lg.clearRect(0, 0, DL.VW, DL.VH);
    lg.fillStyle = U.rgba(ambient, darkness);
    lg.fillRect(0, 0, DL.VW, DL.VH);
    lg.globalCompositeOperation = 'destination-out';
    for (const L of FX.lights) {
      const x = L.x - cam.x, y = L.y - cam.y;
      if (x < -L.r || y < -L.r || x > DL.VW + L.r || y > DL.VH + L.r) continue;
      const gr = lg.createRadialGradient(x, y, 0, x, y, L.r);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(0.5, 'rgba(0,0,0,0.6)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = gr;
      lg.fillRect(x - L.r, y - L.r, L.r * 2, L.r * 2);
    }
    g.drawImage(lightBuf.c, 0, 0);
    // brilho colorido aditivo (desligado na qualidade baixa)
    g.globalCompositeOperation = 'lighter';
    if (FX.lightsOn) for (const L of FX.lights) {
      if (!L.a) continue;
      P.glow(g, L.x - cam.x, L.y - cam.y, L.r * 0.6, L.col, L.a * 0.25);
    }
    g.globalCompositeOperation = 'source-over';
    FX.lights.length = 0;
  };

  /** Desenha números de dano na camada de interface (alta resolução). */
  FX.drawTexts = function (ctx, toScreen, uiScale) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of FX.texts) {
      const p = toScreen(t.x, t.y);
      const k = t.life / t.max;
      const size = (t.big ? 30 : 20) * uiScale * (k > 0.85 ? 1 + (k - 0.85) * 3 : 1);
      ctx.font = `900 ${Math.round(size)}px "Cinzel", Georgia, serif`;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.lineWidth = 4 * uiScale;
      ctx.strokeStyle = '#120a12';
      ctx.strokeText(t.str, p.x, p.y);
      ctx.fillStyle = t.col;
      ctx.fillText(t.str, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  };
})();
