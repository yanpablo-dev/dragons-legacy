/* =========================================================================
 * Jogo: corpo físico base (gravidade, colisão com tiles, plataformas de
 * uma via, gelo escorregadio). x,y = canto superior esquerdo da hitbox.
 * ========================================================================= */
(function () {
  const T = DL.TILE;
  class Body {
    constructor(x, y, w, h) {
      this.x = x; this.y = y; this.w = w; this.h = h;
      this.vx = 0; this.vy = 0; this.face = 1;
      this.onGround = false; this.wasGround = false; this.landed = false;
      this.hitWall = 0; this.onIce = false; this.drop = 0; this.grav = 1;
      this.status = {};
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    get feet() { return this.y + this.h; }
    rect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }

    /** Integra movimento com colisão (em subpassos para não atravessar tiles). */
    physics(L, dt, maxFall = 520) {
      this.wasGround = this.onGround;
      if (this.grav) this.vy = Math.min(maxFall, this.vy + 900 * this.grav * dt);
      const dx = this.vx * dt, dy = this.vy * dt;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 5));
      this.hitWall = 0;
      this.onGround = false;
      for (let s = 0; s < steps; s++) {
        this.moveX(L, dx / steps);
        this.moveY(L, dy / steps);
      }
      if (this.drop > 0) this.drop -= dt;
      this.landed = this.onGround && !this.wasGround;
      if (this.onGround) {
        const tx = Math.floor(this.cx / T), ty = Math.floor((this.y + this.h + 1) / T);
        this.onIce = L.ice && L.solid(tx, ty);
      }
    }
    moveX(L, d) {
      if (!d) return;
      this.x += d;
      const top = Math.floor(this.y / T), bot = Math.floor((this.y + this.h - 0.5) / T);
      if (d > 0) {
        const tx = Math.floor((this.x + this.w) / T);
        for (let ty = top; ty <= bot; ty++) if (L.solid(tx, ty)) { this.x = tx * T - this.w - 0.01; this.vx = 0; this.hitWall = 1; return; }
      } else {
        const tx = Math.floor(this.x / T);
        for (let ty = top; ty <= bot; ty++) if (L.solid(tx, ty)) { this.x = (tx + 1) * T + 0.01; this.vx = 0; this.hitWall = -1; return; }
      }
    }
    moveY(L, d) {
      if (!d) return;
      const prevBottom = this.y + this.h;
      this.y += d;
      const l = Math.floor((this.x + 0.5) / T), r = Math.floor((this.x + this.w - 0.5) / T);
      if (d > 0) {
        const ty = Math.floor((this.y + this.h) / T);
        for (let tx = l; tx <= r; tx++) {
          const top = ty * T;
          if (L.solid(tx, ty) || (L.plat(tx, ty) && this.drop <= 0 && prevBottom <= top + 0.5)) {
            this.y = top - this.h;
            this.vy = 0;
            this.onGround = true;
            return;
          }
        }
      } else {
        const ty = Math.floor(this.y / T);
        for (let tx = l; tx <= r; tx++) if (L.solid(tx, ty)) { this.y = (ty + 1) * T + 0.01; this.vy = 0; return; }
      }
    }
    /** Existe chão logo à frente? (IA evita cair de beiradas) */
    groundAhead(L, dir, dist = 4) {
      const fx = dir > 0 ? this.x + this.w + dist : this.x - dist;
      const tx = Math.floor(fx / T), ty = Math.floor((this.y + this.h + 2) / T);
      return L.solid(tx, ty) || L.plat(tx, ty);
    }
    wallAhead(L, dir) {
      const fx = dir > 0 ? this.x + this.w + 2 : this.x - 2;
      const tx = Math.floor(fx / T), ty = Math.floor((this.y + this.h - 4) / T);
      return L.solid(tx, ty);
    }
  }
  DL.Body = Body;
})();
