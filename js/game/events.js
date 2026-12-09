/* =========================================================================
 * Jogo: provações divinas, eventos aleatórios e missões com NPCs.
 * - Provações (DL.Trials): desafios do deus iniciados nos santuários;
 *   vencer sobe o Grau Divino.
 * - Diretor de eventos (DL.Events): de tempos em tempos, em lugares
 *   diferentes, acontece algo: criatura lendária, viajante com missão,
 *   mercador misterioso, tempestade, templo efêmero, invasão de inimigos
 *   raros ou mensagem do deus.
 * - Missões e NPCs (DL.Quests): Kael, o viajante recorrente (cadeia de
 *   missões + missão secreta), a vila de Pinhal (salvar ou não muda o
 *   futuro) e o chefe goblin capturado (poupar ou executar).
 * ========================================================================= */
(function () {
  const U = DL.U, FX = DL.FX, T = DL.TILE, Sp = DL.Spells, S = DL.Sprites;
  const A = (n, v) => DL.Audio.sfx(n, v);
  const G = () => DL.Game;

  S.MOB_LOOKS.kael = { skin: '#e8b890', hair: '#3a2a1a', hairStyle: 'short', helm: 'hood', helmCol: '#5a4a2a', body: '#6a5a3a', chest: '#8a7a4a', belt: '#3a2a1a', arms: '#6a5a3a', gloves: '#3a2a1a', legs: '#4a3a2a', boots: '#2a1e14', cape: '#7a2a1a', scarf: '#c0a040', weapon: 'dagger', wcol: '#c8ccd4' };
  S.MOB_LOOKS.mercador = { skin: '#c8a080', hairStyle: 'none', helm: 'hoodDark', body: '#2a1a3a', robe: '#3a1a4a', trim: '#ffd23f', arms: '#2a1a3a', legs: '#2a1a3a', boots: '#1a0e1a', glowEyes: '#ffd23f', weapon: 'staff', orb: '#ff6aff' };
  S.MOB_LOOKS.aldea_ferida = { skin: '#f3cba5', hair: '#8a5a2a', hairStyle: 'ponytail', body: '#5a7a3a', skirt: '#3a5a2a', arms: '#f3cba5', legs: '#3a5a2a', boots: '#4a2e1a' };
  S.MOB_LOOKS.goblin_chefe = { skin: '#5a8a3c', ears: 'goblin', eyes: '#ffb03b', headR: 4.6, body: '#5a3a2a', chest: '#7a4a3a', belt: '#3a2618', legs: '#4a3626', boots: '#3a2618', arms: '#5a8a3c', weapon: 'none', torsoW: 7, scale: 1.2, hunch: 1 };

  // =====================================================================
  //  Provações
  // =====================================================================
  const Tr = (DL.Trials = {});
  Tr.start = function (W, idx, kind) {
    if (!W || W.mode !== 'field') return;
    const Gd = DL.Divine.god();
    const n = { waves: 3 + idx, timed: 8 + idx * 3, parry: 5 + idx * 2, nohit: 2 + idx, divine: 6 + idx * 2 }[kind];
    W.trial = { idx, kind, n, prog: 0, wave: 0, t: 0, limit: kind === 'timed' ? 45 + idx * 5 : 150, hp0: W.player.st.maxHp, taken0: W.stats.taken, spawnCd: 1, done: false };
    const desc = DL.TRIAL_KINDS[kind].desc.replace('{n}', n).replace('{t}', W.trial.limit).replace('{p}', 25);
    if (kind === 'divine') W.player.divE = DL.Divine.ENERGY_MAX;
    DL.Divine.appear(W, [Gd.name + ': ' + DL.TRIAL_KINDS[kind].name + '. ' + desc, 'Mostre-me que você é digno do meu nome.'], () => {
      W.banner = { title: DL.TRIAL_KINDS[kind].name.toUpperCase(), sub: desc, t: 3, col: Gd.color };
      DL.Audio.music('divine_' + DL.Divine.godId());
    });
  };
  /** Gera inimigos ao redor do herói, em chão firme. */
  Tr.spawnAround = function (W, n, lvlBonus, elite) {
    const L = W.level, p = W.player, out = [];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 12; k++) {
        const side = i % 2 ? 1 : -1;
        const x = U.clamp(p.cx + side * U.rand(90, 170), 3 * T, L.pxW - 3 * T);
        const tx = Math.floor(x / T), gy = L.groundRow(tx);
        if (gy >= L.h || L.hazard(tx, gy - 1) || L.hazard(tx, gy)) continue;
        const type = U.weighted(W.R.pool), D = DL.ENEMIES[type];
        const e = W.spawnEnemy(type, x, D.flying ? (gy - 4) * T : gy * T, W.R.lvl[1] + lvlBonus, !!elite);
        if (e) { e.aggro = true; e.fromEvent = true; out.push(e); FX.burst(x, gy * T - 10, { n: 14, colors: ['#ffffff', DL.Divine.has() ? DL.Divine.god().color : '#9ff3ff'], spd: 70, life: 0.5, size: 2, glow: true }); }
        break;
      }
    }
    A('portal', 0.5);
    return out;
  };
  Tr.update = function (W, dt) {
    const t = W.trial;
    if (!t || t.done) return;
    t.t += dt;
    const p = W.player;
    const alive = W.enemies.filter((e) => !e.dead && e.fromEvent).length;
    if (p.dead) return Tr.finish(W, false);
    if (t.t > t.limit) return Tr.finish(W, false, 'O tempo acabou.');
    switch (t.kind) {
      case 'waves':
        if (alive === 0) { if (t.wave >= t.n) return Tr.finish(W, true); t.wave++; W.banner = { title: 'ONDA ' + t.wave + '/' + t.n, t: 1.4, col: '#ffd23f' }; Tr.spawnAround(W, 2 + t.wave, 1 + t.idx, t.wave === t.n); }
        break;
      case 'nohit':
        if (t.wave === 0) { t.wave = 1; Tr.spawnAround(W, t.n, 2 + t.idx, true); }
        if (W.stats.taken - t.taken0 > t.hp0 * 0.25) return Tr.finish(W, false, 'Você recebeu dano demais.');
        if (alive === 0) return Tr.finish(W, true);
        break;
      default:
        t.spawnCd -= dt;
        if (alive < 4 && t.spawnCd <= 0) { t.spawnCd = 1.5; Tr.spawnAround(W, 2, t.idx, false); }
        if (t.prog >= t.n) return Tr.finish(W, true);
    }
  };
  DL.Divine.trialHook = function (evt, amount) {
    const W = G().world, t = W && W.trial;
    if (!t || t.done) return;
    if ((t.kind === 'timed' && evt === 'kill') || (t.kind === 'divine' && evt === 'killDivine') || (t.kind === 'parry' && (evt === 'parry' || evt === 'perfectDodge'))) t.prog += amount;
  };
  Tr.finish = function (W, win, why) {
    const t = W.trial;
    t.done = true;
    W.trial = null;
    for (const e of W.enemies) if (e.fromEvent && !e.dead) { FX.burst(e.cx, e.cy, { n: 10, colors: ['#ffffff'], spd: 60, life: 0.4, size: 2 }); e.dead = true; e.deathT = 1; }
    DL.Audio.music(W.R.music);
    const rows = [['Provação', DL.TRIAL_KINDS[t.kind].name], ['Tempo', DL.DivineUI.fmtT(t.t)]];
    if (!win) {
      if (why) rows.push(['Motivo', why]);
      if (!W.player.dead) G().pushOverlay('results', { win: false, title: 'Provação', rows });
      return;
    }
    const lines = DL.Divine.completeTrial(t.idx);
    const s = DL.Divine.state();
    rows.push(['Grau Divino', s.rank], ['Pontos divinos', '+2'], ['Essências', '+2']);
    G().pushOverlay('results', { win: true, title: 'Provação superada', rows, cb: () => { if (lines) DL.Divine.appear(W, lines.lines); } });
  };
  Tr.drawHUD = function (W) {
    const t = W.trial, UI = DL.UI;
    if (!t) return;
    const Gd = DL.Divine.god();
    const lab = t.kind === 'waves' ? 'Onda ' + t.wave + '/' + t.n : t.kind === 'nohit' ? 'Dano recebido: ' + Math.round((W.stats.taken - t.taken0) / t.hp0 * 100) + '% / 25%' : t.prog + ' / ' + t.n;
    UI.panel(470, 150, 340, 64, { alpha: 0.8 });
    UI.text(DL.TRIAL_KINDS[t.kind].name, 640, 170, { size: 16, align: 'center', col: Gd.color });
    UI.text(lab + '   ·   ' + Math.max(0, Math.ceil(t.limit - t.t)) + 's', 640, 196, { size: 16, align: 'center', fam: UI.FONT_B });
  };

  // =====================================================================
  //  Diretor de eventos aleatórios
  // =====================================================================
  const Ev = (DL.Events = {});
  Ev.TYPES = ['lendaria', 'viajante', 'mercador', 'tempestade', 'templo', 'invasao', 'mensagem'];
  Ev.setup = function (W) {
    W.evT = U.rand(40, 75);
    W.event = null;
    if (W.mode === 'field') DL.Quests.setup(W);
  };
  Ev.update = function (W, dt) {
    if (W.trial) Tr.update(W, dt);
    DL.Quests.update(W, dt);
    if (W.mode !== 'field' || W.cutscene) return;
    if (W.event) {
      const e = W.event;
      e.t -= dt;
      if (e.update) e.update(W, dt);
      if (e.t <= 0) Ev.end(W);
      return;
    }
    if (W.trial || W.boss) return;
    W.evT -= dt;
    if (W.evT > 0 || W.player.cx < W.level.safeX + 40) return;
    W.evT = U.rand(80, 140);
    const seen = DL.profile.eventsSeen || 0;
    let pool = Ev.TYPES.slice();
    if (!DL.Divine.has()) pool = pool.filter((k) => k !== 'mensagem');
    if (W.R.theme === 'village') pool = ['mercador', 'mensagem', 'viajante'].filter((k) => pool.includes(k));
    Ev.start(W, pool[(seen + Math.floor(Math.random() * pool.length)) % pool.length]);
  };
  Ev.end = function (W) {
    const e = W.event;
    W.event = null;
    if (e && e.npc) { const i = W.level.npcs.indexOf(e.npc); if (i >= 0) W.level.npcs.splice(i, 1); FX.burst(e.npc.x, e.npc.y - 14, { n: 20, colors: ['#ffffff', '#c8b8a0'], spd: 60, life: 0.6, size: 2 }); }
    if (e && e.end) e.end(W);
  };
  /** Ponto de chão à frente do herói (entre 120 e 220 px). */
  Ev.groundAhead = function (W, d0 = 120, d1 = 220) {
    const L = W.level, p = W.player;
    for (let k = 0; k < 20; k++) {
      const x = U.clamp(p.cx + p.face * U.rand(d0, d1), 4 * T, L.pxW - 8 * T);
      const tx = Math.floor(x / T), gy = L.gtop ? L.gtop[tx] : L.groundRow(tx);
      if (gy < L.h && L.get(tx, gy - 1) === 0 && L.get(tx, gy - 2) === 0) return { x: tx * T + 8, y: gy * T };
    }
    return null;
  };
  Ev.start = function (W, type) {
    DL.profile.eventsSeen = (DL.profile.eventsSeen || 0) + 1;
    const p = W.player;
    A('event');
    switch (type) {
      case 'lendaria': {
        const pool = W.R.pool.filter(([k]) => DL.ENEMIES[k].tier >= 2);
        const type2 = (pool.length ? U.weighted(pool) : U.weighted(W.R.pool));
        const pos = Ev.groundAhead(W, 160, 240);
        if (!pos) return;
        const e = W.spawnEnemy(type2, pos.x, DL.ENEMIES[type2].flying ? pos.y - 60 : pos.y, W.R.lvl[1] + 3, true);
        if (!e) return;
        e.legendary = true; e.maxHp = e.hp = e.maxHp * 2.2; e.dmg *= 1.2; e.xp *= 3; e.name = 'Lendário ' + e.D.name; e.aggro = true; e.poise += 2;
        W.banner = { title: 'CRIATURA LENDÁRIA', sub: e.name + ' surgiu nas redondezas!', t: 3, col: '#ffa53a' };
        W.event = { type, t: 90, target: e, update: (W2) => { if (e.dead) W2.event.t = 0; }, end: () => {} };
        break;
      }
      case 'viajante': return DL.Quests.travelerEvent(W);
      case 'mercador': {
        const pos = Ev.groundAhead(W);
        if (!pos) return;
        const stock = DL.shopStock(DL.Prog.hero().lvl + 2, 5, 2.4);
        const npc = { key: 'mercador', x: pos.x, y: pos.y, face: -p.face, onTalk: () => G().pushOverlay('merchant', { title: 'Mercador Misterioso', mystery: true, stock }) };
        W.level.npcs.push(npc);
        for (const it of stock) it.price = Math.round(it.price * 1.35);
        W.event = { type, t: 70, npc, stock };
        DL.UI.toast('Um mercador misterioso apareceu por perto...', '#ff6aff');
        break;
      }
      case 'tempestade':
        if (!DL.Env) return;
        DL.Env.setWeather(W, 'tempestade', 50);
        W.banner = { title: 'TEMPESTADE', sub: 'Raios caem sobre amigos e inimigos!', t: 2.6, col: '#9ff3ff' };
        W.event = { type, t: 50 };
        break;
      case 'templo': {
        const pos = Ev.groundAhead(W, 140, 220);
        if (!pos) return;
        const npc = { key: 'altar_efemero', x: pos.x, y: pos.y, face: 1, obj: true, onTalk: (W2) => {
          const p2 = W2.player;
          p2.furyT = Math.max(p2.furyT || 0, 60); p2.hp = p2.st.maxHp; p2.mp = p2.st.maxMp;
          if (DL.Divine.has()) DL.Divine.gainEnergy(p2, 50);
          FX.burst(pos.x, pos.y - 20, { n: 40, colors: ['#e8d79a', '#ffffff'], spd: 120, life: 1, grav: -40, size: 2, glow: true });
          DL.UI.toast('Bênção do templo: +40% de dano por 60s, vida e mana restauradas', '#e8d79a');
          A('divine');
          if (W2.event && W2.event.npc === npc) W2.event.t = 0;
          else { const i = W2.level.npcs.indexOf(npc); if (i >= 0) W2.level.npcs.splice(i, 1); }
        } };
        W.level.npcs.push(npc);
        W.event = { type, t: 60, npc };
        DL.UI.toast('Um templo esquecido emergiu do chão!', '#e8d79a');
        break;
      }
      case 'invasao': {
        const harder = DL.REGIONS[Math.min(DL.REGIONS.length - 1, W.R.id)] || W.R;
        const out = [];
        for (let i = 0; i < 4; i++) {
          const pos = Ev.groundAhead(W, 100, 240);
          if (!pos) continue;
          const type2 = U.weighted(harder.pool);
          const e = W.spawnEnemy(type2, pos.x, DL.ENEMIES[type2].flying ? pos.y - 60 : pos.y, W.R.lvl[1] + 2, i === 0);
          if (e) { e.aggro = true; e.rareInvader = true; out.push(e); FX.burst(pos.x, pos.y - 10, { n: 16, colors: ['#ff3a3a', '#2a0a0a'], spd: 80, life: 0.6, size: 2 }); }
        }
        W.banner = { title: 'INVASÃO', sub: 'Inimigos raros de ' + harder.name + ' atacam!', t: 2.6, col: '#ff6a4a' };
        W.event = { type, t: 90, out, update: (W2) => {
          if (out.every((e) => e.dead)) {
            W2.event.t = 0;
            const it = DL.makeItem({ lvl: W2.R.lvl[1] + 2, rarity: Math.max(3, DL.rollRarity(1.5)), cls: DL.profile.active });
            W2.drop(W2.player.cx, W2.player.cy - 30, { kind: 'item', item: it });
            DL.UI.toast('Invasão repelida!', '#7affb0');
            if (DL.Style) DL.Style.bonus(W2, 120, 'Invasão repelida');
          }
        } };
        break;
      }
      case 'mensagem': {
        const Gd = DL.Divine.god(), s = DL.Divine.state();
        const m = s.mission;
        const lines = [U.choice(Gd.lines.idle), m && !m.done ? 'Não se esqueça da minha missão: ' + m.text + ' (' + m.prog + '/' + m.n + ').' : 'Continue assim, herdeiro.'];
        DL.profile.potions.vida += 1;
        lines.push('Tome, um presente: uma Poção de Vida.');
        DL.Divine.appear(W, lines);
        W.event = { type, t: 1 };
        break;
      }
    }
  };
  Ev.onKill = function (W, e) {
    if (e.legendary) {
      const it = DL.makeItem({ lvl: e.lvl, rarity: Math.random() < 0.3 ? 5 : 4, cls: Math.random() < 0.6 ? DL.profile.active : undefined });
      W.drop(e.cx, e.cy, { kind: 'item', item: it });
      W.drop(e.cx, e.cy, { kind: 'mat', mat: 'ess', value: 1 });
      W.dropGold(e.cx, e.cy, 200 + e.lvl * 20);
      W.banner = { title: 'LENDA ABATIDA', sub: e.name, t: 2.4, col: '#ffa53a' };
      if (DL.Divine) DL.Divine.notify('kill_elite', 2);
    }
    DL.Quests.onKill(W, e);
  };
  Ev.interact = function (W) { return false; };
  Ev.drawHUD = function (W) {
    if (W.trial) Tr.drawHUD(W);
    const e = W.event;
    if (e && e.type === 'lendaria' && e.target && !e.target.dead) {
      const q = G().toScreenUI(e.target.cx, e.target.y - 26);
      if (q.x < 0 || q.x > 1280) DL.UI.text(q.x < 0 ? '◄ Lendário' : 'Lendário ►', q.x < 0 ? 30 : 1250, 300, { size: 16, align: q.x < 0 ? 'left' : 'right', col: '#ffa53a' });
    }
  };

  // =====================================================================
  //  Missões e NPCs com personalidade
  // =====================================================================
  const Q = (DL.Quests = {});
  const story = () => DL.profile.story;
  Q.setup = function (W) {
    const R = W.R, L = W.level, st = story();
    W.quest = null;
    // Kael, o viajante (aparece em pontos fixos das regiões 2, 4 e 6; e na 8 para a missão secreta)
    const kaelStage = { 2: 0, 4: 1, 6: 2, 8: 3 }[R.id];
    if (kaelStage !== undefined && (st.kael || 0) === kaelStage && (kaelStage < 3 || Q.kaelSecretReady())) {
      const tx = Math.floor(L.w * 0.12);
      L.npcs.push({ key: 'kael', x: tx * T + 8, y: L.groundRow(tx) * T, face: 1, onTalk: (W2, n) => Q.talkKael(W2, n) });
    }
    // Pinhal: a vila em perigo (Floresta Sombria)
    if (R.id === 2 && !st.pinhal) {
      const tx = Math.floor(L.w * 0.3);
      L.npcs.push({ key: 'aldea_ferida', x: tx * T + 8, y: L.groundRow(tx) * T, face: -1, onTalk: (W2, n) => Q.talkPinhal(W2, n) });
    }
    // o chefe goblin capturado (Cavernas de Fogo)
    if (R.id === 4 && !st.grik) {
      const tx = Math.floor(L.w * 0.25);
      L.npcs.push({ key: 'goblin_chefe', x: tx * T + 8, y: L.groundRow(tx) * T, face: -1, onTalk: (W2, n) => Q.talkGrik(W2, n) });
    }
    // consequências das escolhas
    if (st.pinhal === 'salva' && R.id >= 3 && !st['pinhalPresente' + R.id]) {
      st['pinhalPresente' + R.id] = true;
      DL.profile.potions.vida += 1; DL.profile.potions.mana += 1;
      setTimeout(() => DL.UI.toast('Os moradores de Pinhal mandaram suprimentos: +1 Poção de Vida e +1 de Mana', '#7affb0'), 2500);
    }
    if (st.grik === 'poupado' && R.id >= 6 && !st['grikDica' + R.id]) {
      st['grikDica' + R.id] = true;
      W.revealT = 40;
      setTimeout(() => DL.UI.toast('Grik, o goblin que você poupou, desenhou os segredos desta região no seu mapa!', '#9ff3ff'), 3000);
    }
  };
  Q.kaelSecretReady = () => (story().kael || 0) >= 3 && DL.profile.regions[8].unlocked;
  const kaelLine = (t) => ({ name: 'Kael, o Viajante', text: t, npc: 'kael', col: '#c0a040' });
  Q.talkKael = function (W, n) {
    const st = story(), stage = st.kael || 0, q = st.kaelQ;
    if (q && q.active) {
      if (q.prog >= q.n) {
        st.kael = stage + 1; st.kaelQ = null;
        const rewards = [
          () => { DL.profile.gold += 300; return '300 ouro e um Elixir'; },
          () => { const it = DL.makeItem({ lvl: DL.Prog.hero().lvl, rarity: 4, type: 'botas' }); DL.Prog.addItem(it); return it.name; },
          () => { const it = DL.makeItem({ lvl: DL.Prog.hero().lvl + 1, rarity: 4, type: 'anel' }); DL.Prog.addItem(it); DL.Prog.hero().sp += 1; return it.name + ' e +1 ponto de habilidade'; },
          () => { const it = DL.makeItem({ lvl: DL.Prog.hero().lvl + 2, rarity: 5, type: 'amuleto' }); it.name = 'Bússola de Kael'; DL.Prog.addItem(it); DL.profile.titles.push('Amigo dos Andarilhos'); return it.name + ' e o título "Amigo dos Andarilhos"'; },
        ];
        if (stage === 0) DL.profile.potions.elixir += 1;
        const got = rewards[stage]();
        A('fanfare');
        G().dialog([kaelLine(['Você conseguiu! Eu sabia que não era só mais um aventureiro.', 'Impressionante. Os campeões tremem quando ouvem seu nome.', 'Agora eu posso contar: eu sou o último guardião da Bússola dos Reinos. E ela aponta para você.', 'Obrigado, amigo. Por tudo. Quando contarem a sua lenda, lembre-se de um viajante teimoso.'][stage]), { name: 'Recompensa', text: got, col: '#ffd23f' }]);
        const i = W.level.npcs.indexOf(n); if (i >= 0) W.level.npcs.splice(i, 1);
        if (DL.Divine) DL.Divine.notify('save');
        DL.Save.autosave('Missão de Kael concluída');
      } else G().dialog([kaelLine('Ainda falta: ' + q.text + ' (' + q.prog + '/' + q.n + '). Estou contando com você!')]);
      return;
    }
    const intro = [
      ['Ei! Você é quem derrotou Gorlak? Meu nome é Kael. Viajo por Eldoria atrás de... bem, histórias.', 'Dizem que esta floresta esconde um tesouro numa plataforma alta. Me ajuda a provar que a lenda é verdadeira?'],
      ['Você de novo! Eldoria é pequena para heróis, hein?', 'Os campeões destas cavernas estão saqueando caravanas. Derrote três deles e eu pago bem.'],
      ['Precisamos conversar. Este castelo guarda algo que eu procuro há anos.', 'Elimine 30 servos das trevas aqui. Quando terminar, conto quem eu realmente sou.'],
      ['Chegamos ao fim do mundo, amigo. Literalmente.', 'Uma última coisa: encontre todos os segredos desta região. A Bússola diz que há algo esperando por você.'],
    ][stage];
    const quests = [
      { text: 'Encontre o tesouro escondido da Floresta Sombria', n: 1, evt: 'relic' },
      { text: 'Derrote 3 campeões nas Cavernas de Fogo', n: 3, evt: 'elite' },
      { text: 'Derrote 30 inimigos no Castelo das Trevas', n: 30, evt: 'kill' },
      { text: 'Descubra 2 segredos no Covil de Maldrak', n: 2, evt: 'secret' },
    ];
    G().dialog(intro.map(kaelLine), () => G().choice('Ajudar Kael?', [
      { label: 'Aceitar a missão', desc: quests[stage].text, action: () => { st.kaelQ = Object.assign({ active: true, prog: stage === 0 && W.rec.secret ? 1 : 0, region: W.R.id }, quests[stage]); DL.UI.toast('Nova missão: ' + quests[stage].text, '#c0a040'); } },
      { label: 'Agora não', action: () => G().dialog([kaelLine('Tudo bem. Estarei por aqui, se mudar de ideia.')]) },
    ], { name: 'Kael, o Viajante', npc: 'kael' }));
  };
  Q.talkPinhal = function (W, n) {
    const st = story();
    if (st.pinhal === 'defendendo') return G().dialog([{ name: 'Mira de Pinhal', text: 'Eles ainda estão vindo! Por favor!', npc: 'aldea_ferida' }]);
    G().dialog([
      { name: 'Mira de Pinhal', text: 'Socorro! Goblins estão atacando a vila de Pinhal, logo ali na mata!', npc: 'aldea_ferida' },
      { name: 'Mira de Pinhal', text: 'Eles levaram tudo... Mas o líder deles deixou um baú de ouro na trilha. Você poderia pegá-lo antes que voltem.', npc: 'aldea_ferida' },
    ], () => G().choice('O que fazer?', [
      { label: 'Defender Pinhal', desc: 'Enfrente o ataque. A vila não esquecerá.', action: () => {
        st.pinhal = 'defendendo';
        DL.Divine.notify('mercy');
        const foes = Tr.spawnAround(W, 6, 1, false);
        W.quest = { type: 'pinhal', foes, npc: n };
        W.banner = { title: 'DEFENDA PINHAL', sub: 'Derrote os saqueadores', t: 2.6, col: '#7affb0' };
      } },
      { label: 'Pegar o ouro e seguir', desc: 'Lucro imediato. Pinhal terá que se virar sozinha.', action: () => {
        st.pinhal = 'abandonada';
        W.dropGold(W.player.cx, W.player.cy - 20, 400);
        DL.Divine.notify('cruel');
        const i = W.level.npcs.indexOf(n); if (i >= 0) W.level.npcs.splice(i, 1);
        DL.Save.autosave('Escolha feita');
      } },
    ], { name: 'Mira de Pinhal', npc: 'aldea_ferida' }));
  };
  Q.talkGrik = function (W, n) {
    G().dialog([
      { name: 'Grik', text: 'N-não me mate! Eu só obedecia Gorlak! Agora que ele caiu, os outros me acorrentaram aqui.', npc: 'goblin_chefe' },
      { name: 'Grik', text: 'Eu conheço os túneis de Eldoria. Todos os segredos. Me solta e eu te ajudo, juro!', npc: 'goblin_chefe' },
    ], () => G().choice('O destino de Grik', [
      { label: 'Poupar Grik', desc: 'Ele promete revelar os segredos das regiões futuras.', action: () => {
        story().grik = 'poupado';
        DL.Divine.notify('mercy');
        G().dialog([{ name: 'Grik', text: 'Você não vai se arrepender! Vou desenhar os segredos no seu mapa, mais adiante!', npc: 'goblin_chefe' }]);
        const i = W.level.npcs.indexOf(n); if (i >= 0) W.level.npcs.splice(i, 1);
        DL.Save.autosave('Escolha feita');
      } },
      { label: 'Executar Grik', desc: 'Um saqueador a menos. Recompensa em experiência.', action: () => {
        story().grik = 'executado';
        DL.Divine.notify('cruel');
        W.giveXP(400);
        FX.burst(n.x, n.y - 10, { n: 20, colors: ['#a01828', '#ffffff'], spd: 100, life: 0.5, size: 2 });
        A('execute');
        const i = W.level.npcs.indexOf(n); if (i >= 0) W.level.npcs.splice(i, 1);
        DL.Save.autosave('Escolha feita');
      } },
    ], { name: 'Grik', npc: 'goblin_chefe' }));
  };
  /** Evento: viajante pede ajuda com uma tarefa rápida na região. */
  const TRAVELERS = [
    { name: 'Peregrina Ilsa', look: 'aldea', ask: 'Bandidos me cercaram na trilha e levaram meu amuleto. Derrote-os e ele é seu, só quero voltar para casa!', kind: 'bandidos', n: 3 },
    { name: 'Caçador Doran', look: 'ferreiro', ask: 'Uma fera feroz está rondando o acampamento. Abata o campeão da matilha e eu pago bem.', kind: 'campeao', n: 1 },
    { name: 'Erudito Velan', look: 'anciao', ask: 'Estou estudando as criaturas desta região. Derrote 8 delas rapidamente e me conte como lutam!', kind: 'abates', n: 8 },
  ];
  Q.travelerEvent = function (W) {
    const pos = Ev.groundAhead(W);
    if (!pos) return;
    const Tv = TRAVELERS[(DL.profile.eventsSeen || 0) % TRAVELERS.length];
    const npc = { key: Tv.look, x: pos.x, y: pos.y, face: -W.player.face };
    W.level.npcs.push(npc);
    const ev = (W.event = { type: 'viajante', t: 90, npc, quest: null });
    npc.onTalk = (W2) => {
      const q = ev.quest;
      if (q && q.prog >= q.n) {
        const it = DL.makeItem({ lvl: W2.R.lvl[1] + 1, rarity: Math.max(2, DL.rollRarity(1.2)), cls: DL.profile.active });
        DL.Prog.addItem(it);
        DL.profile.gold += 80 + W2.R.id * 30;
        A('fanfare');
        G().dialog([{ name: Tv.name, text: 'Obrigado, herói! Que os deuses guiem seus passos.', npc: Tv.look }, { name: 'Recompensa', text: it.name + ' e ' + (80 + W2.R.id * 30) + ' ouro', col: '#ffd23f' }]);
        if (DL.Divine) DL.Divine.notify('save');
        ev.t = 0;
        return;
      }
      if (q) return G().dialog([{ name: Tv.name, text: 'Ainda falta: ' + q.prog + '/' + q.n + '. Corra, não tenho muito tempo!', npc: Tv.look }]);
      G().dialog([{ name: Tv.name, text: Tv.ask, npc: Tv.look }], () => G().choice('Ajudar ' + Tv.name + '?', [
        { label: 'Ajudar', desc: 'Missão rápida com recompensa.', action: () => {
          ev.t = 75;
          const nq = (ev.quest = { text: Tv.name + ': ' + (Tv.kind === 'bandidos' ? 'derrote os bandidos' : Tv.kind === 'campeao' ? 'abata o campeão' : 'derrote 8 criaturas'), n: Tv.n, prog: 0, kind: Tv.kind, foes: [] });
          if (Tv.kind === 'bandidos') nq.foes = Tr.spawnAround(W2, 3, 1, false);
          if (Tv.kind === 'campeao') nq.foes = Tr.spawnAround(W2, 1, 2, true);
          W2.quest = Object.assign(nq, { type: 'viajante' });
        } },
        { label: 'Seguir viagem', action: () => { ev.t = 2; if (DL.Divine) DL.Divine.notify('cruel', 0.5); } },
      ], { name: Tv.name, npc: Tv.look }));
    };
    DL.UI.toast(Tv.name + ' precisa de ajuda por perto!', '#c0a040');
  };
  Q.update = function (W, dt) {
    const q = W.quest, st = story();
    if (q && q.type === 'pinhal' && q.foes.every((e) => e.dead)) {
      W.quest = null;
      st.pinhal = 'salva';
      const it = DL.makeItem({ lvl: W.R.lvl[1], rarity: 3, type: 'anel', cls: DL.profile.active });
      DL.Prog.addItem(it);
      G().dialog([{ name: 'Mira de Pinhal', text: 'Você salvou Pinhal! Tome, era o anel do meu pai. E saiba: Pinhal sempre vai ajudar você.', npc: 'aldea_ferida' }, { name: 'Recompensa', text: it.name + ' · Pinhal enviará suprimentos nas próximas regiões.', col: '#7affb0' }]);
      const i = W.level.npcs.indexOf(q.npc); if (i >= 0) W.level.npcs.splice(i, 1);
      if (DL.Divine) DL.Divine.notify('save');
      DL.Save.autosave('Pinhal salva');
    }
    if (q && q.type === 'viajante') {
      if (!W.event || W.event.type !== 'viajante') W.quest = null;
      else if (q.foes.length) q.prog = q.foes.filter((e) => e.dead).length;
    }
    // missão de Kael: tesouro e segredos são verificados continuamente
    const kq = st.kaelQ;
    if (kq && kq.active && kq.region === W.R.id) {
      if (kq.evt === 'relic' && W.rec.secret) kq.prog = 1;
      if (kq.evt === 'secret') kq.prog = Math.min(kq.n, (W.rec.found || []).filter((f) => f[0] === 'o').length);
    }
  };
  Q.onKill = function (W, e) {
    if (W.quest && W.quest.type === 'viajante' && W.quest.kind === 'abates') W.quest.prog = Math.min(W.quest.n, W.quest.prog + 1);
    const kq = story().kaelQ;
    if (kq && kq.active && kq.region === W.R.id) {
      if (kq.evt === 'kill') kq.prog = Math.min(kq.n, kq.prog + 1);
      if (kq.evt === 'elite' && e.elite) kq.prog = Math.min(kq.n, kq.prog + 1);
    }
  };
  /** Missões extras exibidas no HUD. */
  Q.list = function (W, q) {
    const kq = story().kaelQ;
    if (kq && kq.active) q.push({ text: 'Kael: ' + kq.text, prog: kq.prog + '/' + kq.n, done: kq.prog >= kq.n && kq.region === W.R.id });
    if (W.quest && W.quest.type === 'viajante') q.push({ text: W.quest.text, prog: W.quest.prog + '/' + W.quest.n, done: W.quest.prog >= W.quest.n });
    if (W.quest && W.quest.type === 'pinhal') q.push({ text: 'Defenda Pinhal', prog: W.quest.foes.filter((e) => e.dead).length + '/' + W.quest.foes.length, main: true });
    if (W.R.id === 2 && !story().pinhal) q.push({ text: 'Ajude a moradora ferida (opcional)', done: false });
  };
})();
