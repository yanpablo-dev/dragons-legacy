/* =========================================================================
 * Dados: chefes lendários secretos (opcionais). Cada um vive em um covil
 * escondido atrás de uma passagem secreta de uma região, tem história
 * própria, várias fases, golpes únicos, recompensa lendária e uma
 * animação especial de derrota. O Guardião do Caos muda as regras da
 * arena a cada fase.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, Sp = DL.Spells, T = DL.TILE, S = DL.Sprites;
  const A = (n, v) => DL.Audio.sfx(n, v);

  // ---- aparência ----
  S.MOB_LOOKS.tita_primordial = { skin: '#7a6a5a', eyes: '#ffb02a', glowEyes: '#ffb02a', hairStyle: 'none', helm: 'crown', helmCol: '#c9962e', body: '#5a4a3a', belly: '#8a7a6a', skirt: '#3a2a1a', arms: '#7a6a5a', legs: '#6a5a4a', boots: '#3a2a1a', weapon: 'hammer', wcol: '#4a4a54', wcol2: '#ff7a1a', torsoW: 10, bulk: 1.65, armLen: 1.3, scale: 3.1, headR: 5, pauldron: '#c9962e' };
  S.MOB_LOOKS.colosso_esquecido = { skin: '#8a9aa8', eyes: '#5af0ff', glowEyes: '#5af0ff', hairStyle: 'none', helm: 'knight', helmCol: '#6a7a88', body: '#5a6a78', chest: '#7a8a98', belt: '#3a4a58', arms: '#8a9aa8', gloves: '#4a5a68', legs: '#5a6a78', boots: '#3a4a58', weapon: 'greatsword', wcol: '#bff4ff', torsoW: 9.5, bulk: 1.5, scale: 3, pauldron: '#bff4ff', shield: '#5a6a78', shield2: '#5af0ff' };
  S.MOB_LOOKS.devorador_almas = { skin: '#2a2236', eyes: '#7affb0', glowEyes: '#7affb0', hairStyle: 'none', helm: 'hoodDark', body: '#120a1a', robe: '#0a0612', trim: '#3aff9a', cape: '#1a0a24', arms: '#120a1a', gloves: '#2a2236', legs: '#0a0612', boots: '#0a0612', weapon: 'scythe', wcol: '#7affb0', wcol2: '#1a1024', collar: '#3aff9a', torsoW: 7.5, scale: 2.6 };
  S.MOB_LOOKS.guardiao_caos = { skin: '#e6e1cf', helm: 'skull', eyes: '#ff3aff', glowEyes: '#ff3aff', hairStyle: 'none', body: '#2a0a3a', chest: '#6a1a8a', belt: '#ff3aff', arms: '#3a1a4a', gloves: '#e6e1cf', legs: '#2a0a3a', boots: '#1a0a24', cape: '#ff3aff', weapon: 'staff', orb: '#ff3aff', torsoW: 8.5, scale: 2.8, pauldron: '#e6e1cf' };
  S.DRAGON_LOOKS.dragao_abismo = { k: 1.55, body: '#140a26', belly: '#3a1a5a', wing: '#0a0418', wing2: '#4a1a8a', horn: '#c8c0e0', eye: '#a45cff', spikes: '#7a3aff', cracks: '#a45cff' };

  /** Morte especial: câmera lenta, zoom, onda de energia e título lendário. */
  function legendDeath(col, col2) {
    return (b, W) => {
      FX.slowmo(2, 0.22);
      if (DL.Cinema) DL.Cinema.focus(W, b.cx, b.cy, 1.6, 2.4, true);
      FX.flash(col, 0.6);
      for (let i = 0; i < 4; i++) Sp.after(W, 0.3 + i * 0.35, () => { FX.ring(b.cx, b.cy, i % 2 ? col2 : col, 40 + i * 40, 0.8, 4); FX.burst(b.cx, b.cy, { n: 50, colors: [col, col2, '#ffffff'], spd: 200, life: 1.2, grav: -30, size: 3, glow: true }); A('divine', 0.6); });
      W.banner = { title: 'LENDA DERROTADA', sub: b.name + ' — ' + b.title, t: 4, col };
    };
  }

  const SB = (DL.SECRET_BOSSES = {
    tita_primordial: {
      region: 3, site: 'covil', name: 'Titã Primordial', title: 'Aquele que Ergueu as Montanhas', sprite: 'tita_primordial', hp: 6000, dmg: 40, w: 60, h: 118, xp: 5000, gold: [900, 1200],
      weak: { ar: 1.4, raio: 1.3 }, resist: { terra: 0.3, fogo: 0.6 }, phases: [0.66, 0.33], walk: 40,
      lore: ['Antes dos dragões, os Titãs moldaram Eldoria com as próprias mãos.', 'Este dormiu sob as montanhas por mil anos. Seus passos ainda fazem a terra sangrar lava.'],
      intro: ['QUEM OUSA ACORDAR O ARQUITETO DO MUNDO?', 'Vou devolver você ao pó de onde veio.'],
      phaseText: ['O Titã arranca rochas incandescentes do chão!', 'A montanha inteira ruge com ele!'],
      moves: (M) => [
        M.slam({ box: [-10, -130, 120, 134], mult: 1.1, windup: 0.9, approach: true, reach: 80, waves: 2, waveH: 22, sfx: 'hammer' }),
        M.leap({ mult: 1.4, jump: 540, waveH: 24 }),
        M.charge({ spd: 240, mult: 1.2, windup: 0.9, rocks: 6 }),
        M.volley({ kind: 'boulder', n: 3, arc: true, r: 10, mult: 0.9, pose: 'heavy', interval: 0.45, sfx: 'swingHeavy', phase: 2 }),
        M.rain({ kind: 'rock', n: 12, interval: 0.14, mult: 0.75, target: 'mix', floor: 3, floorKind: 'lavafloor', el: 'fogo', phase: 2 }),
        M.summon({ type: 'golem_lava', n: 2, max: 2, phase: 3, w: 0.6 }),
        M.rain({ kind: 'meteor', n: 10, interval: 0.2, mult: 0.8, el: 'fogo', target: 'arena', phase: 3 }),
      ],
      reward: { title: 'Quebra-Montanhas', item: 'armadura' },
    },
    colosso_esquecido: {
      region: 5, site: 'covil', name: 'Colosso Esquecido', title: 'Guardião do Reino Perdido', sprite: 'colosso_esquecido', hp: 7800, dmg: 48, w: 56, h: 112, xp: 6500, gold: [1000, 1400],
      weak: { fogo: 1.5, raio: 1.2 }, resist: { ar: 0.4, terra: 0.6 }, phases: [0.6, 0.3], walk: 45,
      lore: ['Um reino inteiro foi selado sob o gelo para que o Colosso nunca despertasse.', 'Seus criadores morreram. Ele ainda cumpre a última ordem: "ninguém passa".'],
      intro: ['…INTRUSO… DETECTADO…', 'PROTOCOLO… DE… EXTERMÍNIO.'],
      phaseText: ['O núcleo do Colosso brilha: lasers de gelo!', 'Sobrecarga! O Colosso perde o controle!'],
      moves: (M) => [
        M.slam({ box: [0, -120, 110, 124], mult: 1.1, windup: 0.8, approach: true, reach: 80, waves: 1, waveH: 18, waveCol: '#bff4ff', el: 'ar' }),
        M.beam({ heights: [16], mult: 1.1, el: 'ar', color: '#5af0ff', windup: 0.9, sfx: 'light' }),
        M.charge({ spd: 280, mult: 1.2, windup: 0.8 }),
        M.beam({ heights: [16, 52], gap: 0.7, mult: 1.0, el: 'ar', color: '#5af0ff', windup: 0.9, sfx: 'light', phase: 2 }),
        M.rain({ kind: 'icicle', n: 14, interval: 0.12, mult: 0.7, target: 'arena', floor: 3, floorKind: 'ice', floorStatus: { type: 'slow', dur: 1.5, chance: 1, pow: 0.5 }, phase: 2 }),
        M.beam({ heights: [16, 52, 16, 52], gap: 0.5, mult: 0.9, el: 'ar', color: '#ffffff', windup: 0.7, sfx: 'light', phase: 3 }),
        M.leap({ mult: 1.5, jump: 520, waveH: 22, phase: 3 }),
      ],
      reward: { title: 'Desperta-Colossos', item: 'escudo' },
    },
    devorador_almas: {
      region: 6, site: 'covil', name: 'Devorador de Almas', title: 'A Fome que Não Morre', sprite: 'devorador_almas', hp: 8400, dmg: 52, w: 30, h: 76, xp: 7200, gold: [1100, 1500],
      weak: { luz: 1.8, fogo: 1.2 }, resist: { trevas: 0, raio: 0.7 }, phases: [0.66, 0.33], hover: true, walk: 60,
      lore: ['Um aprendiz de Vorthak tentou roubar almas do Submundo. Conseguiu. Todas.', 'Agora ele é feito delas — e cada uma grita para sair.'],
      intro: ['Mmm... sinto o cheiro de uma alma ABENÇOADA.', 'Ela vai ficar linda na minha coleção.'],
      phaseText: ['O Devorador libera as almas que consumiu!', 'Fome absoluta: cada golpe dele rouba sua vida!'],
      onPhase: (b, W, ph) => { if (ph === 3) b.lifesteal = 0.5; },
      moves: (M) => [
        M.volley({ kind: 'darkbolt', el: 'trevas', n: 6, spread: 0.2, spd: 170, homing: 1.6, mult: 0.55, sfx: 'soul' }),
        M.teleport({}),
        M.rain({ kind: 'darkpillar', el: 'trevas', n: 7, interval: 0.28, mult: 0.85, target: 'player', sw: 26, sh: 200, pose: 'cast', startSfx: 'soul' }),
        M.summon({ type: ['esqueleto', 'cavaleiro_trevas'], n: 3, max: 5, phase: 2 }),
        M.beam({ heights: [20, 48], gap: 0.9, mult: 1.0, el: 'trevas', color: '#7affb0', sfx: 'dark', windup: 0.9, phase: 2 }),
        M.volley({ kind: 'blackfire', el: 'trevas', n: 10, spread: 0.3, spd: 170, mult: 0.5, phase: 3, sfx: 'dark' }),
      ],
      reward: { title: 'Libertador de Almas', item: 'amuleto' },
    },
    dragao_abismo: {
      region: 7, site: 'covil', name: 'Dragão do Abismo', title: 'Sombra Primordial de Maldrak', sprite: 'dragao_abismo', hp: 11000, dmg: 60, w: 120, h: 76, xp: 9500, gold: [1400, 1800],
      weak: { luz: 1.6, raio: 1.2 }, resist: { trevas: 0.1, fogo: 0.5 }, phases: [0.66, 0.33], flying: true,
      lore: ['Quando Maldrak nasceu, sua sombra se soltou e caiu no Abismo.', 'Ela cresceu sozinha, faminta, esperando reencontrar o dono.'],
      intro: ['*Um rugido que apaga todas as luzes.*', 'Você tem o cheiro... do meu mestre... e o cheiro... de um deus.'],
      phaseText: ['O Dragão do Abismo apaga o céu!', 'Fúria do vazio: a arena desmorona!'],
      onPhase: (b, W, ph) => { if (DL.Env) DL.Env.darken(W, ph === 3 ? 999 : 12); },
      moves: (M) => [
        M.breath({ kind: 'blackfire', el: 'trevas', angle0: 0.15, angle1: 0.8, sweep: true, dur: 1.8, status: { type: 'burn', dur: 3, chance: 0.4, pow: 8 } }),
        M.slam({ box: [10, -76, 100, 78], mult: 1.1, windup: 0.6, pose: 'claw', approach: true, reach: 90 }),
        M.flight({ alt: 40, spd: 160, shots: 2, passes: 2, kind: 'darkbolt', el: 'trevas' }),
        M.charge({ spd: 260, mult: 1.2, windup: 0.8, h: 60, phase: 2 }),
        M.rain({ kind: 'meteor', n: 10, interval: 0.2, mult: 0.8, el: 'trevas', target: 'mix', floor: 3, floorKind: 'blackfire', phase: 2 }),
        M.flight({ alt: 40, spd: 180, drop: 2, passes: 3, dropKind: 'meteor', el: 'trevas', phase: 3 }),
        M.beam({ heights: [16, 48], gap: 0.6, mult: 1.0, el: 'trevas', color: '#a45cff', windup: 0.8, sfx: 'dark', phase: 3 }),
      ],
      reward: { title: 'Caçador de Sombras', item: 'arma' },
    },
    guardiao_caos: {
      region: 8, site: 'covil', name: 'Guardião do Caos', title: 'O Juiz Além do Fim', sprite: 'guardiao_caos', hp: 14000, dmg: 64, w: 32, h: 84, xp: 15000, gold: [2500, 3000],
      weak: {}, resist: {}, phases: [0.75, 0.5, 0.25], hover: true, walk: 70, needFinished: true,
      lore: ['Além do trono de Maldrak existe uma porta que nenhum mortal deveria abrir.', 'O Guardião do Caos não é bom nem mau. Ele apenas testa se as regras do mundo merecem existir.'],
      intro: ['Você derrotou o Devorador de Mundos. Divertido.', 'Agora vejamos se você vence quando AS REGRAS mudarem.'],
      phaseText: ['REGRA: os elementos estão invertidos!', 'REGRA: esquerda é direita!', 'REGRA: o chão é lava!'],
      onPhase: (b, W, ph) => {
        W.chaos = W.chaos || {};
        if (ph === 2) { W.chaos.invert = true; }
        if (ph === 3) { W.chaos.invert = false; W.chaos.mirror = true; }
        if (ph === 4) { W.chaos.mirror = false; W.chaos.lava = true; }
        FX.flash('#ff3aff', 0.4);
        A('event');
      },
      moves: (M) => [
        M.volley({ kind: 'fusion', n: 7, spread: 0.22, spd: 190, homing: 1.2, mult: 0.55, sfx: 'magic' }),
        M.teleport({}),
        M.rain({ kind: 'lightning', el: 'raio', n: 10, interval: 0.16, mult: 0.8, target: 'mix', sh: 100, pose: 'cast', startSfx: 'lightning' }),
        M.beam({ heights: [20, 48], gap: 0.8, mult: 1.0, el: 'luz', color: '#ff3aff', windup: 0.9, sfx: 'light', phase: 2 }),
        M.rain({ kind: 'meteor', n: 10, interval: 0.22, mult: 0.8, el: 'fogo', target: 'arena', phase: 2 }),
        M.summon({ type: ['cavaleiro_trevas', 'mago_mal'], n: 2, max: 3, phase: 3 }),
        M.rain({ kind: 'darkpillar', el: 'trevas', n: 8, interval: 0.25, mult: 0.85, target: 'player', sw: 26, sh: 200, pose: 'cast', phase: 4 }),
      ],
      reward: { title: 'Árbitro do Caos', item: 'anel' },
    },
  });
  for (const id in SB) {
    const D = SB[id];
    D.secret = true;
    D.deathFx = legendDeath(id === 'devorador_almas' ? '#7affb0' : id === 'colosso_esquecido' ? '#5af0ff' : id === 'tita_primordial' ? '#ffb02a' : id === 'dragao_abismo' ? '#a45cff' : '#ff3aff', '#ffffff');
    DL.BOSSES[id] = D;
  }
  DL.secretBossFor = (regionId) => { for (const id in SB) if (SB[id].region === regionId) return id; return null; };

  DL.Audio.addTheme('legend', { bpm: 150, root: 38, scale: 'harmonic', prog: [0, 1, 5, 4, 0, 6, 5, 4], seed: 777, lead: 'saw', pad: 1, drums: 3, bass: 2, dens: 0.95, choir: 1 });
})();
