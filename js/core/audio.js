/* =========================================================================
 * Núcleo: áudio procedural (Web Audio API)
 * - Efeitos sonoros sintetizados (espadas, magias, rugidos, explosões...)
 * - Músicas geradas por sequenciador (aventura, batalha, chefes, final).
 * Nenhum arquivo externo é necessário. Para trocar por arquivos reais,
 * basta substituir A.sfx()/A.music() por reprodução de <audio>/buffers.
 * ========================================================================= */
(function () {
  const U = DL.U;
  const A = (DL.Audio = { ctx: null, ok: false, musicVol: 0.5, sfxVol: 0.75, curName: null, pending: null });
  let noiseBuf = null, master, musicBus, sfxBus;
  const lastPlay = {};

  /** Saída de áudio como MediaStream (gravação de vídeo do jogo com som). */
  let recDest = null;
  A.stream = function () {
    if (!A.ctx || !master) return null;
    if (!recDest) { recDest = A.ctx.createMediaStreamDestination(); master.connect(recDest); }
    return recDest.stream;
  };
  A.unlock = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      A.ctx = new AC();
      const c = A.ctx;
      master = c.createDynamicsCompressor();
      master.threshold.value = -14;
      master.ratio.value = 4;
      master.connect(c.destination);
      musicBus = c.createGain();
      sfxBus = c.createGain();
      musicBus.connect(master);
      sfxBus.connect(master);
      A.setVolume(A.musicVol, A.sfxVol);
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      A.ok = true;
      setInterval(tick, 25);
      if (A.pending) { const p = A.pending; A.pending = null; A.curName = null; A.music(p); }
    } catch (e) {
      console.warn('Áudio indisponível', e);
    }
  };

  A.setVolume = function (m, s) {
    A.musicVol = m;
    A.sfxVol = s;
    if (musicBus) musicBus.gain.value = m * 0.55;
    if (sfxBus) sfxBus.gain.value = s;
  };

  // ---- Blocos de síntese ---------------------------------------------------
  function osc(type, f0, t, dur, vol, o = {}) {
    const c = A.ctx;
    const os = c.createOscillator();
    const g = c.createGain();
    os.type = type;
    os.frequency.setValueAtTime(Math.max(1, f0), t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + dur);
    if (o.detune) os.detune.value = o.detune;
    const at = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + at);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = os;
    if (o.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      os.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.dest || sfxBus);
    os.start(t);
    os.stop(t + dur + 0.05);
    return os;
  }
  function noise(t, dur, vol, o = {}) {
    const c = A.ctx;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q || 1;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(o.dest || sfxBus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }
  function arp(notes, t, step, type, vol, dur) {
    notes.forEach((n, i) => osc(type, n, t + i * step, dur || step * 2.5, vol));
  }

  // ---- Efeitos sonoros -----------------------------------------------------
  A.sfx = function (name, vol = 1) {
    if (!A.ok || A.sfxVol <= 0) return;
    const c = A.ctx;
    const t = c.currentTime;
    if (lastPlay[name] && t - lastPlay[name] < 0.035) return; // evita empilhar
    lastPlay[name] = t;
    const v = vol;
    switch (name) {
      case 'swing': noise(t, 0.13, 0.3 * v, { type: 'bandpass', f: 2400, to: 500, q: 1.5 }); break;
      case 'swingHeavy':
        noise(t, 0.25, 0.4 * v, { type: 'bandpass', f: 1400, to: 250, q: 1.2 });
        osc('sawtooth', 140, t, 0.2, 0.08 * v, { to: 60, lp: 800 });
        break;
      case 'hit':
        osc('square', 190, t, 0.09, 0.18 * v, { to: 55, lp: 1200 });
        noise(t, 0.08, 0.3 * v, { f: 1800 });
        break;
      case 'crit':
        osc('square', 220, t, 0.12, 0.2 * v, { to: 50, lp: 1500 });
        osc('triangle', 1200, t, 0.12, 0.12 * v, { to: 1900 });
        noise(t, 0.12, 0.35 * v, { f: 2600 });
        break;
      case 'block':
        osc('triangle', 1250, t, 0.18, 0.2 * v);
        osc('square', 1870, t, 0.1, 0.06 * v);
        noise(t, 0.06, 0.2 * v, { type: 'highpass', f: 3000 });
        break;
      case 'parry':
        osc('triangle', 1500, t, 0.35, 0.22 * v);
        osc('triangle', 2250, t + 0.03, 0.3, 0.12 * v);
        noise(t, 0.1, 0.25 * v, { type: 'highpass', f: 4000 });
        break;
      case 'jump': osc('square', 280, t, 0.12, 0.07 * v, { to: 560, lp: 2000 }); break;
      case 'land': noise(t, 0.07, 0.15 * v, { f: 400 }); break;
      case 'dodge': noise(t, 0.18, 0.22 * v, { type: 'bandpass', f: 700, to: 2600, q: 2 }); break;
      case 'hurt':
        osc('sawtooth', 420, t, 0.22, 0.16 * v, { to: 110, lp: 1500 });
        noise(t, 0.1, 0.2 * v, { f: 1200 });
        break;
      case 'enemyHurt': osc('square', 320, t, 0.09, 0.08 * v, { to: 140, lp: 1500 }); break;
      case 'enemyDie':
        osc('sawtooth', 300, t, 0.4, 0.13 * v, { to: 40, lp: 1200 });
        noise(t, 0.3, 0.2 * v, { f: 800, to: 150 });
        break;
      case 'coin': osc('square', 988, t, 0.06, 0.06 * v); osc('square', 1319, t + 0.06, 0.14, 0.06 * v); break;
      case 'chest': arp([523, 659, 784, 1047, 1319], t, 0.07, 'triangle', 0.14 * v); break;
      case 'pickup': osc('triangle', 660, t, 0.12, 0.15 * v, { to: 1100 }); break;
      case 'levelup':
        arp([523, 659, 784, 1047, 1319, 1568, 2093], t, 0.075, 'triangle', 0.15 * v, 0.5);
        arp([262, 330, 392, 523], t, 0.12, 'square', 0.05 * v, 0.6);
        break;
      case 'fire':
        noise(t, 0.45, 0.35 * v, { f: 1100, to: 300 });
        osc('sawtooth', 90, t, 0.35, 0.08 * v, { to: 50, lp: 500 });
        break;
      case 'explosion':
        noise(t, 0.8, 0.7 * v, { f: 1600, to: 90 });
        osc('sine', 95, t, 0.6, 0.45 * v, { to: 28 });
        break;
      case 'lightning':
        noise(t, 0.3, 0.45 * v, { type: 'highpass', f: 2500 });
        osc('sawtooth', 1400, t, 0.2, 0.12 * v, { to: 70 });
        osc('square', 60, t + 0.05, 0.3, 0.12 * v, { to: 40, lp: 300 });
        break;
      case 'earth':
        osc('sine', 70, t, 0.5, 0.45 * v, { to: 28 });
        noise(t, 0.5, 0.45 * v, { f: 380, to: 90 });
        break;
      case 'wind': noise(t, 0.7, 0.35 * v, { type: 'bandpass', f: 400, to: 1800, q: 3, attack: 0.15 }); break;
      case 'light':
        osc('sine', 880, t, 0.6, 0.16 * v, { to: 1760, attack: 0.05 });
        osc('triangle', 1320, t + 0.05, 0.5, 0.1 * v);
        osc('sine', 2640, t + 0.1, 0.4, 0.05 * v);
        break;
      case 'dark':
        osc('sawtooth', 110, t, 0.7, 0.14 * v, { to: 45, detune: 12, lp: 700 });
        osc('sawtooth', 116, t, 0.7, 0.1 * v, { to: 48, lp: 600 });
        noise(t, 0.5, 0.2 * v, { f: 500, to: 120 });
        break;
      case 'heal': arp([660, 880, 1109, 1320], t, 0.09, 'sine', 0.13 * v, 0.5); break;
      case 'magic':
        osc('sine', 500, t, 0.25, 0.15 * v, { to: 1300 });
        osc('triangle', 750, t, 0.2, 0.08 * v, { to: 1600 });
        break;
      case 'arrow':
        noise(t, 0.09, 0.2 * v, { type: 'highpass', f: 3500 });
        osc('triangle', 1500, t, 0.07, 0.07 * v, { to: 700 });
        break;
      case 'roar':
        osc('sawtooth', 95, t, 1.3, 0.25 * v, { to: 50, lp: 900, attack: 0.1 });
        osc('sawtooth', 99, t, 1.3, 0.2 * v, { to: 47, lp: 700, attack: 0.1 });
        osc('square', 190, t, 1.0, 0.06 * v, { to: 80, lp: 500, attack: 0.1 });
        noise(t, 1.3, 0.35 * v, { f: 900, to: 200, attack: 0.1 });
        break;
      case 'growl': osc('sawtooth', 150, t, 0.45, 0.13 * v, { to: 80, lp: 600 }); noise(t, 0.4, 0.12 * v, { f: 500 }); break;
      case 'squeak': osc('square', 1800, t, 0.06, 0.05 * v, { to: 2600 }); break;
      case 'portal':
        osc('sine', 200, t, 0.9, 0.18 * v, { to: 900, attack: 0.1 });
        osc('triangle', 300, t, 0.9, 0.08 * v, { to: 1300, attack: 0.1 });
        break;
      case 'save': arp([392, 523, 659, 784], t, 0.11, 'sine', 0.15 * v, 0.7); break;
      case 'ult':
        osc('sawtooth', 110, t, 0.9, 0.18 * v, { to: 660, lp: 2500 });
        noise(t, 0.9, 0.3 * v, { type: 'bandpass', f: 400, to: 3000, q: 1 });
        arp([262, 392, 523, 784], t, 0.08, 'triangle', 0.12 * v, 0.6);
        break;
      case 'menu': osc('square', 660, t, 0.04, 0.05 * v, { lp: 3000 }); break;
      case 'select': osc('square', 880, t, 0.09, 0.07 * v, { to: 1320, lp: 3000 }); break;
      case 'back': osc('square', 440, t, 0.08, 0.06 * v, { to: 300, lp: 2500 }); break;
      case 'error': osc('square', 180, t, 0.15, 0.08 * v, { lp: 1000 }); break;
      case 'quake':
        osc('sine', 45, t, 1.2, 0.4 * v, { to: 25 });
        noise(t, 1.2, 0.4 * v, { f: 250, to: 60 });
        break;
      case 'shield': osc('sine', 440, t, 0.5, 0.16 * v, { to: 880 }); osc('triangle', 660, t, 0.5, 0.08 * v); break;
      // ---- expansão: armas, elementos, inimigos, divindades e interface ----
      case 'spear': noise(t, 0.12, 0.3 * v, { type: 'bandpass', f: 3200, to: 900, q: 3 }); osc('triangle', 520, t, 0.08, 0.06 * v, { to: 260 }); break;
      case 'katana': noise(t, 0.09, 0.28 * v, { type: 'highpass', f: 3500 }); osc('sine', 2400, t, 0.12, 0.05 * v, { to: 3200 }); break;
      case 'hammer': osc('sine', 90, t, 0.3, 0.35 * v, { to: 40 }); noise(t, 0.2, 0.3 * v, { f: 700, to: 150 }); osc('triangle', 1800, t, 0.25, 0.05 * v); break;
      case 'thunder':
        noise(t, 1.4, 0.55 * v, { f: 900, to: 60 });
        osc('sine', 60, t + 0.05, 1.1, 0.35 * v, { to: 28 });
        noise(t, 0.15, 0.35 * v, { type: 'highpass', f: 3000 });
        break;
      case 'water':
        noise(t, 0.5, 0.3 * v, { type: 'bandpass', f: 900, to: 2200, q: 2 });
        osc('sine', 500, t, 0.25, 0.08 * v, { to: 1200 });
        osc('sine', 700, t + 0.1, 0.2, 0.06 * v, { to: 1500 });
        break;
      case 'roots': noise(t, 0.6, 0.3 * v, { f: 300, to: 900 }); osc('triangle', 140, t, 0.5, 0.12 * v, { to: 260 }); arp([392, 494, 587], t + 0.2, 0.08, 'sine', 0.06 * v, 0.4); break;
      case 'soul': osc('sine', 330, t, 0.9, 0.12 * v, { to: 160, attack: 0.2 }); osc('sine', 336, t, 0.9, 0.1 * v, { to: 164, attack: 0.2 }); noise(t, 0.8, 0.08 * v, { type: 'bandpass', f: 1200, q: 4 }); break;
      case 'forge': osc('square', 1200, t, 0.3, 0.06 * v, { to: 1100, lp: 4000 }); osc('triangle', 2400, t, 0.4, 0.05 * v); noise(t, 0.06, 0.3 * v, { f: 3000 }); break;
      case 'grab': osc('sawtooth', 120, t, 0.3, 0.14 * v, { to: 70, lp: 500 }); noise(t, 0.2, 0.2 * v, { f: 600 }); break;
      case 'hiss': noise(t, 0.5, 0.22 * v, { type: 'highpass', f: 4000, attack: 0.05 }); break;
      case 'chant': osc('sine', 220, t, 0.8, 0.08 * v, { attack: 0.2 }); osc('sine', 277, t, 0.8, 0.06 * v, { attack: 0.2 }); osc('sine', 330, t, 0.8, 0.05 * v, { attack: 0.2 }); break;
      case 'troll': osc('sawtooth', 85, t, 0.6, 0.16 * v, { to: 55, lp: 450 }); noise(t, 0.5, 0.15 * v, { f: 350 }); break;
      case 'cyclops': osc('sawtooth', 70, t, 0.9, 0.2 * v, { to: 40, lp: 400 }); osc('square', 140, t, 0.6, 0.06 * v, { to: 90, lp: 600 }); break;
      case 'divine':
        arp([392, 523, 659, 784, 1047], t, 0.06, 'sine', 0.14 * v, 0.9);
        osc('sawtooth', 130, t, 1.0, 0.1 * v, { to: 260, lp: 1500 });
        noise(t, 0.8, 0.15 * v, { type: 'bandpass', f: 800, to: 4000, q: 1 });
        break;
      case 'perfect': osc('sine', 1568, t, 0.25, 0.14 * v, { to: 2093 }); osc('triangle', 784, t, 0.3, 0.08 * v); break;
      case 'execute': osc('square', 70, t, 0.5, 0.2 * v, { to: 35, lp: 600 }); noise(t, 0.4, 0.45 * v, { f: 2000, to: 200 }); osc('sine', 1760, t + 0.1, 0.4, 0.06 * v); break;
      case 'rank': arp([659, 784, 988], t, 0.05, 'square', 0.06 * v, 0.2); break;
      case 'event': arp([440, 554, 659, 880], t, 0.09, 'triangle', 0.12 * v, 0.5); osc('sine', 220, t, 0.6, 0.08 * v); break;
      case 'whisper': noise(t, 0.9, 0.12 * v, { type: 'bandpass', f: 1500, to: 600, q: 6, attack: 0.2 }); osc('sine', 660, t, 0.9, 0.04 * v, { attack: 0.3 }); break;
      case 'fanfare': arp([523, 659, 784, 1047, 784, 1047, 1319], t, 0.1, 'square', 0.08 * v, 0.6); arp([262, 330, 392, 523], t, 0.2, 'triangle', 0.1 * v, 0.8); break;
      case 'break': noise(t, 0.4, 0.4 * v, { f: 1200, to: 200 }); osc('square', 120, t, 0.2, 0.1 * v, { to: 60, lp: 700 }); break;
      case 'save2': arp([523, 784], t, 0.08, 'sine', 0.1 * v, 0.4); break;
      default: osc('square', 600, t, 0.05, 0.05 * v);
    }
  };

  // ---- Música procedural ---------------------------------------------------
  // Escalas (graus em semitons) e temas. Cada tema gera um loop determinístico.
  const SCALES = {
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixo: [0, 2, 4, 5, 7, 9, 10],
    major: [0, 2, 4, 5, 7, 9, 11],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
  };
  const THEMES = {
    title: { bpm: 72, root: 50, scale: 'aeolian', prog: [0, 5, 3, 4, 0, 5, 6, 4], seed: 7, lead: 'triangle', pad: 1, drums: 0, bass: 1, dens: 0.45 },
    village: { bpm: 104, root: 55, scale: 'mixo', prog: [0, 3, 4, 0, 0, 3, 6, 4], seed: 11, lead: 'pluck', pad: 0.5, drums: 1, bass: 1, dens: 0.7 },
    field: { bpm: 122, root: 52, scale: 'dorian', prog: [0, 6, 5, 6, 0, 3, 4, 4], seed: 21, lead: 'square', pad: 0.6, drums: 2, bass: 1, dens: 0.75 },
    forest: { bpm: 96, root: 50, scale: 'aeolian', prog: [0, 5, 6, 4, 0, 3, 6, 4], seed: 33, lead: 'pluck', pad: 1, drums: 1, bass: 1, dens: 0.55 },
    cave: { bpm: 92, root: 45, scale: 'phrygian', prog: [0, 1, 0, 6, 0, 1, 3, 4], seed: 44, lead: 'square', pad: 1, drums: 2, bass: 1, dens: 0.5 },
    snow: { bpm: 84, root: 57, scale: 'dorian', prog: [0, 3, 0, 4, 5, 3, 6, 4], seed: 55, lead: 'bell', pad: 1, drums: 0, bass: 1, dens: 0.45 },
    castle: { bpm: 98, root: 50, scale: 'harmonic', prog: [0, 5, 1, 4, 0, 5, 3, 4], seed: 66, lead: 'organ', pad: 1, drums: 1, bass: 1, dens: 0.6 },
    abyss: { bpm: 78, root: 43, scale: 'phrygian', prog: [0, 1, 0, 1, 5, 1, 6, 0], seed: 77, lead: 'bell', pad: 1, drums: 1, bass: 1, dens: 0.35 },
    boss: { bpm: 146, root: 45, scale: 'harmonic', prog: [0, 0, 5, 4, 0, 0, 1, 4], seed: 88, lead: 'square', pad: 1, drums: 3, bass: 2, dens: 0.85, choir: 1 },
    final: { bpm: 156, root: 43, scale: 'phrygian', prog: [0, 1, 0, 6, 5, 1, 4, 4], seed: 99, lead: 'saw', pad: 1, drums: 3, bass: 2, dens: 0.9, choir: 1 },
    victory: { bpm: 120, root: 60, scale: 'major', prog: [0, 3, 4, 0], seed: 5, lead: 'pluck', pad: 1, drums: 1, bass: 1, dens: 0.8 },
  };
  /** Temas extras (batalha por região, chefes, divindades) registrados por outros módulos. */
  A.THEMES = THEMES;
  A.addTheme = function (name, th) { THEMES[name] = th; };
  A.hasTheme = (name) => !!THEMES[name];
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /** Gera os eventos de um tema (em batidas). */
  function compose(th) {
    const rnd = U.rng(th.seed * 997);
    const sc = SCALES[th.scale];
    const deg = (d, oct = 0) => {
      const n = sc.length;
      const o = Math.floor(d / n);
      return th.root + sc[((d % n) + n) % n] + 12 * (o + oct);
    };
    const ev = [];
    const bars = th.prog.length;
    let last = 7;
    const rhythms = [
      [0, 1, 1.5, 2, 3], [0, 0.5, 1, 2, 2.5, 3], [0, 1.5, 2, 3, 3.5], [0, 2, 3], [0, 0.5, 1, 1.5, 2, 3],
    ];
    for (let b = 0; b < bars; b++) {
      const ch = th.prog[b];
      const t0 = b * 4;
      // baixo
      if (th.bass) {
        const pat = th.bass === 2 ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] : [0, 1.5, 2, 3];
        for (const p of pat) ev.push({ t: t0 + p, n: deg(ch, -2), d: th.bass === 2 ? 0.4 : 0.9, i: 'bass' });
      }
      // pad / acordes
      if (th.pad) for (const k of [0, 2, 4]) ev.push({ t: t0, n: deg(ch + k, -1), d: 4, i: 'pad', v: th.pad });
      if (th.choir) for (const k of [0, 2, 4]) ev.push({ t: t0, n: deg(ch + k, 0), d: 4, i: 'choir' });
      // arpejo
      if (th.dens > 0.5) for (let s = 0; s < 8; s++) ev.push({ t: t0 + s * 0.5, n: deg(ch + [0, 2, 4, 2, 7, 4, 2, 4][s], 0), d: 0.3, i: 'arp' });
      // melodia
      const rh = rhythms[Math.floor(rnd() * rhythms.length)];
      for (let k = 0; k < rh.length; k++) {
        if (rnd() > th.dens + 0.2) continue;
        const chordTones = [ch, ch + 2, ch + 4, ch + 7];
        let target = rnd() < 0.6 ? chordTones[Math.floor(rnd() * 4)] : last + (rnd() < 0.5 ? 1 : -1);
        while (target - last > 4) target -= 7;
        while (last - target > 4) target += 7;
        target = U.clamp(target, 3, 13);
        last = target;
        const dur = (rh[k + 1] !== undefined ? rh[k + 1] : 4) - rh[k];
        ev.push({ t: t0 + rh[k], n: deg(target, 1), d: dur * 0.9, i: 'lead' });
      }
      // bateria
      if (th.drums) {
        const dr = th.drums;
        for (let s = 0; s < 8; s++) {
          const tt = t0 + s * 0.5;
          if (s === 0 || (dr >= 2 && s === 4) || (dr >= 3 && (s === 3 || s === 6))) ev.push({ t: tt, i: 'kick' });
          if ((s === 2 || s === 6) && dr >= 1) ev.push({ t: tt, i: dr >= 2 ? 'snare' : 'tom' });
          if (dr >= 2 && s % 1 === 0) ev.push({ t: tt, i: 'hat' });
        }
        if (dr >= 3 && b % 2 === 1) ev.push({ t: t0 + 3.5, i: 'taiko' }, { t: t0 + 3.75, i: 'taiko' });
      }
    }
    ev.sort((a, b) => a.t - b.t);
    return { ev, beats: bars * 4 };
  }

  function playNote(e, t, spb, th, bus) {
    const dur = (e.d || 0.5) * spb;
    const f = e.n ? midi(e.n) : 0;
    switch (e.i) {
      case 'bass': osc(th.bass === 2 ? 'sawtooth' : 'triangle', f, t, dur, 0.22, { lp: 600, dest: bus }); break;
      case 'pad':
        osc('sawtooth', f, t, dur, 0.035 * (e.v || 1), { lp: 900, attack: 0.4, detune: -8, dest: bus });
        osc('sawtooth', f, t, dur, 0.035 * (e.v || 1), { lp: 900, attack: 0.4, detune: 8, dest: bus });
        break;
      case 'choir': osc('sine', f, t, dur, 0.05, { attack: 0.6, dest: bus }); osc('triangle', f * 2, t, dur, 0.015, { attack: 0.6, dest: bus }); break;
      case 'arp': osc('triangle', f, t, dur, 0.04, { dest: bus }); break;
      case 'lead': {
        const L = th.lead;
        if (L === 'pluck') { osc('triangle', f, t, Math.min(dur, 0.5), 0.14, { dest: bus }); osc('square', f, t, 0.12, 0.03, { lp: 1800, dest: bus }); }
        else if (L === 'bell') { osc('sine', f, t, dur + 0.6, 0.12, { dest: bus }); osc('sine', f * 3, t, 0.4, 0.03, { dest: bus }); }
        else if (L === 'organ') { osc('square', f, t, dur, 0.05, { lp: 1600, attack: 0.03, dest: bus }); osc('sine', f / 2, t, dur, 0.08, { attack: 0.03, dest: bus }); }
        else if (L === 'saw') osc('sawtooth', f, t, dur, 0.07, { lp: 2200, attack: 0.01, dest: bus });
        else if (L === 'triangle') osc('triangle', f, t, dur, 0.13, { attack: 0.03, dest: bus });
        else osc('square', f, t, dur, 0.06, { lp: 2000, attack: 0.01, dest: bus });
        break;
      }
      case 'kick': osc('sine', 130, t, 0.25, 0.45, { to: 38, dest: bus }); break;
      case 'snare': noise(t, 0.16, 0.22, { type: 'bandpass', f: 1800, q: 0.8, dest: bus }); osc('triangle', 200, t, 0.08, 0.1, { dest: bus }); break;
      case 'tom': osc('sine', 180, t, 0.2, 0.18, { to: 90, dest: bus }); break;
      case 'hat': noise(t, 0.04, 0.06, { type: 'highpass', f: 7000, dest: bus }); break;
      case 'taiko': osc('sine', 85, t, 0.45, 0.4, { to: 40, dest: bus }); noise(t, 0.2, 0.15, { f: 400, dest: bus }); break;
    }
  }

  const composed = {};
  let track = null;
  A.music = function (name) {
    if (A.curName === name) return;
    A.curName = name;
    if (!A.ok) { A.pending = name; return; }
    const c = A.ctx;
    if (track) {
      const old = track.bus;
      old.gain.setTargetAtTime(0.0001, c.currentTime, 0.35);
      setTimeout(() => old.disconnect(), 2500);
      track = null;
    }
    if (!name || !THEMES[name]) return;
    const th = THEMES[name];
    if (!composed[name]) composed[name] = compose(th);
    const bus = c.createGain();
    bus.gain.setValueAtTime(0.0001, c.currentTime);
    bus.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
    bus.connect(musicBus);
    track = { th, data: composed[name], bus, idx: 0, start: c.currentTime + 0.1, once: name === 'victory' };
  };

  function tick() {
    if (!track || !A.ok) return;
    const c = A.ctx;
    const spb = 60 / track.th.bpm;
    const { ev, beats } = track.data;
    let guard = 0;
    while (guard++ < 200) {
      if (track.idx >= ev.length) {
        if (track.once) { track = null; return; }
        track.idx = 0;
        track.start += beats * spb;
      }
      const e = ev[track.idx];
      const t = track.start + e.t * spb;
      if (t > c.currentTime + 0.2) break;
      if (t >= c.currentTime - 0.05) playNote(e, t, spb, track.th, track.bus);
      track.idx++;
    }
  }
})();
