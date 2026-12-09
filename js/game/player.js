/* =========================================================================
 * Jogo: herói controlado pelo jogador.
 * Movimento (corrida, pulo variável, salto duplo, gelo), combos, golpe
 * forte, esquiva com invencibilidade, bloqueio e bloqueio perfeito,
 * especial, ultimate, magias elementais, combinações e poções.
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, P = DL.Paint, S = DL.Sprites, C = DL.Combat, Sp = DL.Spells, T = DL.TILE;
  const I = DL.Input;
  const A = (n, v) => DL.Audio.sfx(n, v);

  class Player extends DL.Body {
    constructor(W, id, x, y) {
      super(x, y - 26, 12, 26);
      this.W = W;
      this.state = 'normal'; this.st = null;
      this.inv = 0; this.invuln = 0; this.flashT = 0; this.animT = 0;
      this.comboIdx = 0; this.comboWin = 0; this.queued = false; this.atk = null;
      this.dodgeCd = 0; this.dodgeT = 0; this.airDash = true;
      this.specialCd = 0; this.spellCd = 0; this.comboCd = 0; this.potionCd = 0;
      this.blocking = false; this.blockT = 0;
      this.coyote = 0; this.jumpBuf = 0; this.jumps = 0;
      this.ult = 0; this.dashT = 0; this.danceT = 0; this.danceCd = 0; this.stoneT = 0; this.shieldHP = 0; this.shieldT = 0; this.regenT = 0;
      this.hurtT = 0; this.castT = 0; this.dead = false; this.deadT = 0; this.hazardCd = 0; this.secondWindUsed = false;
      this.lastSafe = { x: this.x, y: this.y };
      this.elIdx = 0; this.prevEl = null;
      // expansão: energia divina, Ascensão, contra-ataque, ataques aéreos e execuções
      this.divE = 0; this.ascT = 0; this.divCd = 0; this.furyT = 0; this.hasteT = 0; this.reflectT = 0; this.defBuffT = 0; this.blood = 0;
      this.counterT = 0; this.airHits = 0; this.plunge = false; this.pdUsed = false; this.execT = 0;
      this.inp = DL.Input; // fonte de entrada (local ou remota no co-op)
      this.setHero(id, true);
    }
    setHero(id, full) {
      this.id = id;
      this.H = DL.HEROES[id];
      const ratio = this.st ? this.hp / this.st.maxHp : 1;
      this.st = DL.Prog.stats(id);
      this.hp = full ? this.st.maxHp : Math.max(1, Math.round(this.st.maxHp * ratio));
      this.mp = full ? this.st.maxMp : Math.min(this.mp, this.st.maxMp);
      this.elIdx = Math.min(this.elIdx, DL.profile.elements.length - 1);
    }
    /** Recalcula atributos mantendo a proporção de vida. */
    refresh() {
      const r = this.hp / this.st.maxHp;
      this.st = DL.Prog.stats(this.id);
      this.hp = Math.min(this.st.maxHp, Math.max(1, Math.round(this.st.maxHp * r)));
      this.mp = Math.min(this.mp, this.st.maxMp);
    }
    get level() { return DL.Prog.hero(this.id).lvl; }
    get element() { return DL.profile.elements[this.elIdx] || 'fogo'; }
    heal(n) {
      if (this.dead) return;
      const before = this.hp;
      this.hp = Math.min(this.st.maxHp, this.hp + n);
      const d = Math.round(this.hp - before);
      if (d > 0) FX.text(this.cx, this.y - 6, '+' + d, '#6aff8a');
    }
    canAct() { return !this.dead && (this.state === 'normal' || this.state === 'block'); }

    setElement(i) {
      const els = DL.profile.elements;
      i = ((i % els.length) + els.length) % els.length;
      if (i === this.elIdx) return;
      this.prevEl = this.element;
      this.elIdx = i;
      A('menu');
      FX.text(this.cx, this.y - 14, DL.ELEM[this.element].name, DL.ELEM[this.element].color);
    }

    update(dt, W) {
      const st = this.st;
      this.animT += dt;
      for (const k of ['inv', 'invuln', 'flashT', 'dodgeCd', 'specialCd', 'spellCd', 'comboCd', 'potionCd', 'comboWin', 'stoneT', 'hazardCd', 'jumpBuf', 'coyote', 'castT', 'counterT', 'execT']) if (this[k] > 0) this[k] -= dt;
      const status = C.tickStatus(W, this, dt, true);
      if (DL.Divine) DL.Divine.update(W, this, dt);
      if (this.dead) {
        this.deadT += dt;
        this.vx = U.approach(this.vx, 0, 400 * dt);
        this.physics(W.level, dt);
        return;
      }
      // regeneração e buffs
      this.mp = Math.min(st.maxMp, this.mp + st.mpRegen * dt);
      if (st.regen) this.hp = Math.min(st.maxHp, this.hp + st.maxHp * st.regen * dt);
      if (st.hpRegen) this.hp = Math.min(st.maxHp, this.hp + st.hpRegen * dt);
      if (this.regenT > 0) { this.regenT -= dt; this.hp = Math.min(st.maxHp, this.hp + st.maxHp * 0.02 * dt); }
      if (this.shieldT > 0) { this.shieldT -= dt; if (this.shieldT <= 0) this.shieldHP = 0; }

      // agarrado por um troll
      if (this.grabbed && DL.AI && DL.AI.updateGrabbed(this, W, dt)) return;
      // Ultimate: Dança das Lâminas
      if (this.danceT > 0) { this.updateDance(dt, W); return; }

      const stunned = status.stun;
      const rooted = status.root;
      const slow = status.slow;
      const locked = this.state !== 'normal' || stunned || W.cutscene;
      const dir = locked ? 0 : this.inp.dirX() * (W.chaos && W.chaos.mirror ? -1 : 1);

      if (!W.cutscene && !stunned) this.handleInput(dt, W, dir);

      // estados
      if (this.state === 'attack' || this.state === 'heavy') this.updateAttack(dt, W);
      else if (this.state === 'dodge') {
        this.dodgeT -= dt;
        this.vx = this.face * 245;
        if (Math.random() < 0.5) FX.dust(this.cx, this.feet, 1);
        if (this.dodgeT <= 0) { this.state = 'normal'; this.vx *= 0.4; }
      } else if (this.state === 'hurt') {
        this.hurtT -= dt;
        this.vx = U.approach(this.vx, 0, 500 * dt);
        if (this.hurtT <= 0) this.state = 'normal';
      } else if (this.state === 'cast') {
        this.vx = U.approach(this.vx, 0, 900 * dt);
        if (this.castT <= 0) this.state = 'normal';
      }

      // movimento livre
      if (this.state === 'normal') {
        if (this.blocking || rooted) this.vx = U.approach(this.vx, 0, 900 * dt);
        else {
          const max = 100 * st.spd * slow * (this.hasteT > 0 ? 1.45 : 1);
          const acc = this.onGround ? (this.onIce ? 260 : 1200) : 720;
          const fric = this.onGround ? (this.onIce ? 120 : 1500) : 300;
          if (dir) { this.vx = U.approach(this.vx, dir * max, acc * dt); this.face = dir; }
          else this.vx = U.approach(this.vx, 0, fric * dt);
        }
      }
      if (this.dashT > 0) {
        this.dashT -= dt;
        this.vx = this.dashV;
        this.vy = 0;
      }

      const vyBefore = this.vy;
      this.grav = this.dashT > 0 ? 0 : 1;
      this.physics(W.level, dt);
      if (this.onGround) { this.coyote = 0.1; this.jumps = this.maxJumps(); this.airDash = true; this.airHits = 0; }
      if (this.landed) {
        FX.dust(this.cx, this.feet, vyBefore > 300 ? 8 : 4); A('land', 0.6);
        if (this.plunge) this.plungeLand(W);
      }
      if (this.plunge && !this.onGround) {
        this.vy = Math.max(this.vy, 520);
        this.vx = U.approach(this.vx, 0, 600 * dt);
        if (Math.random() < 0.6) FX.burst(this.cx, this.y, { n: 1, colors: ['#ffffff', DL.Divine && DL.Divine.slashColor(this) || '#ffe9a0'], spd: 10, life: 0.25, grav: -100, size: 2 });
        Sp.hitRect(W, { x: this.x - 4, y: this.feet - 6, w: this.w + 8, h: 14 }, { dmg: st.str * 0.6, knock: 80, src: 'melee', silent: true }, 'p', this.plungeHits || (this.plungeHits = new Set()));
      }

      // segurança/perigos
      const L = W.level;
      if (this.onGround && !this.inHazard(L)) {
        const tx = Math.floor(this.cx / T), ty = Math.floor((this.feet + 2) / T);
        if (L.solid(tx, ty) && L.solid(Math.floor(this.x / T), ty) && L.solid(Math.floor((this.x + this.w) / T), ty)) this.lastSafe = { x: this.x, y: this.y };
      }
      if (this.inHazard(L) && this.hazardCd <= 0) {
        this.hazardCd = 0.7;
        const d = Math.round(this.st.maxHp * 0.1);
        this.inv = 0;
        C.hitPlayer(W, { dmg: d / (1 - st.def / (st.def + 90)), unblockable: true, knock: 60, srcX: this.cx - this.face });
        this.vy = -330;
        if (L.R.hazard === 'lava') C.applyStatus(this, { type: 'burn', dur: 2, pow: this.st.maxHp * 0.02 });
      }
      if (this.y > L.pxH + 24) {
        this.x = this.lastSafe.x; this.y = this.lastSafe.y; this.vx = this.vy = 0;
        const d = Math.round(st.maxHp * 0.15);
        this.hp -= d;
        FX.text(this.cx, this.y - 8, d, '#ff4a4a');
        A('hurt');
        this.inv = 1.2;
        if (this.hp <= 0) this.die(W);
      }
    }

    maxJumps() { return ((this.H.doubleJump || DL.Prog.hasElement('ar')) ? 2 : 1) + (this.st.extraJumps || 0); }
    /** Ataque mergulhado: impacto em área ao tocar o chão. */
    plungeLand(W) {
      this.plunge = false;
      this.plungeHits = null;
      this.state = 'cast'; this.castT = 0.22;
      const st = this.st, col = (DL.Divine && DL.Divine.slashColor(this)) || '#ffe9a0';
      Sp.boom(W, this.cx, this.feet - 6, 34, st.str * 1.7, null, 'p', { colors: [col, '#ffffff', '#c8a070'], sfx: 'earth', knock: 220, heavy: true });
      for (const d of [-1, 1]) Sp.wave(W, { x: this.cx + d * 12, y: this.feet, dir: d, spd: 200, dmg: st.str * 0.6, w: 12, h: 12, life: 0.35, color: col });
      FX.shake(4, 0.25);
      FX.dust(this.cx, this.feet, 14);
      if (DL.Style) DL.Style.bonus(W, 40, 'Mergulho');
    }
    inHazard(L) {
      const l = Math.floor((this.x + 2) / T), r = Math.floor((this.x + this.w - 2) / T);
      const t = Math.floor(this.y / T), b = Math.floor((this.y + this.h - 1) / T);
      for (let tx = l; tx <= r; tx++) for (let ty = t; ty <= b; ty++) if (L.hazard(tx, ty)) return true;
      return false;
    }

    handleInput(dt, W, dir) {
      const st = this.st;
      const els = DL.profile.elements;
      // elementos
      if (this.inp.pressed('elemNext')) this.setElement(this.elIdx + 1);
      if (this.inp.pressed('elemPrev')) this.setElement(this.elIdx - 1);
      for (let k = 1; k <= 6; k++) if (this.inp.pressed('e' + k) && k <= els.length) this.setElement(k - 1);
      // poções
      if (this.inp.pressed('potion')) this.usePotion('vida');
      if (this.inp.pressed('mpotion')) this.usePotion('mana');

      const free = this.state === 'normal';
      // bloqueio
      const wantBlock = this.inp.down('block') && !this.inp.down('jump') && this.onGround && free;
      if (wantBlock && !this.blocking) { this.blocking = true; this.blockT = 0; }
      if (!wantBlock) this.blocking = false;
      if (this.blocking) this.blockT += dt;

      // pulo / descer de plataforma
      if (this.inp.pressed('jump')) this.jumpBuf = 0.13;
      if (this.jumpBuf > 0 && free && !this.blocking) {
        const onPlat = this.onGround && W.level.plat(Math.floor(this.cx / T), Math.floor((this.feet + 2) / T));
        if (this.inp.down('down') && onPlat) { this.drop = 0.25; this.jumpBuf = 0; }
        else if (this.coyote > 0) {
          this.vy = -345; this.coyote = 0; this.jumpBuf = 0; this.jumps = this.maxJumps() - 1;
          A('jump'); FX.dust(this.cx, this.feet, 4);
        } else if (this.jumps > 0 && !this.onGround && this.inp.pressed('jump')) {
          this.jumps--; this.vy = -310; this.jumpBuf = 0;
          A('jump'); FX.ring(this.cx, this.feet, '#bff4e8', 14, 0.3, 2);
          FX.burst(this.cx, this.feet, { n: 8, colors: ['#bff4e8', '#ffffff'], spd: 60, life: 0.3, grav: 0, size: 1.5 });
        }
      }
      if (this.inp.released('jump') && this.vy < -140) this.vy *= 0.55;

      // esquiva
      if (this.inp.pressed('dodge') && this.dodgeCd <= 0 && (this.state === 'normal' || this.state === 'attack') && (this.onGround || this.airDash)) {
        if (dir) this.face = dir;
        if (!this.onGround) { this.airDash = false; this.vy = Math.min(this.vy, -40); }
        this.state = 'dodge'; this.dodgeT = 0.32; this.inv = Math.max(this.inv, 0.3); this.dodgeCd = st.dodgeCd; this.pdUsed = false; this.plunge = false;
        this.atk = null; this.blocking = false;
        A('dodge');
        return;
      }
      // execução: golpe forte perto de um inimigo atordoado ou quase morto
      if (this.inp.pressed('heavy') && free && DL.Style) {
        const t = DL.Style.execTarget(W, this);
        if (t) { DL.Style.execute(W, this, t); return; }
      }
      // ataque mergulhado: baixo + ataque (ou golpe forte) no ar
      if (!this.onGround && free && !this.plunge && ((this.inp.pressed('attack') && this.inp.down('down')) || this.inp.pressed('heavy'))) {
        this.plunge = true; this.vy = 420; this.plungeHits = new Set(); A('swing', 0.9);
        return;
      }
      // ataques
      if (this.inp.pressed('attack') && !this.plunge) {
        if ((this.state === 'attack') && this.atk && this.atk.t > this.atk.def.dur * 0.35) this.queued = true;
        else if (free) this.startAttack(this.comboWin > 0 ? this.comboIdx : 0);
      }
      if (this.inp.pressed('heavy') && free && this.onGround) this.startAttack(-1);
      // especial
      if (this.inp.pressed('special') && (free || this.state === 'attack')) {
        const S2 = this.H.special;
        const cost = S2.cost * st.specialCost;
        if (this.specialCd > 0) FX.text(this.cx, this.y - 10, 'Recarregando', '#aaaaaa');
        else if (this.mp < cost) this.noMana();
        else {
          this.mp -= cost; this.specialCd = S2.cd;
          this.atk = null; this.state = 'cast'; this.castT = 0.3; this.blocking = false;
          Sp.special(W, this, S2.id);
        }
      }
      // ultimate
      if (this.inp.pressed('ultimate')) {
        if (this.level < DL.ULT_LEVEL) FX.text(this.cx, this.y - 10, 'Ultimate desperta no nível ' + DL.ULT_LEVEL, '#aaaaaa');
        else if (this.ult < 100) FX.text(this.cx, this.y - 10, 'Ultimate ' + Math.floor(this.ult) + '%', '#ffd23f');
        else {
          this.ult = 0; this.atk = null; this.state = 'cast'; this.castT = 0.5; this.invuln = 0.6; this.blocking = false;
          Sp.ultimate(W, this, this.H.ultimate.id);
          W.stats.ults++;
        }
      }
      // magia elemental
      if (this.inp.pressed('spell') && (free || this.state === 'attack')) {
        const el = this.element, E = DL.ELEM[el];
        const cost = E.cost * st.spellCost;
        if (this.spellCd > 0) { /* em recarga */ }
        else if (this.mp < cost) this.noMana();
        else {
          this.mp -= cost; this.spellCd = E.cd;
          this.atk = null; this.state = 'cast'; this.castT = 0.25; this.blocking = false;
          Sp.element(W, this, el);
        }
      }
      // combinação elemental
      if (this.inp.pressed('combo') && (free || this.state === 'attack')) {
        const els2 = DL.profile.elements;
        if (this.level < DL.COMBO_LEVEL) FX.text(this.cx, this.y - 10, 'Combinações no nível ' + DL.COMBO_LEVEL, '#aaaaaa');
        else if (els2.length < 2) FX.text(this.cx, this.y - 10, 'Precisa de 2 elementos', '#aaaaaa');
        else {
          const a = this.element;
          let b = this.prevEl && this.prevEl !== a && els2.includes(this.prevEl) ? this.prevEl : els2[(this.elIdx + 1) % els2.length];
          const cost = 40 * st.comboCost;
          if (this.comboCd > 0) FX.text(this.cx, this.y - 10, 'Recarregando', '#aaaaaa');
          else if (this.mp < cost) this.noMana();
          else {
            this.mp -= cost; this.comboCd = 3;
            this.atk = null; this.state = 'cast'; this.castT = 0.45; this.blocking = false;
            Sp.combo(W, this, a, b);
            W.stats.combos++;
          }
        }
      }
    }
    noMana() { FX.text(this.cx, this.y - 10, 'Sem mana!', '#6a9aff'); A('error'); }

    usePotion(kind) {
      const p = DL.profile;
      if (this.potionCd > 0) return;
      if (kind === 'vida' && p.potions.vida <= 0 && p.potions.elixir > 0) kind = 'elixir';
      if (p.potions[kind] <= 0) { FX.text(this.cx, this.y - 10, 'Sem poções', '#aaaaaa'); A('error'); return; }
      if (kind === 'vida' && this.hp >= this.st.maxHp) return;
      p.potions[kind]--;
      this.potionCd = 1;
      A('heal');
      if (kind === 'vida') this.heal(this.st.maxHp * 0.45);
      else if (kind === 'mana') { this.mp = Math.min(this.st.maxMp, this.mp + this.st.maxMp * 0.6); FX.text(this.cx, this.y - 6, '+Mana', '#6a9aff'); }
      else { this.heal(this.st.maxHp); this.mp = this.st.maxMp; this.ult = 100; }
      FX.burst(this.cx, this.cy, { n: 14, colors: kind === 'mana' ? ['#6a9aff', '#ffffff'] : ['#6aff8a', '#ffffff'], spd: 40, life: 0.7, grav: -60, size: 2, glow: true });
    }

    startAttack(idx) {
      const H = this.H;
      let def;
      if (idx < 0) def = H.heavy;
      else {
        // combo aéreo: até 3 golpes no ar, com o herói "pairando" um pouco
        if (!this.onGround) {
          if (this.airHits >= 3) return;
          idx = this.airHits % Math.min(3, H.combo.length);
          this.airHits++;
          this.vy = Math.min(this.vy, -40);
        }
        def = H.combo[idx % H.combo.length];
      }
      this.state = idx < 0 ? 'heavy' : 'attack';
      this.atk = { def, t: 0, idx, hits: new Set(), fired: false, quaked: false, air: !this.onGround };
      this.queued = false;
      this.blocking = false;
      const dir = this.inp.dirX();
      if (dir) this.face = dir;
      if (def.lunge && this.onGround) this.vx = this.face * def.lunge;
      if (def.iframes) this.inv = Math.max(this.inv, def.iframes);
      if (!def.shoot) A(def.sfx || 'swing', 0.8);
    }

    updateAttack(dt, W) {
      const a = this.atk;
      if (!a) { this.state = 'normal'; return; }
      const def = a.def, st = this.st;
      a.t += dt * st.atkSpeed;
      if (this.onGround) this.vx = U.approach(this.vx, 0, (def.lunge ? 900 : 1400) * dt);
      else this.vy = Math.min(this.vy, 120);
      if (def.hit && a.t >= def.hit[0] && a.t <= def.hit[1]) {
        const R = this.attackRect(def.box);
        const el = def.el || null;
        const counter = this.counterT > 0;
        const n0 = a.hits.size;
        Sp.hitRect(W, R, { dmg: st.str * def.mult * (a.air ? 1.1 : 1), el, knock: a.air ? 60 : def.knock || 120, src: 'melee', heavy: this.state === 'heavy', critBonus: this.state === 'heavy' ? 0.1 : 0, counter, air: a.air, crit: counter ? true : undefined }, 'p', a.hits);
        if (counter && a.hits.size > n0) { this.counterT = 0; if (DL.Style) DL.Style.counterHit(W, this); }
        if (a.air && a.hits.size > n0) this.vy = Math.min(this.vy, -30);
        if (def.quake && !a.quaked) {
          a.quaked = true;
          FX.shake(def.shake || 3, 0.2);
          FX.dust(this.cx + this.face * 20, this.feet, 10);
          A('earth', 0.6);
          if (this.state === 'heavy') for (const d of [-1, 1]) Sp.wave(W, { x: this.cx + d * 16, y: this.feet, dir: d, spd: 220, dmg: st.str * 0.8, el: def.el || null, w: 14, h: 14, life: 0.45, color: def.el === 'luz' ? '#fff6c2' : '#c8a070' });
        } else if (def.shake && !a.quaked) { a.quaked = true; FX.shake(def.shake, 0.12); }
      }
      if (def.shoot && !a.fired && a.t >= def.shoot.at) {
        a.fired = true;
        this.fire(W, def.shoot);
        if (def.shake) FX.shake(def.shake, 0.12);
      }
      if (a.t >= def.dur) {
        const H = this.H;
        if (this.queued && this.state === 'attack' && a.air && !this.onGround) this.startAttack(0);
        else if (this.queued && this.state === 'attack' && a.idx + 1 < H.combo.length) this.startAttack(a.idx + 1);
        else {
          this.state = 'normal';
          this.comboIdx = this.state === 'heavy' ? 0 : (a.idx + 1) % H.combo.length;
          this.comboWin = a.idx >= 0 && a.idx + 1 < H.combo.length ? 0.35 : 0;
          if (a.idx < 0) this.comboWin = 0;
          this.atk = null;
        }
      }
    }
    attackRect(box) {
      const [dx, dy, w, h] = box;
      return { x: this.face > 0 ? this.cx + dx : this.cx - dx - w, y: this.feet + dy, w, h };
    }
    fire(W, s) {
      const st = this.st;
      const base = s.stat === 'mag' ? st.mag : st.str;
      const n = s.n || 1;
      const R = { arrow: 2, bigarrow: 3, bolt: 3, orb: 5, arcane: 8 }[s.kind] || 3;
      for (let i = 0; i < n; i++) {
        const ang = n > 1 ? (i - (n - 1) / 2) * (s.spread || 0.1) : 0;
        Sp.proj(W, {
          x: this.cx + this.face * 10, y: this.feet - 19, vx: Math.cos(ang) * this.face * s.spd, vy: Math.sin(ang) * s.spd,
          r: R, kind: s.kind, dmg: base * s.mult * (this.counterT > 0 ? 1.6 : 1), pierce: (s.pierce || 0) + (s.kind.includes('arrow') ? st.pierce : 0), life: 1.3,
          ghost: s.kind === 'arcane', explode: s.explode || 0, explodeDmg: base * s.mult * 0.8, knock: 90, homing: s.kind === 'bolt' ? 2 : 0,
        });
      }
      A(s.kind.includes('arrow') ? 'arrow' : 'magic', 0.7);
    }

    updateDance(dt, W) {
      this.danceT -= dt;
      this.danceCd -= dt;
      this.vx = 0; this.vy = 0;
      if (this.danceCd <= 0) {
        this.danceCd = 0.11;
        const ts = W.targets().filter((t) => U.dist(t.cx, t.cy, this.cx, this.cy) < 200);
        if (ts.length) {
          const t = U.choice(ts);
          C.hitEnemy(W, t, { dmg: this.st.str * 0.95 * this.st.ultMult, el: 'raio', knock: 30, dir: this.face, src: 'spell', silent: Math.random() < 0.6, noUlt: true });
          const x0 = t.cx + U.rand(-24, 24), y0 = t.cy + U.rand(-20, 20);
          Sp.visual(W, 0.18, (g, cam, time, k) => { g.globalAlpha = k; P.line(g, x0 - cam.x - 14, y0 - cam.y - 10, x0 - cam.x + 14, y0 - cam.y + 10, '#ffffff', 2); P.line(g, x0 - cam.x - 14, y0 - cam.y - 10, x0 - cam.x + 14, y0 - cam.y + 10, '#9ff3ff', 1); g.globalAlpha = 1; });
          A('swing', 0.4);
        }
      }
      if (this.danceT <= 0) { this.state = 'normal'; FX.flash('#9ff3ff', 0.1); }
    }

    onHurt(dir, knock, info) {
      if (this.danceT > 0) return;
      this.plunge = false;
      if (this.ascT > 0 && DL.Divine && DL.Divine.godId() === 'ares') { this.inv = 0.4; this.flashT = 0.12; return; } // Avatar da Guerra: imparável
      this.inv = 0.75;
      this.flashT = 0.12;
      if (this.state === 'cast' && this.castT > 0) return; // conjurando: super armadura
      this.state = 'hurt';
      this.hurtT = 0.26;
      this.atk = null;
      this.blocking = false;
      this.vx = dir * knock;
      this.vy = -Math.min(200, knock * 0.6);
    }

    die(W) {
      if (this.dead) return;
      if (this.st.secondWind && !this.secondWindUsed) {
        this.secondWindUsed = true;
        this.hp = Math.round(this.st.maxHp * 0.4);
        this.inv = 2;
        FX.text(this.cx, this.y - 16, 'SEGUNDO FÔLEGO!', '#6aff8a', true);
        FX.flash('#6aff8a', 0.2);
        A('heal');
        return;
      }
      this.hp = 0;
      this.dead = true;
      this.state = 'dead';
      this.deadT = 0;
      this.atk = null;
      A('enemyDie');
      FX.shake(5, 0.4);
      W.onPlayerDeath(this);
    }

    pose() {
      if (this.dead) return ['dead', Math.min(2, Math.floor(this.deadT * 6))];
      if (this.danceT > 0) return ['atk' + (1 + (Math.floor(this.animT * 12) % 3)), 1];
      if (this.state === 'dodge') return ['dodge', Math.min(3, Math.floor((1 - this.dodgeT / 0.32) * 4))];
      if (this.state === 'hurt') return ['hurt', 0];
      if ((this.state === 'attack' || this.state === 'heavy') && this.atk) {
        const def = this.atk.def;
        const n = DL.Sprites.HERO_POSES[def.pose];
        return [def.pose, Math.min(n - 1, Math.floor((this.atk.t / def.dur) * n))];
      }
      if (this.state === 'cast') return ['cast', this.castT > 0.15 ? 0 : 1];
      if (this.blocking) return ['block', 0];
      if (!this.onGround) return [this.vy < 0 ? 'jump' : 'fall', 0];
      if (Math.abs(this.vx) > 12) return ['run', Math.floor(this.animT * 12 * this.st.spd) % 6];
      return ['idle', Math.floor(this.animT * 4) % 4];
    }

    draw(g, cam, time) {
      const set = S.heroes[this.id];
      const [pose, fi] = this.pose();
      const frames = set.poses[pose] || set.poses.idle;
      let fr = frames[Math.min(fi, frames.length - 1)];
      const x = this.cx - cam.x, y = this.feet - cam.y;
      // sombra
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(Math.round(x - 7), Math.round(y - 1), 14, 2);
      if (this.danceT > 0) {
        for (let k = 1; k <= 3; k++) P.draw(g, P.flash(fr, '#9ff3ff'), x + Math.sin(time * 30 + k) * 18, y, set.ax, set.ay, this.face < 0, 0.25);
      }
      let alpha = 1;
      if (this.inv > 0 && this.state !== 'dodge' && Math.floor(time * 20) % 2) alpha = 0.45;
      if (this.flashT > 0) fr = P.flash(fr, '#ffffff');
      else if (this.status.paralyze) fr = P.flash(fr, '#ffe94a');
      if (DL.Divine) DL.Divine.drawHero(g, cam, this, time);
      if (this.state === 'dodge') P.draw(g, P.flash(fr, '#9ff3ff'), x - this.face * 8, y, set.ax, set.ay, this.face < 0, 0.3);
      if (this.hasteT > 0) P.draw(g, P.flash(fr, '#7fd8ff'), x - this.vx * 0.06, y, set.ax, set.ay, this.face < 0, 0.25);
      if (this.ascT > 0 && DL.Divine && DL.Divine.god()) fr = P.flash(fr, DL.Divine.god().color, 0.25);
      if (this.counterT > 0 && Math.floor(time * 16) % 2) P.glow(g, x, y - 13, 16, '#9ff3ff', 0.35);
      P.draw(g, fr, x, y, set.ax, set.ay, this.face < 0, alpha);
      // arco do golpe
      const a = this.atk;
      if (a && a.def.hit && a.t >= a.def.hit[0] - 0.03 && a.t <= a.def.hit[1] + 0.06) {
        const R = this.attackRect(a.def.box);
        const cx = R.x + R.w / 2 - cam.x, cy = R.y + R.h / 2 - cam.y;
        const dcol = DL.Divine && DL.Divine.slashColor(this);
        const col = dcol || (this.state === 'heavy' ? '#ffe9a0' : '#ffffff');
        const heavy = this.state === 'heavy', f = this.face;
        const kind = this.id === 'domador' ? 'thrust' : this.id === 'paladino' ? 'smash' : this.id === 'espadachim' ? 'iai' : 'arc';
        g.globalAlpha = 0.75;
        g.strokeStyle = col;
        const r = Math.max(R.w, R.h) * 0.55;
        if (kind === 'thrust' && !heavy) {
          // lança: estocada reta com ponta brilhante
          g.lineWidth = 2;
          g.beginPath(); g.moveTo(cx - f * R.w * 0.5, cy); g.lineTo(cx + f * R.w * 0.55, cy); g.stroke();
          P.poly(g, [[cx + f * R.w * 0.55, cy - 3], [cx + f * (R.w * 0.55 + 6), cy], [cx + f * R.w * 0.55, cy + 3]], col);
        } else if (kind === 'iai' && !heavy) {
          // katana: dois cortes finos e rápidos
          g.lineWidth = 1;
          for (const o of [-3, 3]) { g.beginPath(); g.moveTo(cx - f * R.w * 0.5, cy + o - 6); g.lineTo(cx + f * R.w * 0.5, cy + o + 6); g.stroke(); }
        } else {
          g.lineWidth = heavy || kind === 'smash' ? (kind === 'smash' ? 4 : 3) : 2;
          g.beginPath();
          const span = kind === 'smash' ? 1.5 : 1.2;
          if (f > 0) g.arc(cx - R.w * 0.3, cy, r, -span, span);
          else g.arc(cx + R.w * 0.3, cy, r, Math.PI - span, Math.PI + span);
          g.stroke();
        }
        if (dcol) P.glow(g, cx, cy, r, dcol, 0.25);
        g.globalAlpha = 1;
      }
      // escudos
      if (this.shieldHP > 0) {
        g.strokeStyle = U.rgba('#fff6c2', 0.6 + 0.2 * Math.sin(time * 8));
        g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(x, y - 13, 14, 18, 0, 0, Math.PI * 2); g.stroke();
        P.glow(g, x, y - 13, 22, '#fff6c2', 0.25);
      }
      if (this.stoneT > 0) {
        for (let k = 0; k < 4; k++) {
          const aa = time * 3 + k * 1.57;
          P.rect(g, x + Math.cos(aa) * 13 - 2, y - 13 + Math.sin(aa) * 15 - 2, 4, 4, '#a8743c');
        }
      }
      if (this.blocking && this.blockT < this.st.parryWin) P.glow(g, x + this.face * 9, y - 14, 10, '#9ff3ff', 0.6);
      FX.light(this.cx, this.cy, 70, '#ffe0b0', 0.15);
    }
  }
  DL.Player = Player;
})();
