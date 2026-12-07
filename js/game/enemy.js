/* =========================================================================
 * Jogo: inimigos comuns com inteligência artificial.
 * Comportamentos: patrulha → percepção → perseguição → preparação
 * (telegrafada) → ataque → recuperação. Tipos: crawler, melee, brute,
 * flyer, caster, ranged. Elites ("Campeões") têm mais vida e saque.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, S = DL.Sprites, C = DL.Combat, Sp = DL.Spells;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const BLOOD = { aranha: '#7ad04a', aranha_gigante: '#7ad04a', cobra: '#a01828', serpente: '#a01828', esqueleto: null, golem: null, golem_lava: null, golem_gelo: null, golem_ancestral: null, mago_mal: '#6a2a9a' };

  class Enemy extends DL.Body {
    constructor(W, type, x, y, lvl, elite) {
      const D = DL.ENEMIES[type];
      super(x - D.w / 2, y - D.h, D.w, D.h);
      this.type = type; this.D = D; this.lvl = lvl; this.elite = !!elite;
      const lm = 1 + 0.24 * (lvl - 1);
      this.maxHp = this.hp = Math.round(D.hp * lm * (elite ? 2.3 : 1));
      this.dmg = D.dmg * (1 + 0.15 * (lvl - 1)) * (elite ? 1.35 : 1);
      this.def = D.tier * 2 + lvl * 0.9;
      this.xp = Math.round(D.xp * (1 + 0.3 * (lvl - 1)) * (elite ? 2.5 : 1));
      this.weak = D.weak; this.resist = D.resist;
      this.poise = D.poise + (elite ? 2 : 0);
      this.spd = D.spd * (elite ? 1.1 : 1);
      this.flying = !!D.flying;
      this.grav = this.flying ? 0 : 1;
      this.state = 'patrol'; this.t = 0; this.aggro = false;
      this.home = { x, y: this.y };
      this.face = Math.random() < 0.5 ? -1 : 1;
      this.atkCd = U.rand(0.5, 1.5); this.projCd = U.rand(1, 3); this.summonCd = 6; this.patrolT = U.rand(1, 3);
      this.animT = Math.random() * 5; this.flashT = 0; this.stunT = 0; this.hurtT = 0;
      this.dead = false; this.deathT = 0; this.hits = new Set(); this.comboN = 0;
      this.blood = BLOOD[type] !== undefined ? BLOOD[type] : '#a01828';
      this.name = (elite ? 'Campeão ' : '') + D.name;
      this.dmgTakenMult = 1;
    }
    hurtbox() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    stun(t) { this.stunT = Math.max(this.stunT, t); this.state = 'recover'; this.t = 0; FX.text(this.cx, this.y - 10, 'ATORDOADO', '#9ff3ff'); }

    onHit(info, W, dmg) {
      this.aggro = true;
      if (this.dmgTakenMult < 1 && info.src === 'melee') { A('block', 0.5); FX.spark(this.cx - this.face * 4, this.cy, '#ffffff', 5); }
      const power = info.heavy ? 3 : info.src === 'melee' ? 1 : 0.6;
      const kb = info.knock || 100;
      if (power > this.poise && this.hp > 0) {
        const dir = info.dir || U.sign(this.cx - W.player.cx);
        this.vx = dir * kb / (1 + this.poise * 0.5);
        if (!this.flying) this.vy = -Math.min(160, kb * 0.4);
        if (this.state === 'windup' || this.state === 'patrol' || this.state === 'chase') { this.state = 'hurt'; this.hurtT = 0.22; }
      }
      A('enemyHurt', 0.5);
      void dmg;
    }

    die(W) {
      if (this.dead) return;
      this.dead = true;
      this.deathT = 0;
      this.hp = 0;
      A('enemyDie', 0.8);
      FX.burst(this.cx, this.cy, { n: 18, colors: this.blood ? [this.blood, '#ffffff'] : ['#e6e1cf', '#8a8a94'], spd: 120, life: 0.6, size: 2, grav: 260 });
      FX.burst(this.cx, this.cy, { n: 10, colors: ['#3a2a4a', '#6a5a7a'], spd: 30, life: 0.9, size: 3, grav: -30 });
      W.onEnemyKilled(this);
    }

    update(dt, W) {
      this.animT += dt;
      if (this.flashT > 0) this.flashT -= dt;
      if (this.dead) {
        this.deathT += dt;
        if (!this.flying) { this.vx = U.approach(this.vx, 0, 300 * dt); this.physics(W.level, dt); }
        else this.y += 60 * dt;
        return this.deathT < 0.9;
      }
      const st = C.tickStatus(W, this, dt, false);
      if (this.dead) return true;
      const p = W.player;
      // escudo frontal (cavaleiros das trevas)
      this.dmgTakenMult = this.D.shield && (this.state === 'chase' || this.state === 'patrol' || this.state === 'recover') && U.sign(p.cx - this.cx) === this.face ? 0.35 : 1;
      if (this.stunT > 0 || st.stun) {
        this.stunT -= dt;
        this.vx = U.approach(this.vx, 0, 400 * dt);
        if (this.flying) this.vy = U.approach(this.vy, 30, 200 * dt);
        this.physics(W.level, dt);
        return true;
      }
      const dx = p.cx - this.cx, adx = Math.abs(dx), ady = Math.abs(p.cy - this.cy);
      if (!this.aggro && !p.dead && adx < 150 && ady < 80) { this.aggro = true; if (Math.random() < 0.5) A(this.D.sfx || 'growl', 0.4); FX.text(this.cx, this.y - 8, '!', '#ff4a4a', true, 0.5); }
      if (p.dead) this.aggro = false;
      if (this.aggro && adx > 360) this.aggro = false;
      this.atkCd -= dt; this.projCd -= dt; this.summonCd -= dt;
      const slow = st.slow, rooted = st.root;
      switch (this.D.ai) {
        case 'flyer': this.aiFlyer(dt, W, p, dx, adx, slow); break;
        case 'caster': this.aiCaster(dt, W, p, dx, adx, ady, slow, rooted); break;
        default: this.aiGround(dt, W, p, dx, adx, ady, slow, rooted);
      }
      if (rooted) { this.vx = 0; if (this.flying) this.vy = 0; }
      this.physics(W.level, dt);
      if (this.y > W.level.pxH + 30) { this.dead = true; this.deathT = 1; return false; }
      return true;
    }

    // ---- IA terrestre (crawler, melee, brute, ranged) ----------------------------------
    aiGround(dt, W, p, dx, adx, ady, slow, rooted) {
      const D = this.D, at = D.atk, L = W.level;
      this.t += dt;
      switch (this.state) {
        case 'patrol': {
          this.patrolT -= dt;
          if (this.patrolT <= 0 || this.wallAhead(L, this.face) || !this.groundAhead(L, this.face)) { this.face *= -1; this.patrolT = U.rand(1.5, 3.5); }
          this.vx = this.face * this.spd * 0.4 * slow;
          if (this.aggro) this.state = 'chase';
          break;
        }
        case 'chase': {
          if (!this.aggro) { this.state = 'patrol'; break; }
          this.face = U.sign(dx);
          const range = at.range;
          const isRanged = D.ai === 'ranged';
          // projétil ocasional
          if (at.proj && (isRanged || (at.proj.every && this.projCd <= 0)) && adx < 200 && adx > 40 && this.atkCd <= 0 && (isRanged || this.projCd <= 0)) {
            this.state = 'windup'; this.t = 0; this.shooting = true; this.projCd = at.proj.every || 0; break;
          }
          if (adx > range * 0.8 && !isRanged) {
            const can = this.groundAhead(L, this.face);
            this.vx = can ? this.face * this.spd * slow : 0;
            if (this.onGround && this.wallAhead(L, this.face) && this.D.tier < 3) this.vy = -260;
          } else if (isRanged && adx < 60) {
            this.vx = this.groundAhead(L, -this.face) ? -this.face * this.spd * slow : 0;
          } else this.vx = U.approach(this.vx, 0, 600 * dt);
          if (adx <= range && ady < 34 + this.h * 0.4 && this.atkCd <= 0 && !isRanged) { this.state = 'windup'; this.t = 0; this.shooting = false; }
          break;
        }
        case 'windup': {
          this.vx = U.approach(this.vx, 0, 900 * dt);
          this.face = U.sign(dx) || this.face;
          const wu = this.comboN > 0 ? at.windup * 0.5 : at.windup;
          if (this.t >= wu) {
            this.state = 'attack'; this.t = 0; this.hits.clear();
            if (this.shooting) this.shoot(W, p);
            else if (at.lungeX) { this.vx = this.face * at.lungeX; this.vy = at.lungeY || 0; A(this.D.sfx || 'growl', 0.4); }
            else A('swing', 0.6);
            if (at.quake && !this.shooting) this.quaked = false;
          }
          break;
        }
        case 'attack': {
          if (!this.shooting) {
            let R;
            if (at.box) {
              const [bx, by, bw, bh] = at.box;
              R = { x: this.face > 0 ? this.cx + bx : this.cx - bx - bw, y: this.feet + by, w: bw, h: bh };
            } else R = { x: this.x - 3, y: this.y - 3, w: this.w + 6, h: this.h + 6 };
            Sp.hitRect(W, R, { dmg: this.dmg, knock: at.knock || 160, status: at.status, src: this }, 'e', this.hits);
            if (at.quake && !this.quaked) {
              this.quaked = true;
              FX.shake(4, 0.25); FX.dust(this.cx + this.face * 18, this.feet, 12); A('earth', 0.7);
              Sp.wave(W, { x: this.cx + this.face * 20, y: this.feet, dir: this.face, spd: 200, dmg: this.dmg * 0.6, owner: 'e', w: 14, h: 12, life: 0.8, color: '#a89070' });
            }
            if (!at.lungeX) this.vx = U.approach(this.vx, 0, 900 * dt);
          }
          if (this.t >= at.dur) {
            this.comboN++;
            if (at.combo && this.comboN < at.combo && Math.abs(p.cx - this.cx) < at.range + 20 && !this.shooting) { this.state = 'windup'; this.t = 0; }
            else { this.state = 'recover'; this.t = 0; this.comboN = 0; }
          }
          break;
        }
        case 'recover':
          this.vx = U.approach(this.vx, 0, 500 * dt);
          if (this.t >= at.recover) { this.state = 'chase'; this.t = 0; this.atkCd = U.rand(0.2, 0.7); }
          break;
        case 'hurt':
          this.hurtT -= dt;
          if (this.onGround) this.vx = U.approach(this.vx, 0, 500 * dt);
          if (this.hurtT <= 0) { this.state = 'chase'; this.t = 0; this.atkCd = Math.max(this.atkCd, 0.35); }
          break;
      }
      void rooted;
    }

    shoot(W, p) {
      const pr = this.D.atk.proj;
      const ox = this.cx + this.face * this.w * 0.4, oy = this.y + this.h * 0.35;
      const kind = pr.kind;
      if (kind === 'boulder') {
        const tt = 0.9, vx = (p.cx - ox) / tt, vy = (p.cy - oy - 0.5 * 600 * tt * tt) / tt;
        Sp.proj(W, { owner: 'e', x: ox, y: oy - 10, vx, vy, grav: 600, r: 6, kind: 'boulder', dmg: this.dmg * 0.9, life: 3, knock: 220, src: this });
        A('swingHeavy', 0.6);
      } else {
        const a = Math.atan2(p.cy - oy, p.cx - ox);
        Sp.proj(W, {
          owner: 'e', x: ox, y: oy, vx: Math.cos(a) * pr.spd, vy: Math.sin(a) * pr.spd, r: kind === 'web' ? 5 : 4, kind, el: pr.el, dmg: this.dmg * 0.85, life: 2.4,
          status: pr.status || (kind === 'web' ? { type: 'slow', dur: 2.5, chance: 1, pow: 0.45 } : null), homing: kind === 'darkbolt' ? 1.2 : 0, src: this,
        });
        A(kind === 'fireball' ? 'fire' : kind === 'darkbolt' ? 'dark' : 'magic', 0.5);
      }
    }

    // ---- IA voadora -----------------------------------------------------------------------
    aiFlyer(dt, W, p, dx, adx, slow) {
      const at = this.D.atk;
      this.t += dt;
      const bob = Math.sin(this.animT * 4) * 12;
      if (this.state === 'hurt') { this.hurtT -= dt; this.vx *= 0.92; this.vy *= 0.92; if (this.hurtT <= 0) this.state = 'chase'; return; }
      if (!this.aggro || this.state === 'patrol') {
        const tx = this.home.x + Math.sin(this.animT * 0.6) * 50, ty = this.home.y + bob;
        this.vx = (tx - this.cx) * 1.5; this.vy = (ty - this.cy) * 1.5;
        this.face = U.sign(this.vx);
        if (this.aggro) this.state = 'chase';
        return;
      }
      if (this.state === 'chase') {
        const side = U.sign(this.cx - p.cx) || 1;
        const tx = p.cx + side * (at.proj ? 100 : 60), ty = p.y - (at.proj ? 70 : 50) + bob;
        const sp = this.spd * slow;
        this.vx = U.clamp((tx - this.cx) * 2, -sp, sp);
        this.vy = U.clamp((ty - this.cy) * 2, -sp, sp);
        this.face = U.sign(dx);
        if (this.atkCd <= 0 && adx < 220) {
          this.state = 'windup'; this.t = 0;
          this.shooting = !!at.proj && (!at.dive || Math.random() < 0.6);
        }
      } else if (this.state === 'windup') {
        this.vx *= 0.9; this.vy *= 0.9;
        this.face = U.sign(dx);
        if (this.t >= at.windup) {
          this.state = 'attack'; this.t = 0; this.hits.clear();
          if (this.shooting) { this.shoot(W, p); }
          else {
            const a = Math.atan2(p.cy - this.cy, p.cx - this.cx);
            this.vx = Math.cos(a) * at.dive; this.vy = Math.sin(a) * at.dive;
            A(this.D.sfx, 0.5);
          }
        }
      } else if (this.state === 'attack') {
        if (!this.shooting) Sp.hitRect(W, this.hurtbox(), { dmg: this.dmg, knock: 140, status: at.status, src: this }, 'e', this.hits);
        else { this.vx *= 0.9; this.vy *= 0.9; }
        if (this.t >= at.dur || (!this.shooting && this.hits.size)) { this.state = 'recover'; this.t = 0; }
      } else if (this.state === 'recover') {
        this.vy = U.approach(this.vy, -60, 400 * dt);
        this.vx *= 0.95;
        if (this.t >= at.recover) { this.state = 'chase'; this.atkCd = U.rand(0.8, 1.8); }
      }
    }

    // ---- IA conjuradora ---------------------------------------------------------------------
    aiCaster(dt, W, p, dx, adx, ady, slow) {
      const at = this.D.atk, L = W.level;
      this.t += dt;
      if (this.state === 'hurt') { this.hurtT -= dt; this.vx = U.approach(this.vx, 0, 500 * dt); if (this.hurtT <= 0) this.state = 'chase'; return; }
      if (!this.aggro) { this.aiGround(dt, W, p, dx, adx, ady, slow); return; }
      this.face = U.sign(dx);
      if (this.state === 'patrol' || this.state === 'chase') {
        this.state = 'chase';
        if (at.teleport && adx < 45 && this.atkCd < 0.5) {
          const nx = this.cx + (dx > 0 ? -1 : 1) * 130;
          const tx = Math.floor(nx / DL.TILE);
          const gy = L.groundRow(tx, Math.max(0, Math.floor(this.y / DL.TILE) - 3));
          if (gy < L.h && !L.hazard(tx, gy - 1)) {
            FX.burst(this.cx, this.cy, { n: 16, colors: ['#8a3cff', '#2a0a3a'], spd: 80, life: 0.5, grav: 0, size: 2, glow: true });
            this.x = nx - this.w / 2; this.y = gy * DL.TILE - this.h; this.vx = 0;
            FX.burst(this.cx, this.cy, { n: 16, colors: ['#8a3cff', '#2a0a3a'], spd: 80, life: 0.5, grav: 0, size: 2, glow: true });
            A('dark', 0.4);
            this.atkCd = 0.6;
          }
        }
        const want = adx < 100 ? -1 : adx > 160 ? 1 : 0;
        const dirm = want * this.face;
        this.vx = dirm && this.groundAhead(L, dirm) ? dirm * this.spd * slow : 0;
        if (this.atkCd <= 0 && adx < at.range) { this.state = 'windup'; this.t = 0; this.summoning = at.summon && this.summonCd <= 0 && W.enemies.filter((e) => !e.dead).length < 14; }
      } else if (this.state === 'windup') {
        this.vx = 0;
        if (Math.random() < 0.5) FX.burst(this.cx + this.face * 8, this.y + 6, { n: 1, colors: ['#b35cff', '#ffffff'], spd: 30, life: 0.3, grav: 0, size: 1.5, glow: true });
        if (this.t >= at.windup) {
          if (this.summoning) {
            this.summonCd = 9;
            for (let k = 0; k < 2; k++) {
              const sx = this.cx + (k ? 30 : -30);
              const e = W.spawnEnemy(at.summon, sx, this.feet, Math.max(1, this.lvl - 2));
              if (e) { e.aggro = true; FX.burst(sx, this.feet - 10, { n: 14, colors: ['#8a3cff', '#e6e1cf'], spd: 60, life: 0.6, grav: -20, size: 2, glow: true }); }
            }
            A('dark', 0.6);
          } else this.shoot(W, p);
          this.state = 'recover'; this.t = 0;
        }
      } else if (this.state === 'recover') {
        if (this.t >= at.recover) { this.state = 'chase'; this.atkCd = U.rand(0.3, 1); }
      }
    }

    // ---- Desenho -------------------------------------------------------------------------------
    pose() {
      const set = S.mob(this.D.sprite);
      const has = (n) => !!set.poses[n];
      if (this.dead) return ['dead', Math.min(2, Math.floor(this.deathT * 5))];
      if (this.state === 'hurt' || this.stunT > 0) return ['hurt', 0];
      const brute = this.D.ai === 'brute' && has('heavy');
      if (this.state === 'windup') {
        if ((this.D.ai === 'caster' || this.shooting) && has('cast')) return ['cast', 0];
        return brute ? ['heavy', Math.min(1, Math.floor(this.t * 4))] : ['atk1', 0];
      }
      if (this.state === 'attack') {
        if (brute) return ['heavy', Math.min(3, 2 + Math.floor(this.t * 8))];
        return ['atk1', Math.min(set.poses.atk1.length - 1, 1 + Math.floor(this.t * 10))];
      }
      if (this.flying) return ['run', Math.floor(this.animT * 10)];
      if (Math.abs(this.vx) > 6) return ['run', Math.floor(this.animT * (6 + this.spd / 12))];
      return ['idle', Math.floor(this.animT * 3)];
    }

    draw(g, cam, time) {
      const set = S.mob(this.D.sprite);
      const [pose, fi] = this.pose();
      const frames = set.poses[pose] || set.poses.idle;
      let fr = frames[fi % frames.length];
      if (pose === 'dead') fr = frames[Math.min(fi, frames.length - 1)];
      let x = this.cx - cam.x;
      let y = (this.flying ? this.cy + set.h / 2 - 2 : this.feet) - cam.y;
      if (this.state === 'windup') x += Math.sin(time * 60) * 0.8;
      const alpha = this.dead ? Math.max(0, 1 - this.deathT / 0.9) : 1;
      if (!this.flying && !this.dead) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(Math.round(x - this.w / 2), Math.round(y - 1), this.w, 2); }
      if (this.elite && !this.dead) P.glow(g, x, y - this.h / 2, this.h, '#ffcf3a', 0.35);
      if (this.flashT > 0 || (this.dead && this.deathT < 0.1)) fr = P.flash(fr, '#ffffff');
      else if (this.state === 'windup' && Math.floor(time * 14) % 2) fr = P.flash(fr, '#ff5050');
      else if (this.status.paralyze) fr = P.flash(fr, '#ffe94a');
      else if (this.status.root) fr = P.flash(fr, '#8a3cff');
      else if (this.status.slow) fr = P.tint(fr, '#9fdcff', 0.4);
      P.draw(g, fr, x, y, set.ax, set.ay, this.face < 0, alpha);
      if (this.dmgTakenMult < 1 && !this.dead) P.glow(g, x + this.face * this.w * 0.6, y - this.h * 0.6, 8, '#9ab0ff', 0.3);
      // barra de vida
      if (!this.dead && (this.hp < this.maxHp || this.elite)) {
        const bw = Math.max(18, Math.min(40, this.w + 8));
        const bx = Math.round(x - bw / 2), by = Math.round(this.y - cam.y - 7);
        P.rect(g, bx - 1, by - 1, bw + 2, 4, '#120a12');
        P.rect(g, bx, by, bw, 2, '#3a1a1a');
        P.rect(g, bx, by, Math.max(0, bw * this.hp / this.maxHp), 2, this.elite ? '#ffcf3a' : '#e03a3a');
      }
      if (this.status.burn) FX.light(this.cx, this.cy, 30, '#ff6a1f', 0.3);
    }
  }
  DL.Enemy = Enemy;
})();
