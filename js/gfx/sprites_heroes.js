/* =========================================================================
 * Gráficos: motor de humanoides (esqueleto 2D) + sprites dos heróis.
 * Cada quadro é gerado a partir de uma "pose" (ângulos de braços/pernas,
 * arma, inclinação) e depois pixelizado. O mesmo motor desenha goblins,
 * esqueletos, orcs, trolls, ciclopes, magos e cavaleiros das trevas.
 * ========================================================================= */
(function () {
  const P = DL.Paint, U = DL.U;
  const S = (DL.Sprites = DL.Sprites || {});

  // Quantidade de quadros por pose
  S.HERO_POSES = { idle: 4, run: 6, jump: 1, fall: 1, atk1: 3, atk2: 3, atk3: 3, heavy: 4, block: 1, hurt: 1, dead: 3, cast: 2, dodge: 4 };
  S.MOB_POSES = { idle: 2, run: 4, atk1: 3, heavy: 4, hurt: 1, dead: 3, cast: 2 };

  // ---- Poses ---------------------------------------------------------------
  const HOLD = { sword: -1.0, staff: -1.45, spear: -0.25, hammer: -1.1, bow: 0, katana: -0.7, dagger: -0.3, club: -1.1, axe: -1.0, greatsword: -1.2, cleaver: -1.0, none: 0.4, scythe: -1.3 };

  function base(style) {
    return {
      by: 0, lean: 0, la: { a: 0.12, k: 0.05 }, ra: { a: -0.12, k: 0.05 },
      af: { s: 0.35, e: 0.55 }, ab: { s: -0.15, e: 0.35 }, wa: HOLD[style] !== undefined ? HOLD[style] : -1,
      rot: 0, pivot: null, cp: 0.15, tilt: 0, drawBow: false,
    };
  }

  /** Retorna a pose do quadro i (de n) da animação "name" para o estilo de arma. */
  S.pose = function (name, i, n, style) {
    const p = base(style);
    const ranged = style === 'bow';
    const staff = style === 'staff';
    const thrust = style === 'spear';
    switch (name) {
      case 'idle': {
        const b = [0, 0, 1, 1][i % 4] || 0;
        p.by = b * 0.6;
        p.af.s += b * 0.05;
        p.cp = 0.1 + b * 0.04;
        if (ranged) { p.af = { s: 0.6, e: 0.4 }; p.wa = 0; }
        break;
      }
      case 'run': {
        const ph = (i / n) * Math.PI * 2;
        const sw = Math.sin(ph);
        p.la = { a: 0.75 * sw, k: 0.15 + 0.9 * Math.max(0, -Math.cos(ph)) };
        p.ra = { a: -0.75 * sw, k: 0.15 + 0.9 * Math.max(0, Math.cos(ph)) };
        p.by = -Math.abs(Math.cos(ph)) * 1.2 + 0.6;
        p.af = { s: 0.4 - 0.7 * sw, e: 0.9 };
        p.ab = { s: 0.7 * sw - 0.1, e: 0.9 };
        p.lean = 1.5;
        p.cp = 0.75;
        if (ranged) p.wa = 0.2;
        break;
      }
      case 'jump':
        p.la = { a: 0.7, k: 1.4 }; p.ra = { a: -0.1, k: 0.6 };
        p.af = { s: 1.8, e: 0.4 }; p.ab = { s: -1.6, e: 0.3 }; p.cp = 0.9; p.by = -1;
        break;
      case 'fall':
        p.la = { a: 0.35, k: 0.4 }; p.ra = { a: -0.35, k: 0.3 };
        p.af = { s: 1.3, e: 0.2 }; p.ab = { s: -1.3, e: 0.2 }; p.cp = 1.1;
        break;
      case 'atk1': case 'atk2': case 'atk3': {
        const legs = [[0.35, 0.2, -0.45, 0.1], [0.6, 0.35, -0.6, 0.05], [0.55, 0.3, -0.55, 0.1]][i] || [0.3, 0.1, -0.3, 0.1];
        p.la = { a: legs[0], k: legs[1] }; p.ra = { a: legs[2], k: legs[3] };
        if (ranged) {
          p.af = { s: 1.57, e: 0 };
          p.ab = { s: [1.2, 1.1, 1.5][i], e: [1.9, 2.1, 0.5][i] };
          p.drawBow = i < 2;
          p.wa = name === 'atk2' ? -0.25 : 0;
          p.lean = [0, -1, 1][i];
        } else if (staff) {
          p.af = { s: [1.0, 1.9, 1.6][i], e: [0.8, 0.1, 0.2][i] };
          p.wa = [-1.3, -0.35, -0.5][i];
          p.ab = { s: [-0.5, 0.6, 0.3][i], e: 0.6 };
          p.lean = [-1, 2, 1][i];
        } else if (thrust || name === 'atk3') {
          p.af = { s: [0.7, 1.57, 1.5][i], e: [1.5, 0, 0.1][i] };
          p.wa = [0, 0, 0.1][i];
          p.lean = [-1, 3, 2][i];
          p.ab = { s: [-0.6, -0.8, -0.6][i], e: 0.4 };
        } else if (name === 'atk1') {
          p.af = { s: [2.7, 1.5, 0.8][i], e: [0.2, 0.1, 0.3][i] };
          p.wa = [-2.4, 0.1, 0.95][i];
          p.lean = [-1, 2, 2][i];
          p.ab = { s: [-0.4, 0.3, 0.2][i], e: 0.5 };
        } else {
          p.af = { s: [0.6, 1.9, 2.7][i], e: [0.3, 0.1, 0.2][i] };
          p.wa = [1.0, -0.5, -1.7][i];
          p.lean = [1, 2, 0][i];
          p.ab = { s: [0.2, -0.3, -0.5][i], e: 0.5 };
        }
        p.cp = 0.5;
        break;
      }
      case 'heavy': {
        p.by = [0, -1, 2, 2.5][i];
        p.lean = [-1, -2, 3, 3][i];
        p.la = { a: [0.3, 0.3, 0.8, 0.8][i], k: [0.3, 0.2, 0.8, 0.9][i] };
        p.ra = { a: [-0.3, -0.4, -0.7, -0.7][i], k: 0.2 };
        if (ranged) {
          p.af = { s: 1.65, e: 0 };
          p.ab = { s: [1.1, 1.0, 1.0, 1.5][i], e: [2.0, 2.3, 2.3, 0.4][i] };
          p.drawBow = i < 3; p.wa = -0.15; p.by = 0; p.lean = [0, -1, -1, 1][i];
        } else if (staff) {
          p.af = { s: [2.6, 3.0, 2.4, 1.8][i], e: 0.1 }; p.wa = [-1.5, -1.6, -1.2, -0.8][i];
          p.ab = { s: [2.4, 2.8, 1.8, 1.2][i], e: 0.2 };
        } else if (thrust) {
          p.af = { s: [0.6, 0.5, 1.57, 1.57][i], e: [1.6, 1.7, 0, 0][i] }; p.wa = [-0.1, -0.1, 0, 0][i];
        } else {
          p.af = { s: [2.8, 3.0, 1.3, 0.7][i], e: [0.1, 0.0, 0.1, 0.2][i] };
          p.wa = [-2.6, -3.0, 0.6, 1.25][i];
          p.ab = { s: [2.2, 2.5, 0.6, 0.3][i], e: 0.3 };
        }
        p.cp = 0.6;
        break;
      }
      case 'block':
        p.la = { a: 0.4, k: 0.3 }; p.ra = { a: -0.5, k: 0.2 }; p.by = 1;
        p.af = { s: 1.3, e: 1.0 }; p.ab = { s: 1.35, e: 0.55 };
        p.wa = ranged ? 0 : -1.55;
        break;
      case 'hurt':
        p.lean = -2.5; p.tilt = -1;
        p.af = { s: -0.4, e: 0.6 }; p.ab = { s: 0.9, e: 0.4 };
        p.la = { a: 0.3, k: 0.3 }; p.ra = { a: -0.2, k: 0.1 };
        p.wa = 0.6;
        break;
      case 'dead':
        p.rot = [-0.35, -1.0, -1.57][i];
        p.pivot = 'hip';
        p.af = { s: -0.6 - i * 0.4, e: 0.3 }; p.ab = { s: 0.8 + i * 0.3, e: 0.3 };
        p.la = { a: 0.4, k: 0.5 }; p.ra = { a: 0.1, k: 0.4 };
        p.wa = 1.4;
        break;
      case 'cast':
        p.af = { s: [2.1, 1.75][i], e: -0.15 }; p.ab = { s: [2.3, 2.0][i], e: 0.2 };
        p.wa = staff ? -1.1 : [-0.9, -0.6][i]; p.lean = 1;
        p.la = { a: 0.3, k: 0.1 }; p.ra = { a: -0.35, k: 0.1 };
        break;
      case 'dodge':
        p.by = 8; p.la = { a: 1.4, k: 2.3 }; p.ra = { a: 1.1, k: 2.1 };
        p.af = { s: 1.3, e: 1.5 }; p.ab = { s: 1.0, e: 1.5 }; p.wa = 1.1;
        p.rot = (i / n) * Math.PI * 2; p.pivot = 'center';
        break;
    }
    return p;
  };

  // ---- Motor de desenho do humanoide -----------------------------------------
  const H = (DL.Humanoid = {});
  const sin = Math.sin, cos = Math.cos;

  function limb(g, x, y, a1, a2, l1, l2, col, col2, w) {
    const kx = x + sin(a1) * l1, ky = y + cos(a1) * l1;
    const ex = kx + sin(a2) * l2, ey = ky + cos(a2) * l2;
    P.line(g, x, y, kx, ky, col, w);
    P.line(g, kx, ky, ex, ey, col2 || col, w * 0.92);
    return { kx, ky, ex, ey };
  }

  function drawWeapon(g, cfg, p, hx, hy, s, bx, by) {
    const t = cfg.weapon;
    const a = p.wa;
    const dx = cos(a), dy = sin(a);
    const L = (cfg.wlen || 1) * s;
    const steel = cfg.wcol || '#d6dde8', hilt = cfg.wcol2 || '#c9962e';
    if (t === 'sword' || t === 'greatsword' || t === 'cleaver' || t === 'katana' || t === 'dagger') {
      const len = { sword: 13, greatsword: 19, cleaver: 13, katana: 16, dagger: 7 }[t] * L;
      const wid = { sword: 2.4, greatsword: 3.6, cleaver: 4.5, katana: 1.8, dagger: 2 }[t] * s;
      P.line(g, hx - dx * 2 * s, hy - dy * 2 * s, hx, hy, '#4a2c1a', 2 * s);
      const tx = hx + dx * len, ty = hy + dy * len;
      P.line(g, hx, hy, tx, ty, steel, wid, t === 'cleaver' ? 'butt' : 'round');
      if (t !== 'cleaver') P.line(g, hx + dx * 2 * s, hy + dy * 2 * s, tx - dx * s, ty - dy * s, U.shade(steel, 0.5), Math.max(1, wid * 0.3));
      if (t !== 'katana' && t !== 'dagger') {
        const px = -dy * 3.5 * s, py = dx * 3.5 * s;
        P.line(g, hx + px, hy + py, hx - px, hy - py, hilt, 1.8 * s);
      } else P.line(g, hx - dy * 1.6 * s, hy + dx * 1.6 * s, hx + dy * 1.6 * s, hy - dx * 1.6 * s, hilt, 1.6 * s);
      if (cfg.wglow) P.line(g, hx + dx * 3 * s, hy + dy * 3 * s, tx, ty, cfg.wglow, Math.max(1, wid * 0.35));
    } else if (t === 'axe') {
      const len = 13 * L;
      P.line(g, hx - dx * 3 * s, hy - dy * 3 * s, hx + dx * len, hy + dy * len, '#5a3a22', 2 * s);
      const tx = hx + dx * (len - 3 * s), ty = hy + dy * (len - 3 * s);
      P.poly(g, [[tx, ty], [tx - dy * 6 * s + dx * 3 * s, ty + dx * 6 * s + dy * 3 * s], [tx - dy * 6 * s - dx * 4 * s, ty + dx * 6 * s - dy * 4 * s]], steel);
    } else if (t === 'club') {
      const len = 13 * L;
      P.line(g, hx - dx * 2 * s, hy - dy * 2 * s, hx + dx * len, hy + dy * len, cfg.wcol || '#7a5230', 3 * s);
      P.circ(g, hx + dx * len, hy + dy * len, 3.2 * s, cfg.wcol || '#7a5230');
      P.px(g, hx + dx * len - s, hy + dy * len - s, '#c8c0b0');
    } else if (t === 'hammer') {
      const len = 13 * L;
      P.line(g, hx - dx * 3 * s, hy - dy * 3 * s, hx + dx * len, hy + dy * len, '#6b4a2a', 2 * s);
      const tx = hx + dx * len, ty = hy + dy * len;
      P.line(g, tx - dy * 4 * s, ty + dx * 4 * s, tx + dy * 4 * s, ty - dx * 4 * s, steel, 5 * s, 'butt');
      P.line(g, tx - dy * 4 * s, ty + dx * 4 * s, tx + dy * 4 * s, ty - dx * 4 * s, hilt, 1.2 * s, 'butt');
    } else if (t === 'staff' || t === 'scythe') {
      const len = 15 * L;
      P.line(g, hx - dx * 8 * s, hy - dy * 8 * s, hx + dx * len, hy + dy * len, cfg.wcol2 || '#6b4423', 1.8 * s);
      const tx = hx + dx * len, ty = hy + dy * len;
      if (t === 'scythe') {
        P.curve(g, [[tx, ty], [tx + 5 * s, ty + 1 * s], [tx + 8 * s, ty + 5 * s]], steel, 2 * s);
      } else {
        P.line(g, tx - dy * 2 * s, ty + dx * 2 * s, tx + dy * 2 * s, ty - dx * 2 * s, hilt, 1.4 * s);
        P.circ(g, tx + dx * 2 * s, ty + dy * 2 * s, 2.6 * s, cfg.orb || '#7fd8ff');
        P.px(g, tx + dx * 2 * s - s * 0.5, ty + dy * 2 * s - s, '#ffffff');
      }
    } else if (t === 'spear') {
      const len = 17 * L;
      P.line(g, hx - dx * 9 * s, hy - dy * 9 * s, hx + dx * len, hy + dy * len, '#6b4423', 1.8 * s);
      const tx = hx + dx * len, ty = hy + dy * len;
      P.poly(g, [[tx + dx * 6 * s, ty + dy * 6 * s], [tx - dy * 2.5 * s, ty + dx * 2.5 * s], [tx + dy * 2.5 * s, ty - dx * 2.5 * s]], steel);
      P.line(g, tx - dy * 2 * s, ty + dx * 2 * s, tx + dy * 2 * s, ty - dx * 2 * s, '#c0392b', 1.2 * s);
    } else if (t === 'bow') {
      // arco vertical na mão da frente, corda até a mão de trás quando puxando
      const r = 10 * s;
      const cxB = hx - cos(a) * 4 * s, cyB = hy - sin(a) * 4 * s;
      g.strokeStyle = cfg.wcol || '#8a5a2b';
      g.lineWidth = 2 * s;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(cxB, cyB, r, a - 1.15, a + 1.15);
      g.stroke();
      const e1x = cxB + cos(a - 1.15) * r, e1y = cyB + sin(a - 1.15) * r;
      const e2x = cxB + cos(a + 1.15) * r, e2y = cyB + sin(a + 1.15) * r;
      const sx = p.drawBow ? bx : (e1x + e2x) / 2, sy = p.drawBow ? by : (e1y + e2y) / 2;
      P.line(g, e1x, e1y, sx, sy, '#e8e2d0', 0.9 * s, 'butt');
      P.line(g, sx, sy, e2x, e2y, '#e8e2d0', 0.9 * s, 'butt');
      if (p.drawBow) P.line(g, bx, by, bx + dx * 16 * s, by + dy * 16 * s, '#d9c08a', 1 * s);
    } else if (t === 'claw') {
      for (let k = -1; k <= 1; k++) P.line(g, hx, hy, hx + cos(a + k * 0.3) * 5 * s, hy + sin(a + k * 0.3) * 5 * s, steel, 1 * s);
    }
  }

  function drawShield(g, cfg, x, y, s) {
    const c = cfg.shield;
    const w = 7 * s, h = 10 * s;
    P.poly(g, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h * 0.15], [x, y + h / 2 + s], [x - w / 2, y + h * 0.15]], c);
    P.line(g, x, y - h / 2 + s, x, y + h / 2 - s, cfg.shield2 || '#f2d27a', 1.3 * s, 'butt');
    P.line(g, x - w / 2 + s, y - h * 0.12, x + w / 2 - s, y - h * 0.12, cfg.shield2 || '#f2d27a', 1.3 * s, 'butt');
  }

  function drawHead(g, cfg, x, y, s) {
    const r = (cfg.headR || 4.6) * s;
    const skin = cfg.skin || '#f0c8a0';
    const hair = cfg.hair || '#3b2414';
    const hs = cfg.hairStyle;
    // cabelo de trás
    if (hs === 'long' || hs === 'ponytail') {
      P.ell(g, x - r * 0.5, y + r * 0.5, r * 0.8, r * 1.2, hair);
      if (hs === 'ponytail') P.curve(g, [[x - r * 0.7, y - r * 0.3], [x - r * 1.6, y + r * 0.2], [x - r * 1.9, y + r * 1.2]], hair, 2.2 * s);
    }
    if (cfg.helm === 'hoodDark') {
      P.ell(g, x - s * 0.5, y, r * 1.15, r * 1.2, cfg.helmCol || '#1d1428');
      P.ell(g, x + r * 0.35, y + s * 0.5, r * 0.6, r * 0.65, '#05030a');
      const ec = cfg.eyes || '#ff3030';
      P.rect(g, x + r * 0.3, y, s * 1.2, s, ec);
      P.rect(g, x + r * 0.75, y, s * 1.1, s, ec);
      return;
    }
    if (cfg.helm === 'skull') {
      P.circ(g, x, y, r, '#e8e2cf');
      P.rect(g, x + r * 0.05, y + r * 0.4, r * 0.95, r * 0.75, '#e8e2cf');
      P.rect(g, x + r * 0.25, y - r * 0.2, s * 1.6, s * 1.6, '#160d12');
      P.rect(g, x + r * 0.75, y - r * 0.2, s * 1.3, s * 1.6, '#160d12');
      if (cfg.eyes) { P.rect(g, x + r * 0.35, y - r * 0.1, s, s, cfg.eyes); }
      P.line(g, x + r * 0.3, y + r * 0.9, x + r * 1.0, y + r * 0.9, '#160d12', 0.7 * s);
      return;
    }
    // rosto
    P.circ(g, x, y, r, skin);
    if (cfg.jaw) P.rect(g, x - r * 0.2, y + r * 0.2, r * 1.2, r * 0.8, skin);
    // orelhas
    if (cfg.ears === 'goblin') {
      P.poly(g, [[x - r * 0.3, y - r * 0.1], [x - r * 1.9, y - r * 0.9], [x - r * 0.4, y + r * 0.45]], skin);
    }
    // olhos
    const ec = cfg.eyes || '#1a1020';
    if (cfg.oneEye) {
      P.circ(g, x + r * 0.45, y - r * 0.15, r * 0.42, '#ffffff');
      P.circ(g, x + r * 0.6, y - r * 0.15, r * 0.22, cfg.eyes || '#b31d1d');
    } else {
      P.rect(g, x + r * 0.45, y - r * 0.25, Math.max(1, s * 1.1), Math.max(1, s * 1.3), ec);
      if (cfg.eyes2) P.rect(g, x + r * 0.85, y - r * 0.25, Math.max(1, s), Math.max(1, s * 1.2), ec);
    }
    if (cfg.tusks) {
      P.line(g, x + r * 0.6, y + r * 0.6, x + r * 0.7, y + r * 0.15, '#f4ecd0', 1 * s);
    }
    if (cfg.beard) P.poly(g, [[x - r * 0.1, y + r * 0.2], [x + r * 1.05, y + r * 0.2], [x + r * 0.6, y + r * 1.9], [x + r * 0.05, y + r * 1.3]], cfg.beard);
    // cabelo
    if (hs === 'short' || hs === 'long' || hs === 'ponytail') P.ell(g, x - r * 0.15, y - r * 0.45, r * 1.02, r * 0.7, hair);
    if (hs === 'spiky') {
      P.ell(g, x - r * 0.2, y - r * 0.4, r, r * 0.65, hair);
      for (let k = 0; k < 4; k++) P.poly(g, [[x - r + k * r * 0.5, y - r * 0.6], [x - r * 1.2 + k * r * 0.45, y - r * 1.7], [x - r * 0.5 + k * r * 0.5, y - r * 0.7]], hair);
    }
    if (hs === 'mohawk') P.poly(g, [[x - r * 0.8, y - r * 0.6], [x - r * 0.1, y - r * 1.8], [x + r * 0.4, y - r * 0.7]], hair);
    // capacetes / chapéus
    const hc = cfg.helmCol || '#9aa7b8';
    switch (cfg.helm) {
      case 'knight':
        P.ell(g, x, y - r * 0.1, r * 1.08, r * 1.05, hc);
        P.rect(g, x + r * 0.15, y - r * 0.25, r * 0.95, s * 1.2, '#14101a');
        P.line(g, x - r * 0.1, y - r * 1.0, x - r * 0.1, y + r * 0.8, U.shade(hc, 0.35), 0.8 * s);
        if (cfg.plume) P.curve(g, [[x, y - r * 1.0], [x - r * 0.8, y - r * 1.8], [x - r * 2.1, y - r * 1.4], [x - r * 2.6, y - r * 0.4]], cfg.plume, 2.2 * s);
        break;
      case 'winged':
        P.ell(g, x, y - r * 0.35, r * 1.06, r * 0.85, hc);
        P.rect(g, x + r * 0.35, y - r * 0.2, r * 0.6, r * 1.0, skin);
        P.poly(g, [[x - r * 0.6, y - r * 0.6], [x - r * 2.0, y - r * 1.8], [x - r * 1.4, y - r * 0.6], [x - r * 1.9, y - r * 0.2]], '#f6f2e6');
        P.circ(g, x + r * 0.1, y - r * 0.95, s * 1.1, '#4aa3ff');
        break;
      case 'horned':
        P.ell(g, x, y - r * 0.4, r * 1.05, r * 0.8, hc);
        P.curve(g, [[x - r * 0.4, y - r * 0.9], [x - r * 1.1, y - r * 2.0], [x - r * 0.4, y - r * 2.6]], '#efe6cf', 2 * s);
        P.curve(g, [[x + r * 0.4, y - r * 0.9], [x + r * 1.2, y - r * 1.9], [x + r * 1.0, y - r * 2.6]], '#efe6cf', 2 * s);
        break;
      case 'hood':
        P.ell(g, x - r * 0.25, y - r * 0.15, r * 1.15, r * 1.12, hc);
        P.ell(g, x + r * 0.45, y + r * 0.15, r * 0.65, r * 0.75, skin);
        P.rect(g, x + r * 0.55, y - r * 0.05, Math.max(1, s * 1.1), Math.max(1, s * 1.2), ec);
        P.poly(g, [[x - r * 0.9, y + r * 0.2], [x - r * 2.0, y + r * 1.4], [x - r * 0.6, y + r * 1.0]], hc);
        break;
      case 'wizard':
        P.ell(g, x, y - r * 0.55, r * 1.7, r * 0.42, hc);
        P.poly(g, [[x - r * 0.95, y - r * 0.7], [x + r * 0.9, y - r * 0.7], [x - r * 1.6, y - r * 3.3]], hc);
        P.line(g, x - r * 0.9, y - r * 0.8, x + r * 0.85, y - r * 0.8, cfg.trim || '#e5b94a', 1.1 * s);
        P.circ(g, x - r * 1.6, y - r * 3.3, s * 1.1, cfg.trim || '#e5b94a');
        break;
      case 'crown':
        P.rect(g, x - r * 0.8, y - r * 1.25, r * 1.6, r * 0.55, '#f2c14e');
        for (let k = 0; k < 3; k++) P.poly(g, [[x - r * 0.8 + k * r * 0.55, y - r * 1.2], [x - r * 0.55 + k * r * 0.55, y - r * 1.9], [x - r * 0.3 + k * r * 0.55, y - r * 1.2]], '#f2c14e');
        P.px(g, x, y - r * 1.05, '#d9342b');
        break;
      case 'headband':
        P.line(g, x - r, y - r * 0.5, x + r * 0.95, y - r * 0.5, cfg.band || '#f0f0f0', 1.4 * s, 'butt');
        P.curve(g, [[x - r, y - r * 0.5], [x - r * 1.8, y - r * 0.1], [x - r * 2.4, y + r * 0.2]], cfg.band || '#f0f0f0', 1.1 * s);
        break;
      case 'horns':
        P.curve(g, [[x - r * 0.3, y - r * 0.8], [x - r * 0.9, y - r * 1.9], [x - r * 1.8, y - r * 2.3]], '#2a1e22', 1.8 * s);
        P.curve(g, [[x + r * 0.4, y - r * 0.8], [x + r * 0.9, y - r * 1.9], [x + r * 0.5, y - r * 2.6]], '#2a1e22', 1.8 * s);
        break;
    }
    if (cfg.glowEyes) {
      P.rect(g, x + r * 0.45, y - r * 0.25, Math.max(1, s * 1.2), Math.max(1, s * 1.2), cfg.glowEyes);
    }
  }

  /** Desenha um humanoide inteiro. cx = centro, fy = linha dos pés. */
  H.draw = function (g, cfg, p, s, cx, fy) {
    const bulk = cfg.bulk || 1;
    const L1 = (cfg.leg || 6) * s, L2 = (cfg.leg || 6) * s;
    const A1 = (cfg.arm || 5) * s * (cfg.armLen || 1), A2 = (cfg.arm || 5) * s * (cfg.armLen || 1);
    const TH = (cfg.torso || 10) * s;
    const TW = (cfg.torsoW || 7) * s * bulk;
    const limbW = (cfg.limbW || 2.8) * s * (cfg.bones ? 0.6 : 1) * Math.sqrt(bulk);
    const hx = cx + p.lean * 0.3 * s;
    const hy = fy - (L1 + L2) * 0.97 + p.by * s;
    const hunch = (cfg.hunch || 0) * s;
    const sx = hx + p.lean * s + hunch, sy = hy - TH + Math.abs(hunch) * 0.4;
    const headX = sx + (p.tilt || 0) * s + hunch * 0.6, headY = sy - (cfg.headR || 4.6) * s * 0.95 - s * (cfg.neck || 0.6);

    g.save();
    if (p.rot) {
      let pvx = cx, pvy = fy - 10 * s;
      if (p.pivot === 'hip') { pvx = hx; pvy = fy - 5 * s; }
      g.translate(pvx, pvy);
      g.rotate(p.rot);
      g.translate(-pvx, -pvy);
    }
    const legCol = cfg.legs || '#4a3a2a';
    const bootCol = cfg.boots || '#3a2618';
    const armCol = cfg.arms || cfg.body || '#777';
    const skin = cfg.skin || '#f0c8a0';
    const backShade = (c) => U.shade(c, -0.25);

    // capa (atrás de tudo)
    if (cfg.cape) {
      const fl = p.cp;
      P.poly(g, [
        [sx - 2.5 * s, sy + 0.5 * s], [sx + 1.5 * s, sy + 0.5 * s],
        [hx - 1 * s - fl * 3 * s, fy - (2 + fl * 4) * s],
        [hx - (5 + fl * 7) * s, fy - (3 + fl * 6) * s],
      ], cfg.cape);
    }
    if (cfg.scarf) P.curve(g, [[sx, sy + s], [sx - 4 * s, sy + (1 - p.cp * 2) * s], [sx - (6 + p.cp * 6) * s, sy + (3 - p.cp * 5) * s]], cfg.scarf, 2.2 * s);

    // perna de trás
    const lb = limb(g, hx - 1 * s, hy, p.ra.a, p.ra.a - p.ra.k, L1, L2, backShade(legCol), backShade(cfg.bones ? legCol : bootCol), limbW);
    if (!cfg.bones) P.line(g, lb.ex - 0.5 * s, lb.ey, lb.ex + 2.2 * s, lb.ey, backShade(bootCol), 2 * s);
    // braço de trás
    const sbx = sx - 1.2 * s, sby = sy + 1.5 * s;
    const ab = limb(g, sbx, sby, p.ab.s, p.ab.s + p.ab.e, A1, A2, backShade(armCol), backShade(cfg.gloves || skin), limbW * 0.9);
    // perna da frente
    const lf = limb(g, hx + 1 * s, hy, p.la.a, p.la.a - p.la.k, L1, L2, legCol, cfg.bones ? legCol : bootCol, limbW);
    if (!cfg.bones) P.line(g, lf.ex - 0.5 * s, lf.ey, lf.ex + 2.4 * s, lf.ey, bootCol, 2 * s);

    // túnica / manto longo
    if (cfg.robe) {
      const sw = (p.la.a - p.ra.a) * 2.2 * s;
      P.poly(g, [[hx - TW * 0.55, hy - 3 * s], [hx + TW * 0.55, hy - 3 * s], [hx + TW * 0.9 + sw * 0.5, fy - 2.5 * s], [hx - TW * 0.9 - sw * 0.2, fy - 2.5 * s]], cfg.robe);
      if (cfg.trim) P.line(g, hx - TW * 0.9, fy - 3 * s, hx + TW * 0.9 + sw * 0.5, fy - 3 * s, cfg.trim, 1.1 * s, 'butt');
    } else if (cfg.skirt) {
      P.poly(g, [[hx - TW * 0.55, hy - 2 * s], [hx + TW * 0.55, hy - 2 * s], [hx + TW * 0.7, hy + 4 * s], [hx - TW * 0.7, hy + 4 * s]], cfg.skirt);
    }

    // tronco
    const body = cfg.body || '#8a8a8a';
    if (cfg.bones) {
      P.line(g, hx, hy, sx, sy, '#e6e1cf', 1.6 * s);
      for (let k = 0; k < 3; k++) P.line(g, U.lerp(hx, sx, 0.35 + k * 0.2) - 2.5 * s, U.lerp(hy, sy, 0.35 + k * 0.2), U.lerp(hx, sx, 0.35 + k * 0.2) + 2.5 * s, U.lerp(hy, sy, 0.35 + k * 0.2), '#e6e1cf', 1.1 * s);
      P.ell(g, hx, hy, 3 * s, 1.6 * s, '#e6e1cf');
    } else {
      P.poly(g, [[hx - TW * 0.45, hy + s], [hx + TW * 0.45, hy + s], [sx + TW * 0.55, sy], [sx - TW * 0.55, sy]], body);
      if (cfg.belly) P.ell(g, hx + TW * 0.25, hy - TH * 0.35, TW * 0.4, TH * 0.35, cfg.belly);
      if (cfg.chest) P.poly(g, [[sx - TW * 0.2, sy + 1.5 * s], [sx + TW * 0.45, sy + 1.5 * s], [U.lerp(sx, hx, 0.6) + TW * 0.3, U.lerp(sy, hy, 0.6)]], cfg.chest);
      if (cfg.tabard) P.poly(g, [[hx - TW * 0.05, sy + 2 * s], [hx + TW * 0.4, sy + 2 * s], [hx + TW * 0.35, hy + 4 * s], [hx - TW * 0.05, hy + 4 * s]], cfg.tabard);
      if (cfg.belt) P.line(g, hx - TW * 0.48, hy, hx + TW * 0.48, hy, cfg.belt, 1.4 * s, 'butt');
      if (cfg.pauldron) P.ell(g, sx + 0.5 * s, sy + 1.2 * s, 3 * s * bulk, 2.2 * s, cfg.pauldron);
      if (cfg.collar) P.ell(g, sx, sy + 0.5 * s, TW * 0.6, 2 * s, cfg.collar);
    }

    // cabeça
    drawHead(g, cfg, headX, headY, s);

    // escudo (preso à mão de trás, desenhado na frente do corpo)
    if (cfg.shield) drawShield(g, cfg, ab.ex + 1 * s, ab.ey - 1 * s, s * (cfg.shieldScale || 1));

    // braço da frente + arma
    const sfx = sx + 1 * s, sfy = sy + 1.5 * s;
    const kx = sfx + sin(p.af.s) * A1, ky = sfy + cos(p.af.s) * A1;
    const ex = kx + sin(p.af.s + p.af.e) * A2, ey = ky + cos(p.af.s + p.af.e) * A2;
    const behindWeapon = cfg.weapon === 'bow';
    if (!behindWeapon) {
      P.line(g, sfx, sfy, kx, ky, armCol, limbW * 0.95);
      P.line(g, kx, ky, ex, ey, cfg.bones ? armCol : cfg.gloves || skin, limbW * 0.9);
      if (cfg.weapon && cfg.weapon !== 'none') drawWeapon(g, cfg, p, ex, ey, s, ab.ex, ab.ey);
    } else {
      drawWeapon(g, cfg, p, ex, ey, s, ab.ex, ab.ey);
      P.line(g, sfx, sfy, kx, ky, armCol, limbW * 0.95);
      P.line(g, kx, ky, ex, ey, cfg.gloves || skin, limbW * 0.9);
    }
    if (cfg.pauldron) P.ell(g, sfx, sfy - 0.3 * s, 2.6 * s * bulk, 2 * s, cfg.pauldron);
    g.restore();
  };

  /** Constrói todos os quadros de um humanoide. Retorna {poses:{nome:[canvas]}, ax, ay, w, h}. */
  H.build = function (cfg, scale = 1, poseSet = S.HERO_POSES) {
    const W = Math.ceil(64 * scale), Hh = Math.ceil(60 * scale);
    const cx = W / 2, fy = Hh - 3 * scale;
    const out = { poses: {}, ax: Math.round(cx), ay: Math.round(fy), w: W, h: Hh };
    for (const name in poseSet) {
      const n = poseSet[name];
      out.poses[name] = [];
      for (let i = 0; i < n; i++) {
        const { c, g } = P.canvas(W, Hh);
        const p = S.pose(name, i, n, cfg.weapon || 'none');
        if (cfg.poseMod) cfg.poseMod(p, name, i);
        H.draw(g, cfg, p, scale, cx, fy);
        P.finalize(c, { outline: cfg.outline || '#120b18' });
        out.poses[name].push(c);
      }
    }
    return out;
  };

  // ---- Visual dos heróis -------------------------------------------------------
  S.HERO_LOOKS = {
    cavaleiro: {
      skin: '#f0c8a0', helm: 'knight', helmCol: '#aeb9c8', plume: '#d23a2e', body: '#9aa7b8', chest: '#c6d0dc', tabard: '#2c4a9a',
      arms: '#8794a6', gloves: '#5b6577', legs: '#6b7688', boots: '#3e4656', belt: '#c9962e', cape: '#24408a', pauldron: '#b8c3d2',
      weapon: 'sword', wcol: '#e4ebf3', shield: '#2c4a9a', shield2: '#f2d27a', torsoW: 8,
    },
    arqueira: {
      skin: '#f3cba5', hair: '#c45a24', hairStyle: 'ponytail', helm: 'hood', helmCol: '#2f6b3a', body: '#3f8f4a', chest: '#6fbf6a', belt: '#7a4a2a',
      arms: '#3f8f4a', gloves: '#7a4a2a', legs: '#5a3d26', boots: '#4a2e1a', cape: '#2a5e33', weapon: 'bow', wcol: '#8a5a2b', torsoW: 6.4, skirt: '#2f6b3a',
    },
    mago: {
      skin: '#f0c8a0', beard: '#e8e8f0', hair: '#d8d8e4', hairStyle: 'short', helm: 'wizard', helmCol: '#4b2c8f', trim: '#e5b94a', body: '#4b2c8f', robe: '#3f2478',
      arms: '#4b2c8f', legs: '#2a1a40', boots: '#2a1a40', belt: '#e5b94a', weapon: 'staff', orb: '#7fd8ff', wcol2: '#6b4423', torsoW: 7.5, cape: '#2d1a55',
    },
    espadachim: {
      skin: '#eebf94', hair: '#16121c', hairStyle: 'spiky', helm: 'headband', band: '#f0f0f0', body: '#8e1e2a', chest: '#b83242', belt: '#16121c', arms: '#8e1e2a',
      gloves: '#2a2030', legs: '#2a2030', boots: '#16121c', scarf: '#d8323f', weapon: 'katana', wcol: '#eef3f8', wcol2: '#16121c', torsoW: 6.5,
    },
    domador: {
      skin: '#d9a47a', hair: '#5a2e14', hairStyle: 'long', beard: '#5a2e14', helm: 'horned', helmCol: '#a8743c', body: '#8a5a2a', chest: '#a8743c', collar: '#cfc2a8',
      belt: '#3a2618', arms: '#d9a47a', gloves: '#5a3a1e', legs: '#5a3d26', boots: '#3a2618', weapon: 'spear', wcol: '#d6dde8', torsoW: 8, bulk: 1.05,
    },
    paladino: {
      skin: '#f0c8a0', helm: 'winged', helmCol: '#e8d79a', body: '#e8e2d0', chest: '#fffaf0', tabard: '#3a6fd8', arms: '#d8d0b8', gloves: '#c9962e', legs: '#cfc7b0',
      boots: '#8a6a2a', belt: '#d9a53a', cape: '#f4f0e2', pauldron: '#f2d27a', weapon: 'hammer', wcol: '#e6e6ee', wcol2: '#d9a53a', shield: '#e8d79a', shield2: '#3a6fd8', torsoW: 8.2,
    },
  };

  S.heroes = {};
  S.buildHeroes = function () {
    for (const id in S.HERO_LOOKS) S.heroes[id] = H.build(S.HERO_LOOKS[id], 1, S.HERO_POSES);
  };
  /** Retorna o canvas do quadro do herói para pose e tempo (t em segundos). */
  S.heroFrame = function (id, pose, t, fps = 10, loop = true) {
    const set = S.heroes[id];
    const fr = (set && set.poses[pose]) || set.poses.idle;
    let i = Math.floor(t * fps);
    i = loop ? i % fr.length : Math.min(i, fr.length - 1);
    return fr[i];
  };
  /** Retrato (cabeça e tronco ampliados) para menus. */
  const portraits = {};
  S.portrait = function (id) {
    if (portraits[id]) return portraits[id];
    const set = S.heroes[id];
    const fr = set.poses.idle[0];
    const { c, g } = P.canvas(30, 30);
    g.drawImage(fr, -(set.ax - 15), -(set.ay - 38));
    return (portraits[id] = c);
  };
})();
