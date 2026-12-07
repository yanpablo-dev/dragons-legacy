/* =========================================================================
 * Gráficos: gerador de dragões (dragões menores, Dragão de Fogo, Dragão de
 * Gelo, companheiro do Domador e MALDRAK, o Devorador de Mundos).
 * Poses: idle, fly, breath, claw, roar, hurt, dead (+ run/atk1 para mobs).
 * ========================================================================= */
(function () {
  const P = DL.Paint, U = DL.U;
  const S = DL.Sprites;

  S.DRAGON_LOOKS = {
    dragao_menor: { k: 0.42, body: '#b8452a', belly: '#e8b060', wing: '#7a2a1a', horn: '#e8dcc0', eye: '#ffe14a' },
    dragao_menor_gelo: { k: 0.42, body: '#5a9ac8', belly: '#d8f0ff', wing: '#2a5a8a', horn: '#ffffff', eye: '#bff4ff' },
    dragao_menor_trevas: { k: 0.46, body: '#3a2448', belly: '#7a4a8a', wing: '#24102e', horn: '#d8cbb0', eye: '#ff3b3b' },
    pet: { k: 0.3, body: '#e0662a', belly: '#ffd27a', wing: '#b8452a', horn: '#fff4d8', eye: '#3aa0ff', cute: true },
    dragao_fogo: { k: 1.25, body: '#a8301e', belly: '#f0a040', wing: '#6a1a12', wing2: '#c04a1a', horn: '#2a1a14', eye: '#ffe14a', spikes: '#ffcf4a' },
    dragao_gelo: { k: 1.25, body: '#5a8ec0', belly: '#e0f4ff', wing: '#2a5a8a', wing2: '#8ad0ff', horn: '#f4fbff', eye: '#e8ffff', spikes: '#bff4ff' },
    maldrak: { k: 2.35, body: '#1c1622', belly: '#3a2a3e', wing: '#2a0a14', wing2: '#4a0f1a', horn: '#d8cbb0', eye: '#ff2020', spikes: '#3a2448', maldrak: true, cracks: '#8a1a3a' },
    maldrak3: { k: 2.35, body: '#24121a', belly: '#4a1a26', wing: '#3a0a10', wing2: '#6a0f1a', horn: '#e8d8b0', eye: '#ff1010', spikes: '#5a1a2a', maldrak: true, cracks: '#ff2a1a', redEyes: true },
  };

  const DPOSES = { idle: 4, fly: 4, breath: 2, claw: 3, roar: 2, hurt: 1, dead: 3 };

  function drawDragon(g, L, pose, i, W, Hh) {
    const k = L.k;
    const fy = Hh - 2;
    let flap = [-0.15, 0.05, 0.25, 0.05][i % 4];
    let headX = 38, headY = -28, jaw = 0, legUp = 0, claw = 0, lift = 0;
    let breathe = [0, 0.5, 1, 0.5][i % 4];
    if (pose === 'fly') { flap = [1, 0.35, -0.9, 0.2][i]; legUp = 1; lift = 6; }
    if (pose === 'breath') { headX = 46; headY = -18; jaw = [0.5, 0.75][i]; flap = 0.2; }
    if (pose === 'claw') { claw = [0.3, 1, 0.6][i]; headX = 40; headY = -24 + i * 2; flap = 0.5 - i * 0.3; }
    if (pose === 'roar') { headX = 34; headY = -38; jaw = [0.7, 0.9][i]; flap = [0.9, 1][i]; }
    if (pose === 'hurt') { headX = 30; headY = -22; jaw = 0.3; flap = -0.3; }
    const cx = W * 0.46, cy = fy - 34 * k - lift * k + breathe * 0.5 * k;
    const X = (v) => cx + v * k, Y = (v) => cy + v * k;
    const body = L.body, belly = L.belly, dark = U.shade(body, -0.35), wing = L.wing, wing2 = L.wing2 || U.shade(wing, 0.2);

    // asa distante
    const wingPts = (ox, oy, f, far) => {
      const sh = [X(4 + ox), Y(-10 + oy)];
      const el = [X(-8 + ox), Y(-32 - 14 * f + oy)];
      const tip = [X(-44 + ox), Y(-14 - 42 * f + oy)];
      const f1 = [X(-38 + ox), Y(-2 - 10 * f + oy)];
      const f2 = [X(-26 + ox), Y(2 - 4 * f + oy)];
      const f3 = [X(-12 + ox), Y(-2 + oy)];
      const memb = far ? U.shade(wing2, -0.35) : wing2;
      if (L.maldrak) {
        P.poly(g, [sh, el, tip, [X(-40 + ox), Y(-8 - 30 * f + oy)], f1, [X(-33 + ox), Y(-6 - 8 * f + oy)], f2, [X(-20 + ox), Y(-3 + oy)], f3], memb);
      } else P.poly(g, [sh, el, tip, f1, f2, f3], memb);
      const bone = far ? U.shade(wing, -0.3) : wing;
      P.line(g, sh[0], sh[1], el[0], el[1], bone, 3.2 * k);
      P.line(g, el[0], el[1], tip[0], tip[1], bone, 2.2 * k);
      P.line(g, el[0], el[1], f1[0], f1[1], bone, 1.4 * k);
      P.line(g, el[0], el[1], f2[0], f2[1], bone, 1.4 * k);
      P.line(g, el[0], el[1], f3[0], f3[1], bone, 1.4 * k);
    };
    wingPts(8, -4, flap * 0.9 + 0.1, true);

    // perna de trás
    if (legUp) {
      P.line(g, X(-14), Y(8), X(-24), Y(18), dark, 6 * k);
    } else {
      P.line(g, X(-14), Y(6), X(-20), Y(20), dark, 7 * k);
      P.line(g, X(-20), Y(20), X(-14), fy - 2 * k, dark, 5 * k);
      P.line(g, X(-14), fy - 1.5 * k, X(-8), fy - 1.5 * k, dark, 3 * k);
    }
    // cauda
    const tail = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      tail.push([X(-20 - t * 44), Y(2 + Math.sin(t * 3 + i * 0.6) * 6 * t + t * 14 - (legUp ? t * 8 : 0))]);
    }
    for (let s = 1; s < tail.length; s++) P.line(g, tail[s - 1][0], tail[s - 1][1], tail[s][0], tail[s][1], s % 2 ? body : dark, (10 - s) * k);
    const tt = tail[tail.length - 1];
    P.poly(g, [[tt[0] + 2 * k, tt[1] - 3 * k], [tt[0] - 8 * k, tt[1] + 1 * k], [tt[0] + 2 * k, tt[1] + 4 * k]], L.spikes || L.horn);

    // corpo
    P.ell(g, cx, cy, 25 * k, 14.5 * k, body, -0.08);
    P.ell(g, X(5), Y(6), 18 * k, 7.5 * k, belly, -0.05);
    for (let s = 0; s < 5; s++) P.line(g, X(-6 + s * 6), Y(2), X(-7 + s * 6), Y(12), U.shade(belly, -0.2), 0.8 * k);
    if (L.cracks) {
      P.curve(g, [[X(-14), Y(-6)], [X(-6), Y(-2)], [X(2), Y(-8)], [X(12), Y(-4)]], L.cracks, 1.2 * k);
      P.circ(g, X(10), Y(2), 3.2 * k, L.cracks);
    }
    // espinhos do dorso
    for (let s = 0; s < 6; s++) {
      const sx = X(-18 + s * 7), sy = Y(-12 - Math.sin((s / 5) * Math.PI) * 3);
      P.poly(g, [[sx - 2.5 * k, sy + 2 * k], [sx - 1 * k, sy - 6 * k * (L.maldrak ? 1.4 : 1)], [sx + 2.5 * k, sy + 2 * k]], L.spikes || dark);
    }

    // pescoço
    const hx = X(headX), hy = Y(headY);
    const nb = [X(16), Y(-6)];
    const nm = [U.lerp(nb[0], hx, 0.5) + 2 * k, U.lerp(nb[1], hy, 0.5) - 4 * k];
    P.curve(g, [nb, nm, [hx - 4 * k, hy + 2 * k]], body, 11 * k);
    P.curve(g, [[nb[0] + 3 * k, nb[1] + 4 * k], [nm[0] + 3 * k, nm[1] + 4 * k], [hx - 2 * k, hy + 5 * k]], belly, 4 * k);
    for (let s = 0; s < 3; s++) {
      const t = (s + 1) / 4;
      const px = U.lerp(nb[0], hx, t), py = U.lerp(nb[1], hy, t) - 5 * k;
      P.poly(g, [[px - 2 * k, py + 2 * k], [px - 2 * k, py - 4 * k], [px + 2 * k, py + 1 * k]], L.spikes || dark);
    }

    // perna da frente (com garras)
    if (legUp) {
      P.line(g, X(12), Y(8), X(18), Y(18), body, 6 * k);
    } else {
      const fx = X(16 + claw * 16), fyy = claw ? Y(16 - claw * 18) : fy - 1.5 * k;
      P.line(g, X(12), Y(6), X(18 + claw * 8), Y(18 - claw * 12), body, 7 * k);
      P.line(g, X(18 + claw * 8), Y(18 - claw * 12), fx, fyy, body, 5 * k);
      for (let c2 = -1; c2 <= 1; c2++) P.line(g, fx, fyy, fx + 5 * k, fyy + c2 * 2.2 * k + (claw ? 0 : 1 * k), L.horn, 1.4 * k);
    }

    // cabeça
    P.ell(g, hx, hy, 9.5 * k, 6.5 * k, body);
    P.poly(g, [[hx + 2 * k, hy - 5 * k], [hx + 17 * k, hy - 1 * k + jaw * 2 * k], [hx + 17 * k, hy + 2.5 * k], [hx + 2 * k, hy + 3 * k]], body);
    // mandíbula
    const ja = jaw * 0.55;
    const jx = hx + 15 * k * Math.cos(ja), jy = hy + 3 * k + 15 * k * Math.sin(ja);
    P.poly(g, [[hx - 3 * k, hy + 2 * k], [jx, jy], [jx - 1 * k, jy + 3 * k], [hx - 2 * k, hy + 6 * k]], dark);
    if (jaw > 0.1) {
      P.poly(g, [[hx + 2 * k, hy + 3 * k], [hx + 16 * k, hy + 2.5 * k], [jx - 1 * k, jy]], L.maldrak ? '#ff3a1a' : '#5a0a10');
      for (let s = 0; s < 4; s++) P.line(g, hx + (5 + s * 3) * k, hy + 2.6 * k, hx + (5.6 + s * 3) * k, hy + 4.6 * k, '#f4ecd8', 1 * k);
    }
    if (L.cute) P.circ(g, hx + 1 * k, hy - 1.5 * k, 3 * k, '#ffffff');
    // olho
    const ex = hx + 3 * k, ey = hy - 2.2 * k;
    if (L.redEyes) {
      P.ell(g, ex, ey, 3.4 * k, 1.9 * k, L.eye);
      P.ell(g, ex + 0.5 * k, ey, 1.6 * k, 1 * k, '#ffd0a0');
    } else {
      P.ell(g, ex, ey, 2.2 * k, 1.4 * k, L.eye);
      P.rect(g, ex + 0.5 * k, ey - 0.8 * k, Math.max(1, 0.8 * k), 1.6 * k, '#160808');
    }
    P.line(g, ex - 3 * k, ey - 2.2 * k, ex + 4 * k, ey - 1 * k, dark, 1.4 * k);
    // chifres
    const hornW = L.maldrak ? 3.6 : 2.4;
    P.curve(g, [[hx - 4 * k, hy - 4 * k], [hx - 12 * k, hy - 10 * k], [hx - 20 * k, hy - 11 * k], [hx - 26 * k, hy - 8 * k]], L.horn, hornW * k);
    P.curve(g, [[hx - 1 * k, hy - 5 * k], [hx - 6 * k, hy - 14 * k], [hx - 12 * k, hy - 18 * k], [hx - 18 * k, hy - 18 * k]], U.shade(L.horn, -0.15), hornW * 0.9 * k);
    if (L.maldrak) {
      P.curve(g, [[hx + 2 * k, hy - 5 * k], [hx + 2 * k, hy - 14 * k], [hx - 2 * k, hy - 22 * k], [hx - 8 * k, hy - 26 * k]], L.horn, 3 * k);
      for (let s = 0; s < 3; s++) P.line(g, hx + (6 + s * 4) * k, hy - 4.5 * k, hx + (7 + s * 4) * k, hy - 7.5 * k, L.horn, 1.2 * k);
    }

    // asa próxima
    wingPts(0, 0, flap, false);
  }

  /** Constrói o conjunto de quadros de um dragão. */
  S.dragon = function (L) {
    const W = Math.ceil(140 * L.k), Hh = Math.ceil(104 * L.k);
    const out = { poses: {}, ax: Math.round(W * 0.46), ay: Hh - 2, w: W, h: Hh, dragon: true };
    for (const name in DPOSES) {
      out.poses[name] = [];
      for (let i = 0; i < DPOSES[name]; i++) {
        const { c, g } = P.canvas(W, Hh);
        if (name === 'dead') {
          g.save();
          g.translate(W / 2, Hh - 2);
          g.rotate(0.15 * (i + 1));
          g.scale(1, 1 - 0.18 * (i + 1));
          g.translate(-W / 2, -(Hh - 2));
          drawDragon(g, L, 'hurt', 0, W, Hh);
          g.restore();
        } else drawDragon(g, L, name, i, W, Hh);
        P.finalize(c, { outline: '#0a0608', thr: 90 });
        out.poses[name].push(c);
      }
    }
    out.poses.run = out.poses.fly;
    out.poses.atk1 = out.poses.breath;
    return out;
  };
})();
