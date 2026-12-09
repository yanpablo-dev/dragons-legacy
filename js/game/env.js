/* =========================================================================
 * Jogo: ambiente dinâmico e trilha adaptativa.
 * - Clima por região (chuva, tempestade com raios, neve, neblina, cinzas)
 *   que muda com o tempo; ciclo de dia e noite nas regiões abertas.
 * - Vegetação animada (balança com o vento, queima com fogo, cresce com
 *   Deméter), água em movimento nos fossos (reage a Poseidon).
 * - Interações: raios iluminam o cenário, Hades escurece, fogo queima.
 * - Diretor musical: exploração → combate → chefe/Ascensão, com transições
 *   e temas próprios de cada região e de cada deus.
 * Tudo respeita a qualidade gráfica e a opção "Clima dinâmico".
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, T = DL.TILE, C = DL.Combat;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const Env = (DL.Env = {});

  const OUTDOOR = new Set(['village', 'forest', 'mountain', 'frozen']);
  const WEATHER = {
    village: ['limpo', 'limpo', 'chuva', 'neblina'],
    forest: ['neblina', 'chuva', 'limpo', 'tempestade'],
    mountain: ['limpo', 'chuva', 'tempestade', 'neblina'],
    cave: ['limpo'],
    frozen: ['neve', 'neve', 'neblina', 'limpo'],
    castle: ['chuva', 'tempestade', 'neblina'],
    abyss: ['cinzas', 'neblina'],
    lair: ['cinzas', 'tempestade'],
  };
  const NAMES = { limpo: 'Céu limpo', chuva: 'Chuva', tempestade: 'Tempestade', neve: 'Neve', neblina: 'Neblina', cinzas: 'Cinzas' };

  Env.setup = function (W) {
    const th = W.R.theme;
    const inside = W.mode === 'secret' && W.site && W.site.kind !== 'portal';
    const list = WEATHER[th] || ['limpo'];
    const e = (W.env = {
      outdoor: OUTDOOR.has(th) && !inside, weather: 'limpo', wT: 0, change: U.rand(60, 110), flash: 0, bolt: null, darkT: 0, grass: [], flowers: [], water: [],
      drops: [], wind: 0, strikeCd: 3, list,
    });
    if (DL.settings.weather && !inside) e.weather = list[Math.floor(Math.random() * list.length)];
    // vegetação: tufos sobre o chão
    const L = W.level;
    const grassy = th === 'village' || th === 'forest' || th === 'mountain';
    if (grassy && L.gtop) {
      for (let tx = 2; tx < L.w - 2; tx += 1 + (tx * 7 % 3)) {
        const gy = L.gtop[tx];
        if (gy >= L.h || L.get(tx, gy - 1) !== 0) continue;
        e.grass.push({ x: tx * T + (tx * 5 % 12), y: gy * T, h: 3 + (tx * 13 % 4), burn: 0, burnt: false });
      }
    }
    // água nos fossos (exceto lava e vazio)
    if (L.gtop && W.R.hazard !== 'lava' && W.R.hazard !== 'void') {
      for (let tx = 0; tx < L.w; tx++) if (L.gtop[tx] >= L.h) {
        const last = e.water[e.water.length - 1];
        if (last && last.tx1 === tx - 1) last.tx1 = tx; else e.water.push({ tx0: tx, tx1: tx, wave: 0 });
      }
    }
  };

  // ---- efeitos chamados por poderes e magias ----
  Env.lightning = function (W, x, y, col) { if (!W.env) return; W.env.flash = 0.35; W.env.bolt = { x, t: 0.25, col: col || '#ffffff' }; };
  Env.darken = function (W, t) { if (W.env) W.env.darkT = Math.max(W.env.darkT, t); };
  Env.burn = function (W, x, y, r) {
    if (!W.env) return;
    for (const g of W.env.grass) if (!g.burnt && !g.burn && Math.abs(g.x - x) < r && Math.abs(g.y - y) < 24) g.burn = 2.5;
  };
  Env.grow = function (W, x, r) {
    if (!W.env || FX.density < 0.5 && W.env.flowers.length > 30) return;
    const L = W.level;
    for (let i = 0; i < Math.max(1, r / 12); i++) {
      const fx = x + U.rand(-r, r), tx = Math.floor(fx / T);
      const gy = L.gtop ? L.gtop[tx] : L.groundRow(tx);
      if (gy === undefined || gy >= L.h || L.get(tx, gy - 1) !== 0) continue;
      W.env.flowers.push({ x: fx, y: gy * T, t: 0, life: 25, col: U.choice(['#ff8ac8', '#ffd23f', '#ffffff', '#c88aff']) });
      const g = W.env.grass.find((q) => Math.abs(q.x - fx) < 8);
      if (g && g.burnt) { g.burnt = false; g.burn = 0; }
    }
    if (W.env.flowers.length > 80) W.env.flowers.splice(0, W.env.flowers.length - 80);
  };
  Env.splash = function (W, x, y, k = 1) {
    if (!W.env) return;
    for (const w of W.env.water) if (Math.abs((w.tx0 + w.tx1) / 2 * T - x) < 200) w.wave = Math.max(w.wave, 1.5 * k);
    FX.burst(x, y, { n: Math.round(16 * k), colors: ['#4ac8ff', '#e0fbff'], spd: 90, life: 0.6, grav: 300, size: 2 });
  };
  Env.setWeather = function (W, kind, dur) {
    if (!W.env) return;
    W.env.weather = DL.settings.weather || kind === 'tempestade' ? kind : 'limpo';
    W.env.change = dur || U.rand(60, 110);
  };

  /** Escuridão total da cena (iluminação). */
  Env.darkness = function (W) {
    const e = W.env;
    let d = W.R.dark || 0;
    if (!e) return d;
    if (e.outdoor) d += Env.night(W) * 0.5;
    if (e.weather === 'tempestade') d += 0.22; else if (e.weather === 'chuva') d += 0.1; else if (e.weather === 'neblina') d += 0.06;
    if (e.darkT > 0) d += 0.38;
    d -= e.flash * 1.6;
    return U.clamp(d, 0, 0.92);
  };
  /** 0 (dia) a 1 (noite), ciclo de 6 minutos de jogo. */
  Env.night = function (W) {
    const t = ((DL.profile.stats.time || 0) / 360) % 1;
    return U.clamp(Math.cos(t * Math.PI * 2) * -0.5 + 0.5 - 0.15, 0, 1) * 1.15;
  };
  Env.timeLabel = function (W) {
    if (!W.env || !W.env.outdoor) return '';
    const n = Env.night(W);
    return n > 0.75 ? 'Noite' : n > 0.35 ? (((DL.profile.stats.time || 0) / 360) % 1 < 0.5 ? 'Entardecer' : 'Amanhecer') : 'Dia';
  };
  Env.weatherLabel = (W) => (W.env ? NAMES[W.env.weather] : '');

  Env.update = function (W, dt) {
    const e = W.env;
    if (!e) return;
    e.wT += dt;
    e.wind = Math.sin(e.wT * 0.5) * 0.6 + (e.weather === 'tempestade' ? 1.2 : e.weather === 'chuva' ? 0.5 : 0);
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
    if (e.bolt) { e.bolt.t -= dt; if (e.bolt.t <= 0) e.bolt = null; }
    if (e.darkT > 0) e.darkT -= dt;
    // troca de clima
    e.change -= dt;
    if (e.change <= 0 && W.mode === 'field') {
      e.change = U.rand(70, 130);
      const nw = DL.settings.weather ? e.list[Math.floor(Math.random() * e.list.length)] : 'limpo';
      if (nw !== e.weather) { e.weather = nw; DL.UI.toast('O tempo muda: ' + NAMES[nw], '#9ff3ff'); }
    }
    // tempestade: relâmpagos ao fundo e raios no campo
    if (e.weather === 'tempestade') {
      if (Math.random() < dt * 0.25) { e.flash = 0.3; Sp_after(W, U.rand(0.2, 0.8), () => A('thunder', 0.4)); }
      e.strikeCd -= dt;
      if (e.strikeCd <= 0 && W.mode !== 'boss') {
        e.strikeCd = U.rand(4, 8);
        const tg = Math.random() < 0.6 ? W.targets().find((t) => Math.abs(t.cx - W.player.cx) < 240) : null;
        const x = tg ? tg.cx : W.player.cx + U.rand(-160, 160);
        const zeus = DL.Divine && DL.Divine.godId() === 'zeus';
        DL.Spells.strike(W, { owner: tg || zeus ? 'p' : 'e', showWarn: true, x, y: DL.Spells.groundBelow(W, x, W.player.cy - 40), w: 20, h: 90, delay: 0.8, dmg: tg ? Math.max(W.player.st.str, W.player.st.mag) * 1.5 : W.player.st.maxHp * 0.12, el: 'raio', kind: 'lightning', status: { type: 'paralyze', dur: 1, chance: 0.6 }, sfx: 'thunder' });
        Env.lightning(W, x, 0);
        if (zeus && Math.abs(x - W.player.cx) < 60) DL.Divine.gainEnergy(W.player, 10);
      }
    }
    // vegetação queimando
    for (const g of e.grass) {
      if (g.burn > 0) {
        g.burn -= dt;
        if (Math.random() < dt * 12 * FX.density) FX.burst(g.x, g.y - 3, { n: 1, colors: ['#ff6a1a', '#ffd23f'], spd: 20, life: 0.5, grav: -60, size: 1.5, glow: true });
        FX.light(g.x, g.y - 4, 22, '#ff6a1a', 0.35);
        if (Math.random() < dt * 2) for (const t of W.targets()) if (Math.abs(t.cx - g.x) < 10 && Math.abs(t.feet - g.y) < 8) C.applyStatus(t, { type: 'burn', dur: 2, pow: Math.max(2, W.player.st.mag * 0.06) });
        if (g.burn <= 0) { g.burnt = true; for (const n of e.grass) if (!n.burnt && !n.burn && Math.abs(n.x - g.x) < 14 && Math.random() < 0.5) n.burn = 2.5; }
      }
    }
    for (const f of e.flowers) f.t += dt;
    e.flowers = e.flowers.filter((f) => f.t < f.life);
    for (const w of e.water) if (w.wave > 0) w.wave = Math.max(0, w.wave - dt * 0.8);
    // Poseidon: a água próxima se agita sozinha durante a Ascensão
    if (W.player.ascT > 0 && DL.Divine.godId() === 'poseidon') for (const w of e.water) if (Math.abs(w.tx0 * T - W.player.cx) < 200) w.wave = Math.max(w.wave, 0.8);
  };
  function Sp_after(W, d, fn) { DL.Spells.after(W, d, fn); }

  // ---- desenho ----
  Env.drawBack = function (g, cam, time, W) {
    const e = W.env;
    if (!e) return;
    // relâmpago no céu
    if (e.flash > 0 && e.outdoor) { g.fillStyle = U.rgba('#e8f0ff', e.flash * 0.5); g.fillRect(0, 0, DL.VW, DL.VH); }
    if (e.bolt) {
      const bx = e.bolt.x - cam.x;
      g.strokeStyle = U.rgba(e.bolt.col, Math.min(1, e.bolt.t * 4)); g.lineWidth = 1.5;
      g.beginPath(); let x = bx, y = 0; g.moveTo(x, y);
      while (y < DL.VH * 0.6) { y += 12; x += U.rand(-8, 8); g.lineTo(x, y); }
      g.stroke();
    }
    // vegetação
    for (const q of e.grass) {
      const x = q.x - cam.x, y = q.y - cam.y;
      if (x < -6 || x > DL.VW + 6) continue;
      const sway = Math.sin(time * 2.5 + q.x * 0.15) * (0.8 + e.wind) + e.wind;
      const col = q.burnt ? '#2a2420' : q.burn > 0 ? '#ff8a2a' : '#5a9a3a';
      const col2 = q.burnt ? '#1a1612' : q.burn > 0 ? '#ffd23f' : '#7ac04a';
      P.line(g, x, y, x + sway, y - q.h, col, 1);
      P.line(g, x + 2, y, x + 2 + sway * 1.2, y - q.h - 1, col2, 1);
      P.line(g, x - 2, y, x - 2 + sway * 0.8, y - q.h + 1, col, 1);
    }
    for (const f of e.flowers) {
      const x = f.x - cam.x, y = f.y - cam.y;
      if (x < -6 || x > DL.VW + 6) continue;
      const k = Math.min(1, f.t * 2, (f.life - f.t) / 2);
      const h = 6 * k;
      P.line(g, x, y, x + Math.sin(time * 2 + f.x) * 0.6, y - h, '#4a8a2a', 1);
      if (k > 0.5) { P.rect(g, x - 1.5, y - h - 1.5, 3, 3, f.col); P.rect(g, x - 0.5, y - h - 0.5, 1, 1, '#ffffff'); }
    }
    // água nos fossos
    for (const w of e.water) {
      const x0 = w.tx0 * T - cam.x, x1 = (w.tx1 + 1) * T - cam.x;
      if (x1 < 0 || x0 > DL.VW) continue;
      const base = (W.level.h - 1.6) * T - cam.y;
      g.fillStyle = 'rgba(40,110,170,0.55)';
      g.beginPath(); g.moveTo(x0, DL.VH + 10);
      for (let x = x0; x <= x1; x += 3) g.lineTo(x, base + Math.sin(time * 3 + x * 0.2) * (1 + w.wave * 3));
      g.lineTo(x1, DL.VH + 10); g.fill();
      g.strokeStyle = 'rgba(200,240,255,0.6)'; g.lineWidth = 1;
      g.beginPath();
      for (let x = x0; x <= x1; x += 3) { const y = base + Math.sin(time * 3 + x * 0.2) * (1 + w.wave * 3); if (x === x0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }
  };
  Env.drawFront = function (g, cam, time, W) {
    const e = W.env;
    if (!e || !e.outdoor && e.weather === 'limpo') return;
    const wx = e.wind;
    const q = FX.density;
    if (e.weather === 'chuva' || e.weather === 'tempestade') {
      const n = Math.round((e.weather === 'tempestade' ? 140 : 80) * q);
      g.strokeStyle = 'rgba(180,200,230,0.45)'; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const sx = (i * 97.13 + time * 40 * wx) % DL.VW, sp = 380 + (i % 5) * 40;
        const x = (sx + DL.VW) % DL.VW, y = ((i * 53.7 + time * sp) % (DL.VH + 20)) - 10;
        g.moveTo(x, y); g.lineTo(x - wx * 3 - 1, y + 7);
      }
      g.stroke();
    } else if (e.weather === 'neve' || e.weather === 'cinzas') {
      const n = Math.round(70 * q), col = e.weather === 'neve' ? 'rgba(255,255,255,0.85)' : 'rgba(120,110,130,0.7)';
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        const y = ((i * 41.3 + time * (18 + (i % 4) * 6)) % (DL.VH + 10)) - 5;
        const x = ((i * 89.7 + Math.sin(time + i) * 8 + time * 10 * wx - cam.x * 0.3) % DL.VW + DL.VW) % DL.VW;
        g.fillRect(x, y, i % 3 ? 1 : 2, i % 3 ? 1 : 2);
      }
    } else if (e.weather === 'neblina') {
      for (let k = 0; k < 3; k++) {
        const off = ((time * (6 + k * 4) - cam.x * (0.2 + k * 0.1)) % (DL.VW * 2) + DL.VW * 2) % (DL.VW * 2) - DL.VW;
        const gr = g.createLinearGradient(0, DL.VH * 0.3, 0, DL.VH);
        gr.addColorStop(0, 'rgba(200,210,220,0)'); gr.addColorStop(1, 'rgba(200,210,220,' + (0.12 + k * 0.04) + ')');
        g.fillStyle = gr;
        g.fillRect(off, 0, DL.VW * 1.2, DL.VH);
      }
    }
    // noite: vagalumes nas regiões abertas
    if (e.outdoor && Env.night(W) > 0.6 && Math.random() < 0.15 * q) FX.burst(cam.x + Math.random() * DL.VW, cam.y + DL.VH * (0.4 + Math.random() * 0.5), { n: 1, colors: ['#d0ff8a', '#ffff9a'], spd: 8, life: 2.5, grav: -4, size: 1, glow: true });
  };

  // =====================================================================
  //  Diretor musical
  // =====================================================================
  const Mu = (DL.Music = { holdName: null, holdT: 0, state: '', calmT: 0 });
  // temas de combate derivados de cada tema de região (mesma identidade, mais intensos)
  for (const k of ['village', 'field', 'forest', 'cave', 'snow', 'castle', 'abyss', 'final']) {
    const th = DL.Audio.THEMES[k];
    if (th) DL.Audio.addTheme(k + '_combate', Object.assign({}, th, { bpm: Math.round(th.bpm * 1.22), drums: 3, bass: 2, dens: Math.min(1, th.dens + 0.25), seed: th.seed + 1000 }));
  }
  Mu.hold = function (tag, name, dur) { Mu.holdName = name; Mu.holdT = dur; Mu.holdTag = tag; DL.Audio.music(name); };
  Mu.release = function (tag) { if (Mu.holdTag === tag) { Mu.holdT = 0; Mu.holdName = null; Mu.state = ''; } };
  Mu.update = function (W, dt) {
    if (Mu.holdT > 0) { Mu.holdT -= dt; if (Mu.holdT <= 0) { Mu.holdName = null; Mu.state = ''; } return; }
    if (W.mode !== 'field' || W.trial || W.victory || W.cutscene || DL.Game.top()) return;
    const p = W.player;
    const fighting = W.enemies.some((e) => !e.dead && e.aggro && Math.abs(e.cx - p.cx) < 260);
    if (fighting) Mu.calmT = 4; else Mu.calmT -= dt;
    const want = Mu.calmT > 0 && DL.Audio.hasTheme(W.R.music + '_combate') ? W.R.music + '_combate' : W.R.music;
    if (want !== Mu.state) { Mu.state = want; DL.Audio.music(want); }
  };
})();
