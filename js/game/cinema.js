/* =========================================================================
 * Jogo: câmera cinematográfica — zoom suave em momentos-chave (execuções,
 * Ascensão, apresentação de chefes, golpes finais). O zoom recorta o
 * quadro de baixa resolução antes de ampliá-lo, sem custo extra de
 * desenho. Respeita a opção "Efeitos cinematográficos".
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX;
  const Cn = (DL.Cinema = { z: 1, target: 1, wx: 0, wy: 0, t: 0, force: false });

  /** Aproxima a câmera de (wx, wy) com zoom z por dur segundos. force: ignora a opção (apresentação de chefes). */
  Cn.focus = function (W, wx, wy, z, dur, force) {
    if (!FX.cinematic && !force) return;
    Cn.wx = wx; Cn.wy = wy; Cn.target = Math.max(1, Math.min(1.8, z)); Cn.t = dur; Cn.force = !!force;
  };
  Cn.reset = function () { Cn.z = 1; Cn.target = 1; Cn.t = 0; };
  Cn.update = function (dt) {
    if (Cn.t > 0) { Cn.t -= dt; if (Cn.t <= 0) Cn.target = 1; }
    if (!FX.cinematic && !Cn.force) Cn.target = 1;
    Cn.z += (Cn.target - Cn.z) * Math.min(1, dt * (Cn.target > Cn.z ? 9 : 4));
    if (Math.abs(Cn.z - 1) < 0.002 && Cn.target === 1) Cn.z = 1;
  };
  /** Retângulo de origem no quadro baixo (em pixels do quadro). */
  Cn.src = function (cam) {
    const z = Cn.z;
    if (z <= 1.001 || !cam) return { x: 0, y: 0, w: DL.VW, h: DL.VH, z: 1 };
    const w = DL.VW / z, h = DL.VH / z;
    const x = U.clamp(Cn.wx - cam.x - w / 2, 0, DL.VW - w);
    const y = U.clamp(Cn.wy - cam.y - h / 2, 0, DL.VH - h);
    return { x, y, w, h, z };
  };
})();
