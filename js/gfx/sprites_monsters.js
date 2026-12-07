/* =========================================================================
 * Gráficos: monstros (aranhas, cobras, morcegos, lobos, golems) e
 * visual dos inimigos humanoides e NPCs (usando o motor DL.Humanoid).
 * Todos os conjuntos têm as poses: idle, run, atk1, hurt, dead.
 * ========================================================================= */
(function () {
  const P = DL.Paint, U = DL.U, H = DL.Humanoid;
  const S = DL.Sprites;
  const POSES = { idle: 2, run: 4, atk1: 3, hurt: 1, dead: 3 };

  /** Gera um conjunto chamando draw(g, pose, i, n, W, H). */
  function build(W, Hh, draw, opts = {}) {
    const out = { poses: {}, ax: Math.round(W / 2), ay: Hh - 2, w: W, h: Hh };
    const set = opts.poses || POSES;
    for (const name in set) {
      out.poses[name] = [];
      for (let i = 0; i < set[name]; i++) {
        const { c, g } = P.canvas(W, Hh);
        if (name === 'dead') {
          g.save();
          g.translate(W / 2, Hh - 2);
          const k = (i + 1) / set[name];
          g.rotate(opts.deadRot === false ? 0 : k * 0.3);
          g.scale(1, 1 - k * 0.45);
          g.translate(-W / 2, -(Hh - 2));
          draw(g, 'hurt', 0, 1, W, Hh);
          g.restore();
        } else draw(g, name, i, set[name], W, Hh);
        P.finalize(c, { outline: opts.outline || '#0e0912' });
        out.poses[name].push(c);
      }
    }
    return out;
  }

  // ---- Aranha -----------------------------------------------------------------
  function spider(k, pal) {
    const W = Math.ceil(34 * k), Hh = Math.ceil(22 * k);
    return build(W, Hh, (g, pose, i, n) => {
      const fy = Hh - 2;
      const ph = pose === 'run' ? (i / n) * Math.PI * 2 : pose === 'idle' ? i * 0.5 : 0;
      const rear = pose === 'atk1' ? [2, 5, 1][i] : 0;
      const cx = W / 2 + (pose === 'atk1' ? [-2, 3, 1][i] * k : 0);
      const cy = fy - 7 * k - rear * k * 0.6;
      const legC = U.shade(pal.body, -0.15);
      // patas de trás (mais escuras)
      for (let side = 0; side < 2; side++) {
        for (let l = 0; l < 4; l++) {
          const off = (l % 2 === side ? 1 : -1) * Math.sin(ph + l) * 2 * k;
          const bx = cx + (l - 1.2) * 2.5 * k;
          const reach = (l - 1.5) * 5.5 * k;
          const kx = bx + reach * 0.9 + off, ky = cy - 5 * k - (rear && l === 3 ? 4 * k : 0);
          const fx = bx + reach * 1.6 + off * 1.5, ffy = rear && l === 3 ? cy - 6 * k : fy;
          const col = side === 0 ? U.shade(legC, -0.3) : legC;
          P.line(g, bx, cy, kx, ky, col, 1.6 * k);
          P.line(g, kx, ky, fx, ffy, col, 1.3 * k);
        }
      }
      P.ell(g, cx - 6 * k, cy - 1 * k, 7 * k, 5.5 * k, pal.body);
      if (pal.mark) {
        P.poly(g, [[cx - 9 * k, cy - 3 * k], [cx - 4 * k, cy - 3 * k], [cx - 6.5 * k, cy + 1 * k]], pal.mark);
        P.poly(g, [[cx - 6.5 * k, cy], [cx - 8.5 * k, cy + 3 * k], [cx - 4.5 * k, cy + 3 * k]], pal.mark);
      }
      P.ell(g, cx + 3 * k, cy, 4 * k, 3.4 * k, U.shade(pal.body, 0.1));
      const ec = pal.eye || '#ff3b3b';
      P.rect(g, cx + 4.5 * k, cy - 1.8 * k, Math.max(1, k), Math.max(1, k), ec);
      P.rect(g, cx + 6 * k, cy - 1.3 * k, Math.max(1, k), Math.max(1, k), ec);
      P.rect(g, cx + 5.5 * k, cy - 2.6 * k, Math.max(1, k * 0.8), Math.max(1, k * 0.8), ec);
      P.line(g, cx + 6 * k, cy + 1.5 * k, cx + 7.5 * k, cy + (pose === 'atk1' ? 4 : 3) * k, pal.fang || '#e8e0c8', Math.max(1, k * 0.9));
      if (pal.crown) {
        P.poly(g, [[cx + 1 * k, cy - 3 * k], [cx + 2 * k, cy - 7 * k], [cx + 3 * k, cy - 4 * k], [cx + 4 * k, cy - 7.5 * k], [cx + 5 * k, cy - 4 * k], [cx + 6 * k, cy - 6.5 * k], [cx + 6.5 * k, cy - 3 * k]], '#f2c14e');
      }
    });
  }

  // ---- Cobra / Serpente ---------------------------------------------------------
  function snake(k, pal) {
    const W = Math.ceil(34 * k), Hh = Math.ceil(22 * k);
    return build(W, Hh, (g, pose, i, n) => {
      const fy = Hh - 2;
      const ph = (pose === 'run' ? i / n : pose === 'idle' ? i * 0.25 : 0) * Math.PI * 2;
      const strike = pose === 'atk1' ? [0, 1, 0.6][i] : 0;
      const segs = 9;
      let prev = null;
      for (let s = 0; s < segs; s++) {
        const t = s / (segs - 1);
        const x = W / 2 - 13 * k + t * 20 * k + strike * 4 * k * t;
        const lift = t > 0.6 ? (t - 0.6) * (10 + strike * 14) * k : 0;
        const y = fy - 3 * k - Math.sin(ph + t * 6) * 1.5 * k * (1 - t) - lift;
        const r = (1.6 + Math.sin(t * Math.PI) * 1.6) * k;
        if (prev) P.line(g, prev[0], prev[1], x, y, s % 2 ? pal.body : pal.band || U.shade(pal.body, -0.2), r * 2);
        prev = [x, y, r];
      }
      const [hx, hy] = prev;
      P.ell(g, hx + 2 * k, hy, 3.6 * k, 2.6 * k, pal.body);
      P.rect(g, hx + 2.6 * k, hy - 1.4 * k, Math.max(1, k), Math.max(1, k), pal.eye || '#ffd23f');
      if (pose === 'atk1' && i > 0) {
        P.line(g, hx + 5 * k, hy + 0.5 * k, hx + 8 * k, hy + 1 * k, '#e0304a', Math.max(1, 0.8 * k));
        P.line(g, hx + 4 * k, hy + 1.5 * k, hx + 5 * k, hy + 3 * k, '#f4ecd0', Math.max(1, 0.8 * k));
      }
      if (pal.hood) P.ell(g, hx, hy, 2.2 * k, 4 * k, pal.hood);
    }, { deadRot: false });
  }

  // ---- Morcego -----------------------------------------------------------------
  function bat(k, pal) {
    const W = Math.ceil(30 * k), Hh = Math.ceil(22 * k);
    return build(W, Hh, (g, pose, i, n) => {
      const cx = W / 2, cy = Hh / 2;
      const fl = pose === 'atk1' ? 0.9 : pose === 'hurt' ? 0.2 : [-1, -0.2, 0.8, 0.2][(i + (pose === 'idle' ? 1 : 0)) % 4];
      for (const sd of [-1, 1]) {
        const tipY = cy - fl * 8 * k;
        P.poly(g, [[cx, cy - 1 * k], [cx + sd * 6 * k, cy - 3 * k - fl * 4 * k], [cx + sd * 13 * k, tipY], [cx + sd * 10 * k, cy + 2 * k], [cx + sd * 7 * k, cy + 1 * k], [cx + sd * 4 * k, cy + 3 * k]], sd < 0 ? U.shade(pal.wing, -0.25) : pal.wing);
      }
      P.ell(g, cx, cy, 3.5 * k, 4 * k, pal.body);
      P.poly(g, [[cx - 2.5 * k, cy - 3 * k], [cx - 2 * k, cy - 7 * k], [cx - 0.5 * k, cy - 3.5 * k]], pal.body);
      P.poly(g, [[cx + 0.5 * k, cy - 3.5 * k], [cx + 2 * k, cy - 7 * k], [cx + 2.5 * k, cy - 3 * k]], pal.body);
      P.rect(g, cx + 0.5 * k, cy - 1.5 * k, Math.max(1, k), Math.max(1, k), pal.eye || '#ff3030');
      P.rect(g, cx + 2 * k, cy - 1.5 * k, Math.max(1, k), Math.max(1, k), pal.eye || '#ff3030');
    }, { poses: { idle: 4, run: 4, atk1: 1, hurt: 1, dead: 2 } });
  }

  // ---- Lobo ---------------------------------------------------------------------
  function wolf(k, pal) {
    const W = Math.ceil(40 * k), Hh = Math.ceil(26 * k);
    return build(W, Hh, (g, pose, i, n) => {
      const fy = Hh - 2;
      const ph = pose === 'run' ? (i / n) * Math.PI * 2 : 0;
      const lunge = pose === 'atk1' ? [-1, 3, 2][i] : 0;
      const by = fy - 10 * k - (pose === 'run' ? Math.abs(Math.sin(ph)) * 1.5 * k : 0) - (pose === 'atk1' && i === 1 ? 3 * k : 0);
      const cx = W / 2 + lunge * k;
      const legs = [[-6, 0], [-4, Math.PI], [5, Math.PI * 0.5], [7, Math.PI * 1.5]];
      legs.forEach(([ox, o], li) => {
        const sw = pose === 'run' ? Math.sin(ph + o) * 4 * k : pose === 'atk1' ? (ox > 0 ? 3 : -3) * k * (i === 1 ? 1 : 0) : 0;
        const col = li % 2 ? U.shade(pal.body, -0.3) : pal.body;
        P.line(g, cx + ox * k, by + 2 * k, cx + ox * k + sw, fy - 0.5, col, 2.4 * k);
      });
      P.curve(g, [[cx - 9 * k, by - 1 * k], [cx - 14 * k, by - 4 * k], [cx - 17 * k, by - 2 * k]], pal.body, 2.6 * k);
      P.ell(g, cx, by, 10 * k, 5 * k, pal.body);
      P.ell(g, cx + 6 * k, by + 1 * k, 5 * k, 4.5 * k, pal.chest || U.shade(pal.body, 0.2));
      const hx = cx + 11 * k, hy = by - 4 * k + (pose === 'atk1' && i === 1 ? 2 * k : 0);
      P.ell(g, hx, hy, 4.5 * k, 3.6 * k, pal.body);
      P.poly(g, [[hx + 2 * k, hy - 1 * k], [hx + 8 * k, hy + 1 * k], [hx + 2 * k, hy + 3 * k]], pal.body);
      if (pose === 'atk1' && i > 0) P.poly(g, [[hx + 2 * k, hy + 2 * k], [hx + 7 * k, hy + 4 * k], [hx + 2 * k, hy + 4.5 * k]], '#5a1a24');
      P.poly(g, [[hx - 3 * k, hy - 2 * k], [hx - 2 * k, hy - 7 * k], [hx + 0 * k, hy - 2.5 * k]], pal.body);
      P.rect(g, hx + 1.5 * k, hy - 1.5 * k, Math.max(1, 1.2 * k), Math.max(1, k), pal.eye || '#ffd23f');
    });
  }

  // ---- Golem ---------------------------------------------------------------------
  function golem(k, pal) {
    const W = Math.ceil(46 * k), Hh = Math.ceil(46 * k);
    return build(W, Hh, (g, pose, i, n) => {
      const fy = Hh - 2;
      const step = pose === 'run' ? Math.sin((i / n) * Math.PI * 2) : 0;
      const raise = pose === 'atk1' ? [1, -0.6, -0.4][i] : 0;
      const cx = W / 2;
      const ty = fy - 16 * k + (pose === 'atk1' && i > 0 ? 2 * k : 0);
      const rock = pal.body, dark = U.shade(pal.body, -0.3);
      P.rect(g, cx - 7 * k + step * 2 * k, ty + 6 * k, 5 * k, 10 * k, dark);
      P.rect(g, cx + 2 * k - step * 2 * k, ty + 6 * k, 5 * k, 10 * k, rock);
      P.poly(g, [[cx - 10 * k, ty - 10 * k], [cx + 9 * k, ty - 12 * k], [cx + 11 * k, ty + 6 * k], [cx - 9 * k, ty + 8 * k]], rock);
      P.rect(g, cx - 3 * k, ty - 17 * k, 8 * k, 7 * k, rock);
      P.rect(g, cx + 1 * k, ty - 15 * k, 3 * k, 1.5 * k, pal.core);
      P.circ(g, cx + 1 * k, ty - 2 * k, 2.8 * k, pal.core);
      P.line(g, cx - 6 * k, ty - 6 * k, cx - 2 * k, ty + 2 * k, dark, 1 * k);
      P.line(g, cx + 5 * k, ty - 8 * k, cx + 7 * k, ty, dark, 1 * k);
      // braços
      const ay = ty - 8 * k + raise * 10 * k;
      P.ell(g, cx - 11 * k, ty - 6 * k, 4 * k, 4 * k, dark);
      P.rect(g, cx - 15 * k, ty - 4 * k, 6 * k, 14 * k, dark);
      P.ell(g, cx + 12 * k, ty - 7 * k, 4.5 * k, 4.5 * k, rock);
      if (raise < 0) P.rect(g, cx + 10 * k, ay - 6 * k, 7 * k, 14 * k, rock);
      else P.rect(g, cx + 10 * k, ty - 4 * k + raise * 4 * k, 7 * k, 15 * k, rock);
      if (pal.crystals) for (let s = 0; s < 3; s++) P.poly(g, [[cx - 6 * k + s * 5 * k, ty - 10 * k], [cx - 4.5 * k + s * 5 * k, ty - 16 * k], [cx - 3 * k + s * 5 * k, ty - 10 * k]], pal.crystals);
    });
  }

  // ---- Visual dos humanoides inimigos e NPCs -------------------------------------
  S.MOB_LOOKS = {
    goblin: { skin: '#62a84a', ears: 'goblin', eyes: '#ffdf3a', headR: 5, hairStyle: 'none', body: '#7a5a30', belt: '#3a2618', legs: '#5a4026', boots: '#3a2618', arms: '#62a84a', weapon: 'dagger', leg: 4.6, torso: 7.5, torsoW: 6.5, scale: 0.85 },
    esqueleto: { bones: true, helm: 'skull', eyes: '#7fe0ff', legs: '#e6e1cf', arms: '#e6e1cf', weapon: 'sword', wcol: '#9a8f80', wcol2: '#5a4a3a', scale: 1 },
    orc: { skin: '#6b8f3a', tusks: true, eyes: '#ff4020', hair: '#1c1410', hairStyle: 'mohawk', body: '#4a4a52', chest: '#6a6a74', belt: '#5a3a22', arms: '#6b8f3a', legs: '#3a2e26', boots: '#2a1e18', weapon: 'axe', wcol: '#b8bcc4', torsoW: 8.5, bulk: 1.2, pauldron: '#6a6a74', scale: 1.15 },
    troll: { skin: '#7a908c', eyes: '#ffd23f', jaw: true, tusks: true, hairStyle: 'none', body: '#7a908c', belly: '#98aca4', skirt: '#5a4430', arms: '#7a908c', legs: '#6a807c', boots: '#6a807c', weapon: 'club', torsoW: 9, bulk: 1.35, hunch: 2.5, armLen: 1.3, scale: 1.45 },
    troll_gigante: { skin: '#5e7470', eyes: '#ff6a2a', jaw: true, tusks: true, body: '#5e7470', belly: '#7e948e', skirt: '#3a2a1e', arms: '#5e7470', legs: '#4e6460', boots: '#4e6460', weapon: 'club', wcol: '#5a4a3a', torsoW: 9.5, bulk: 1.5, hunch: 3, armLen: 1.35, scale: 1.9 },
    ciclope: { skin: '#c99a6a', oneEye: true, eyes: '#b31d1d', hairStyle: 'none', body: '#c99a6a', belly: '#d9b088', skirt: '#6b4a2a', arms: '#c99a6a', legs: '#b98a5a', boots: '#6b4a2a', weapon: 'club', wcol: '#6b4a2a', torsoW: 9, bulk: 1.4, armLen: 1.2, scale: 1.75, headR: 5.4 },
    mago_mal: { helm: 'hoodDark', helmCol: '#2a1838', eyes: '#c04cff', body: '#2a1838', robe: '#1f1030', trim: '#8a3cff', arms: '#2a1838', gloves: '#3a2a48', legs: '#1f1030', boots: '#1f1030', weapon: 'staff', orb: '#b35cff', wcol2: '#3a2a2a', scale: 1.05 },
    cavaleiro_trevas: { helm: 'knight', helmCol: '#2a2630', plume: '#8e1e2a', body: '#24202a', chest: '#3a3442', tabard: '#5a1018', arms: '#2e2a36', gloves: '#1a161e', legs: '#24202a', boots: '#141018', belt: '#8e1e2a', cape: '#3a0c14', pauldron: '#3a3442', weapon: 'greatsword', wcol: '#b0a8c0', wglow: '#ff3b3b', torsoW: 8.5, bulk: 1.1, scale: 1.2, glowEyes: '#ff2a2a' },
    // Chefes humanoides
    gorlak: { skin: '#4f9a3c', ears: 'goblin', eyes: '#ff3b1f', helm: 'crown', headR: 5.2, body: '#8a2a1e', chest: '#b83a2a', belt: '#3a2618', legs: '#5a4026', boots: '#3a2618', arms: '#4f9a3c', weapon: 'cleaver', wcol: '#c8ccd4', torsoW: 8, bulk: 1.3, pauldron: '#7a7a84', cape: '#5a1a12', scale: 1.9, hunch: 1 },
    rei_troll: { skin: '#6a8480', eyes: '#ff3b1f', jaw: true, tusks: true, helm: 'crown', body: '#6a8480', belly: '#8aa49e', skirt: '#4a2a5a', cape: '#5a1a5a', arms: '#6a8480', legs: '#5a7470', boots: '#3a2a22', weapon: 'club', wcol: '#4a3a2a', torsoW: 10, bulk: 1.55, hunch: 3, armLen: 1.35, scale: 2.6 },
    mago_supremo: { helm: 'horns', skin: '#3a3048', eyes: '#ff2a6a', glowEyes: '#ff2a6a', hairStyle: 'none', body: '#1a0e26', robe: '#140a20', trim: '#d1a12a', cape: '#2a0e3a', arms: '#1a0e26', gloves: '#3a3048', legs: '#140a20', boots: '#140a20', weapon: 'scythe', wcol: '#c8c0e0', wcol2: '#2a1e2a', collar: '#d1a12a', torsoW: 8, scale: 2.3 },
    ciclope_ancestral: { skin: '#8a6a8a', oneEye: true, eyes: '#ff2a2a', hairStyle: 'none', helm: 'horns', body: '#8a6a8a', belly: '#a888a0', skirt: '#2a1a2a', arms: '#8a6a8a', legs: '#7a5a7a', boots: '#3a2a3a', weapon: 'club', wcol: '#4a4a5a', torsoW: 9.5, bulk: 1.5, armLen: 1.25, scale: 2.9, headR: 5.6, pauldron: '#4a4a5a' },
    // NPCs da vila
    anciao: { skin: '#e8c0a0', beard: '#f0f0f4', hair: '#e8e8ee', hairStyle: 'short', body: '#5a4a8a', robe: '#4a3a7a', trim: '#e5b94a', arms: '#5a4a8a', legs: '#3a2a5a', boots: '#3a2a5a', weapon: 'staff', orb: '#9ff3ff', scale: 1 },
    ferreiro: { skin: '#d9a47a', beard: '#3a2414', hair: '#3a2414', hairStyle: 'short', body: '#6a4a3a', chest: '#8a6a52', belt: '#2a1a12', arms: '#d9a47a', legs: '#3a2e26', boots: '#2a1e18', weapon: 'hammer', wcol: '#8a8a94', torsoW: 8.5, bulk: 1.15, scale: 1 },
    aldea: { skin: '#f3cba5', hair: '#e0b040', hairStyle: 'long', body: '#c0504a', skirt: '#8a2a3a', arms: '#f3cba5', legs: '#8a2a3a', boots: '#4a2e1a', weapon: 'none', scale: 0.95 },
    guarda: { skin: '#e8b890', helm: 'knight', helmCol: '#8a94a4', body: '#7a8494', tabard: '#2c4a9a', arms: '#6a7484', legs: '#5a6474', boots: '#3a4050', weapon: 'spear', scale: 1 },
  };

  const BUILDERS = {
    aranha: () => spider(0.8, { body: '#3a2a3e', mark: '#c0302a' }),
    aranha_gigante: () => spider(1.5, { body: '#2a1a30', mark: '#e0c020', eye: '#ff2020' }),
    aranha_rainha: () => spider(3.6, { body: '#1e1024', mark: '#c02040', eye: '#ff1a4a', crown: true }),
    cobra: () => snake(0.8, { body: '#5a9a3a', band: '#3a6a2a', eye: '#ffd23f' }),
    serpente: () => snake(1.7, { body: '#4a6a2a', band: '#c0a030', eye: '#ff3b3b', hood: '#3a5a20' }),
    morcego: () => bat(0.8, { body: '#3a2440', wing: '#5a2e60', eye: '#ff3030' }),
    morcego_gelo: () => bat(0.9, { body: '#3a5a7a', wing: '#6a9ac0', eye: '#bff4ff' }),
    lobo: () => wolf(1, { body: '#3a3050', chest: '#5a4a70', eye: '#c04cff' }),
    lobo_gelo: () => wolf(1, { body: '#c8d8e8', chest: '#e8f0f8', eye: '#3aa0ff' }),
    golem: () => golem(1.25, { body: '#7a7468', core: '#7fd8ff' }),
    golem_lava: () => golem(1.25, { body: '#3a2a26', core: '#ff7a1a', crystals: '#ff5a1a' }),
    golem_gelo: () => golem(1.3, { body: '#8ab0cc', core: '#e8faff', crystals: '#bff4ff' }),
    golem_ancestral: () => golem(1.6, { body: '#3a2e40', core: '#c04cff', crystals: '#8a3cff' }),
  };

  S.mobs = {};
  /** Retorna (e constrói sob demanda) o conjunto de quadros de um monstro. */
  S.mob = function (key) {
    if (S.mobs[key]) return S.mobs[key];
    let set;
    if (BUILDERS[key]) set = BUILDERS[key]();
    else if (S.MOB_LOOKS[key]) {
      const look = S.MOB_LOOKS[key];
      set = H.build(look, look.scale || 1, S.MOB_POSES);
    } else if (S.DRAGON_LOOKS && S.DRAGON_LOOKS[key]) set = S.dragon(S.DRAGON_LOOKS[key]);
    else {
      console.warn('Sprite desconhecido', key);
      set = BUILDERS.aranha();
    }
    return (S.mobs[key] = set);
  };
  S.mobFrame = function (key, pose, t, fps = 8, loop = true) {
    const set = S.mob(key);
    const fr = set.poses[pose] || set.poses.idle || set.poses.run;
    let i = Math.floor(t * fps);
    i = loop ? i % fr.length : Math.min(i, fr.length - 1);
    return fr[i];
  };
})();
