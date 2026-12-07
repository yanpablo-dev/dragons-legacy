/* =========================================================================
 * Rede: co-op em rede local (até 4 jogadores) via servidor.py.
 *
 * Anfitrião: roda o jogo de verdade. Cada convidado vira um herói extra no
 *   mundo, controlado pelos comandos que chegam pela rede. A tela do
 *   anfitrião (com a câmera seguindo o grupo) é enviada aos convidados em
 *   JPEG ~20 quadros/s, junto com os eventos de som e música.
 * Convidado: envia teclado/controle e mostra a imagem recebida.
 * ========================================================================= */
(function () {
  const U = DL.U, I = DL.Input, UI = DL.UI;
  const Net = (DL.Net = { role: null, ws: null, guests: {}, status: '', ips: [], port: 0 });
  const G = () => DL.Game;
  const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'heavy', 'dodge', 'block', 'special', 'ultimate', 'spell', 'combo', 'elemPrev', 'elemNext', 'interact', 'potion', 'mpotion', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6'];
  const COLORS = ['#7affb0', '#4aa3ff', '#ffb04a', '#ff6aff'];

  Net.available = () => location.protocol === 'http:' || location.protocol === 'https:';
  Net.isGuest = false;
  Net.count = () => Object.keys(Net.guests).length;

  /** Entrada remota com a mesma interface de DL.Input (down/pressed/released/dirX). */
  class RemoteInput {
    constructor() { this.cur = {}; this.prev = {}; this.latest = 0; this.taps = 0; }
    receive(mask, taps) { this.latest = mask; this.taps |= taps; }
    step() {
      this.prev = this.cur;
      const m = this.latest | this.taps;
      this.taps = 0;
      const c = {};
      ACTIONS.forEach((a, i) => { if (m & (1 << i)) c[a] = true; });
      this.cur = c;
    }
    down(a) { return !!this.cur[a]; }
    pressed(a) { return !!this.cur[a] && !this.prev[a]; }
    released(a) { return !this.cur[a] && !!this.prev[a]; }
    dirX() { return (this.cur.right ? 1 : 0) - (this.cur.left ? 1 : 0); }
  }

  function connect(onOpen) {
    if (Net.ws) try { Net.ws.close(); } catch (e) { /* ignora */ }
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.binaryType = 'arraybuffer';
    Net.ws = ws;
    ws.onopen = onOpen;
    ws.onmessage = (e) => (typeof e.data === 'string' ? onMessage(JSON.parse(e.data)) : onFrame(e.data));
    ws.onclose = () => {
      if (Net.ws !== ws) return;
      const was = Net.role;
      Net.ws = null;
      if (was === 'host') { UI.toast('Co-op encerrado: conexão com o servidor perdida', '#ff6a6a'); Net.stopHost(); }
      if (was === 'guest') { Net.status = 'Conexão perdida com o servidor.'; Net.lost = true; }
    };
    ws.onerror = () => { Net.status = 'Não foi possível conectar ao servidor do jogo.'; };
  }
  const send = (o) => { if (Net.ws && Net.ws.readyState === 1) Net.ws.send(JSON.stringify(o)); };

  // ==================================================================
  //  Anfitrião
  // ==================================================================
  Net.host = function () {
    if (!Net.available()) return UI.toast('Abra o jogo pelo servidor (Jogar.bat) para usar o co-op', '#ff6a6a');
    Net.role = 'host';
    Net.guests = {};
    connect(() => send({ t: 'host' }));
    hookAudio();
  };
  Net.stopHost = function () {
    const W = G().world;
    if (W) for (const id in Net.guests) W.removeGuest(+id);
    Net.guests = {};
    Net.role = null;
    if (Net.ws) { const ws = Net.ws; Net.ws = null; ws.close(); }
  };
  /** Chamado pelo construtor do mundo: recoloca os convidados na nova fase. */
  Net.attach = function (W) {
    if (Net.role !== 'host') return;
    for (const id in Net.guests) {
      const g = Net.guests[id];
      W.addGuest(+id, pickHero(g.hero, +id), g.inp, g.name, g.color);
    }
  };
  function pickHero(want, id) {
    const ok = DL.profile ? DL.Prog.unlockedHeroes() : DL.HERO_ORDER;
    if (ok.includes(want)) return want;
    const free = ok.filter((h) => h !== (DL.profile && DL.profile.active));
    return free[(id - 1) % Math.max(1, free.length)] || ok[0];
  }

  // som e música do anfitrião também tocam nos convidados
  let evq = [];
  let hooked = false;
  function hookAudio() {
    if (hooked) return;
    hooked = true;
    const sfx = DL.Audio.sfx, music = DL.Audio.music;
    DL.Audio.sfx = function (n, v) { if (Net.role === 'host' && evq.length < 16) evq.push([n, v === undefined ? 1 : v]); return sfx.apply(this, arguments); };
    DL.Audio.music = function (n) { if (Net.role === 'host') send({ t: 'music', n }); return music.apply(this, arguments); };
  }

  // envio da tela
  let stream = null, sctx = null, busy = false, frameT = 0;
  function sendFrame() {
    if (busy || !Net.ws || Net.ws.readyState !== 1 || Net.ws.bufferedAmount > 400000) return;
    const v = G().view, src = G().canvas;
    if (!v || !src) return;
    if (!stream) { stream = document.createElement('canvas'); stream.width = 960; stream.height = 540; sctx = stream.getContext('2d'); }
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(src, v.ox, v.oy, DL.UIW * v.scale, DL.UIH * v.scale, 0, 0, 960, 540);
    busy = true;
    stream.toBlob((b) => {
      if (!b) { busy = false; return; }
      b.arrayBuffer().then((buf) => { if (Net.ws && Net.ws.readyState === 1) Net.ws.send(buf); busy = false; });
    }, 'image/jpeg', 0.62);
  }

  // ==================================================================
  //  Convidado
  // ==================================================================
  Net.join = function (hero) {
    if (!Net.available()) return UI.toast('Abra o endereço do anfitrião no navegador (http://IP:3300)', '#ff6a6a');
    Net.role = 'guest';
    Net.isGuest = true;
    Net.lost = false;
    Net.frame = null;
    Net.status = 'Conectando...';
    Net.wantHero = hero;
    hookAudio();
    G().setScreen('guest');
    connect(() => send({ t: 'join', name: 'Jogador', hero }));
  };
  Net.leave = function () {
    Net.role = null; Net.isGuest = false;
    if (Net.ws) { const ws = Net.ws; Net.ws = null; ws.close(); }
    Net.frame = null;
    G().setScreen('title');
  };
  let lastMask = -1, sendT = 0, tapAcc = 0;
  function guestInput(dt) {
    let mask = 0;
    ACTIONS.forEach((a, i) => { if (I.down(a)) mask |= 1 << i; if (I.pressed(a)) tapAcc |= 1 << i; });
    sendT -= dt;
    if (mask !== lastMask || tapAcc || sendT <= 0) {
      send({ t: 'in', m: mask, p: tapAcc });
      lastMask = mask; tapAcc = 0; sendT = 0.25;
    }
  }
  function onFrame(buf) {
    if (Net.role !== 'guest') return;
    createImageBitmap(new Blob([buf], { type: 'image/jpeg' })).then((bmp) => {
      if (Net.frame && Net.frame.close) Net.frame.close();
      Net.frame = bmp;
      Net.frameAt = performance.now();
    }).catch(() => {});
  }

  // ==================================================================
  //  Mensagens
  // ==================================================================
  function onMessage(m) {
    switch (m.t) {
      case 'hosted':
        Net.ips = m.ips || []; Net.port = m.port;
        UI.toast('Partida aberta! Amigos: abram ' + Net.address(), '#7affb0');
        break;
      case 'err':
        UI.toast(m.msg, '#ff6a6a');
        if (Net.role === 'host') Net.stopHost();
        else Net.status = m.msg;
        break;
      case 'join': { // (anfitrião) chegou um convidado
        const n = Net.count();
        const g = { id: m.id, name: m.name === 'Jogador' ? 'Jogador ' + (m.id + 1) : m.name, hero: m.hero, inp: new RemoteInput(), color: COLORS[(n + 1) % 4] };
        Net.guests[m.id] = g;
        const W = G().world;
        if (W) W.addGuest(m.id, pickHero(m.hero, m.id), g.inp, g.name, g.color);
        DL.Audio.sfx('portal');
        UI.toast(g.name + ' entrou na partida!', g.color);
        break;
      }
      case 'leave': {
        const g = Net.guests[m.id];
        delete Net.guests[m.id];
        if (G().world) G().world.removeGuest(m.id);
        if (g) UI.toast(g.name + ' saiu da partida', '#ffb04a');
        break;
      }
      case 'in': { const g = Net.guests[m.id]; if (g) g.inp.receive(m.m | 0, m.p | 0); break; }
      // ---- convidado ----
      case 'joined': Net.myId = m.id; Net.status = m.host ? 'Conectado! Aguardando a imagem do anfitrião...' : 'Conectado. Aguardando o anfitrião abrir a partida...'; break;
      case 'hostup': Net.status = 'Anfitrião conectado!'; break;
      case 'hostdown': Net.status = 'O anfitrião saiu. Aguardando ele voltar...'; Net.frame = null; break;
      case 'ev': if (m.a) for (const [n, v] of m.a) DL.Audio.sfx(n, v); break;
      case 'music': DL.Audio.music(m.n); break;
    }
  }

  Net.address = () => (Net.ips.length ? 'http://' + Net.ips[0] + ':' + Net.port : 'http://<IP deste PC>:' + (Net.port || location.port));

  // ==================================================================
  //  Laço (chamado pelo main antes de atualizar o mundo)
  // ==================================================================
  Net.update = function (dt) {
    if (Net.role === 'host') {
      for (const id in Net.guests) Net.guests[id].inp.step();
      frameT -= dt;
      if (frameT <= 0 && Net.count() > 0) { frameT = 1 / 20; sendFrame(); }
      if (evq.length) { send({ t: 'ev', a: evq }); evq = []; }
    } else if (Net.role === 'guest') guestInput(dt);
  };
  /** Indicador de co-op na tela do anfitrião (aparece também para os convidados). */
  Net.drawUI = function () {
    if (Net.role !== 'host') return;
    const n = Net.count();
    const txt = 'CO-OP · ' + (n + 1) + ' jogador' + (n ? 'es' : '') + ' · ' + Net.address();
    const w = UI.measure(txt, 13, '700', UI.FONT_B) + 24;
    UI.ctx.fillStyle = 'rgba(10,6,12,0.7)';
    UI.ctx.fillRect(640 - w / 2, 4, w, 22);
    UI.text(txt, 640, 15, { size: 13, align: 'center', fam: UI.FONT_B, col: '#7affb0' });
  };
  Net.init = function () {
    if (/[?&]join\b/.test(location.search) && Net.available()) setTimeout(() => G().pushOverlay('coopjoin'), 50);
  };

  // ==================================================================
  //  Telas de co-op
  // ==================================================================
  DL.Screens.guest = {
    enter() { I.combat = false; },
    update() {
      if (I.pressed('pause')) { I.consumeAll(); G().confirm('Sair da partida do amigo?', () => Net.leave()); }
      if (Net.lost && I.pressed('confirm')) { I.consumeAll(); Net.leave(); }
    },
    draw() {
      const c = UI.ctx;
      if (Net.frame) {
        c.imageSmoothingEnabled = true;
        c.drawImage(Net.frame, 0, 0, 1280, 720);
        if (performance.now() - Net.frameAt > 2500) UI.text('Imagem do anfitrião pausada...', 640, 360, { size: 22, align: 'center' });
        UI.text('Convidado · Esc para sair', 1270, 712, { size: 12, align: 'right', fam: UI.FONT_B, col: '#c8b8a0' });
        return;
      }
      c.fillStyle = '#0a0610'; c.fillRect(0, 0, 1280, 720);
      UI.drawEmbers(1 / 60);
      UI.text('CO-OP', 640, 250, { size: 54, align: 'center', col: UI.GOLD });
      UI.text(Net.status, 640, 330, { size: 22, align: 'center', fam: UI.FONT_B });
      UI.text('Você joga com seu teclado ou controle. A tela mostra a partida do anfitrião.', 640, 380, { size: 16, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
      UI.text(Net.lost ? '[Enter] voltar ao título' : '[Esc] sair', 640, 440, { size: 16, align: 'center', fam: UI.FONT_B, col: '#8a7a6a' });
    },
  };

  /** Menu "Multijogador" da tela de título. */
  DL.Overlays.coop = {
    enter() {
      const ok = Net.available();
      this.menu = new UI.ListMenu([
        { label: Net.role === 'host' ? 'Fechar a partida' : 'Hospedar partida', disabled: !ok, desc: Net.role === 'host' ? 'Desconecta os amigos.' : 'Abre a partida; depois escolha Continuar ou Novo Jogo.', action: () => { if (Net.role === 'host') Net.stopHost(); else Net.host(); G().popOverlay(this); } },
        { label: 'Entrar na partida do amigo', disabled: !ok, desc: 'Escolha seu herói e jogue na tela do anfitrião.', action: () => { G().popOverlay(this); G().pushOverlay('coopjoin'); } },
        { label: 'Voltar', action: () => G().popOverlay(this) },
      ], { x: 640, y: 330, w: 460, h: 50, gap: 12, onBack: () => G().popOverlay(this) });
    },
    update() { this.menu.update(); },
    draw() {
      UI.ctx.fillStyle = 'rgba(6,3,8,0.7)'; UI.ctx.fillRect(0, 0, 1280, 720);
      UI.panel(330, 170, 620, 420, { title: 'Multijogador (rede local)' });
      if (Net.available()) {
        UI.para('Até 4 jogadores na mesma rede. Um PC hospeda (roda o servidor) e os outros abrem o endereço dele no navegador.', 370, 206, 540, { size: 16, align: 'left', col: '#d8c8a8' });
      } else {
        UI.para('O co-op precisa do servidor: abra o jogo pelo Jogar.bat (servidor.py) em vez de abrir o index.html direto.', 370, 206, 540, { size: 16, col: '#ff9a7a' });
      }
      this.menu.draw();
    },
  };
  /** Convidado escolhe o herói. */
  DL.Overlays.coopjoin = {
    enter() { this.sel = 0; },
    update() {
      const n = DL.HERO_ORDER.length;
      if (I.pressed('left') || I.pressed('up')) { this.sel = (this.sel + n - 1) % n; DL.Audio.sfx('menu'); }
      if (I.pressed('right') || I.pressed('down')) { this.sel = (this.sel + 1) % n; DL.Audio.sfx('menu'); }
      if (I.mouse.moved || I.mouse.clicked) DL.HERO_ORDER.forEach((id, i) => { if (UI.hit(100 + i * 184, 260, 160, 220)) { if (I.mouse.clicked && this.sel === i) this.go = true; this.sel = i; } });
      if (I.pressed('confirm') || this.go) { this.go = false; I.consumeAll(); DL.Audio.sfx('select'); G().popOverlay(this); Net.join(DL.HERO_ORDER[this.sel]); return; }
      if (I.pressed('back')) { I.consumeAll(); DL.Audio.sfx('back'); G().popOverlay(this); }
    },
    draw() {
      const c = UI.ctx;
      c.fillStyle = 'rgba(6,3,8,0.85)'; c.fillRect(0, 0, 1280, 720);
      UI.text('Entrar na partida — escolha seu herói', 640, 190, { size: 34, align: 'center', col: UI.GOLD });
      DL.HERO_ORDER.forEach((id, i) => {
        const x = 100 + i * 184, sel = i === this.sel, set = DL.Sprites.heroes[id];
        c.fillStyle = sel ? '#3a2030' : '#1a1420'; c.fillRect(x, 260, 160, 220);
        c.strokeStyle = sel ? '#fff4d0' : UI.GOLD2; c.lineWidth = sel ? 3 : 2; c.strokeRect(x, 260, 160, 220);
        c.imageSmoothingEnabled = false;
        const fr = DL.Sprites.heroFrame(id, sel ? 'run' : 'idle', UI.t, 9);
        c.drawImage(fr, x + 80 - set.ax * 3.4, 440 - set.ay * 3.4, fr.width * 3.4, fr.height * 3.4);
        UI.text(DL.HEROES[id].name, x + 80, 462, { size: 14, align: 'center', col: sel ? '#fff4d0' : UI.GOLD, maxW: 150 });
      });
      UI.text('Se o herói ainda não foi liberado na campanha do anfitrião, você recebe outro herói do grupo.', 640, 530, { size: 15, align: 'center', fam: UI.FONT_B, col: '#c8b8a0' });
      UI.text(`[${I.label('confirm')}] Entrar   [${I.label('back')}] Voltar`, 640, 570, { size: 16, align: 'center', fam: UI.FONT_B, col: '#d8c8a8' });
    },
  };
})();
