/*
 * Teste automatizado (sem navegador): carrega todos os scripts do jogo com um
 * canvas/DOM simulado e executa uma partida acelerada em cada região e contra
 * cada chefe, com comandos aleatórios, além de desenhar mundo, HUD e menus.
 * Falha se qualquer parte lançar erro.
 *
 *   node tests/smoke.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');

// ---- DOM/canvas mínimos ------------------------------------------------------
function makeCtx(canvas) {
  const grad = () => ({ addColorStop() {} });
  const img = (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
  const base = {
    canvas,
    getImageData: (x, y, w, h) => img(w, h),
    createImageData: (w, h) => img(w, h),
    measureText: (s) => ({ width: String(s).length * 8 }),
    createLinearGradient: grad,
    createRadialGradient: grad,
    createPattern: () => ({}),
  };
  return new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'string') return (t[k] = function () {});
      return undefined;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function makeCanvas() {
  const c = { width: 300, height: 150, style: {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
  const ctx = makeCtx(c);
  c.getContext = () => ctx;
  c.toBlob = () => {};
  return c;
}
const store = {};
Object.assign(globalThis, {
  window: globalThis,
  document: {
    createElement: () => makeCanvas(),
    getElementById: () => null,
    fonts: { load: () => Promise.resolve() },
    documentElement: { requestFullscreen: () => Promise.resolve() },
    addEventListener() {},
  },
  location: { search: '', protocol: 'file:', host: '' },
  localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
  addEventListener() {},
  requestAnimationFrame() {},
  devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
});
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [] }, configurable: true, writable: true });
if (!globalThis.performance) globalThis.performance = { now: () => Date.now() };

// ---- carrega os scripts na ordem do index.html ----------------------------------
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
assert(scripts.length > 20, 'scripts não encontrados no index.html');
for (const s of scripts) vm.runInThisContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), { filename: s });

const DL = globalThis.DL;
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

console.log('Dragon\'s Legacy — teste automatizado');

test('gera sprites de heróis, cenário e ícones', () => {
  DL.Sprites.buildAll();
  for (const id of DL.HERO_ORDER) assert(DL.Sprites.heroes[id].poses.idle.length > 0);
  assert(DL.Sprites.icons.pocao_vida);
});

test('cria perfil, salva e carrega', () => {
  DL.Save.loadSettings();
  DL.profile = DL.Prog.newProfile('cavaleiro');
  assert(DL.Save.write());
  const p = DL.Save.load();
  assert.strictEqual(p.active, 'cavaleiro');
  assert.strictEqual(p.heroes.cavaleiro.lvl, 1);
});

test('progressão: XP, atributos, habilidades e equipamento', () => {
  const h = DL.Prog.hero();
  const lv = DL.Prog.addXP(DL.Prog.xpNext(1) + DL.Prog.xpNext(2) + 5);
  assert(lv >= 2 && h.lvl >= 3);
  assert(DL.Prog.addAttr('cavaleiro', 'for'));
  assert(DL.Prog.learn('cavaleiro', 'a1'));
  const it = DL.makeItem({ lvl: 3, rarity: 3, type: 'armadura' });
  DL.Prog.addItem(it);
  assert(DL.Prog.equip('cavaleiro', it));
  assert.strictEqual(DL.Prog.hero().equip.armadura, it);
});

// Desliga a interface real durante a simulação
const G = DL.Game;
G.dialog = (l, cb) => { if (cb) cb(); };
G.pushOverlay = () => ({});
G.confirm = () => {};
G.enterBoss = () => {};
G.toWorldMap = () => {};
G.gameOver = () => {};
G.startEnding = () => {};
G.openShrine = () => {};
DL.UI.ctx = makeCanvas().getContext('2d');

for (const R of DL.REGIONS) DL.profile.regions[R.id].unlocked = true;
for (const el of DL.ELEMENTS) DL.Prog.purifyCrystal(el);
for (const id of DL.HERO_ORDER) DL.Prog.unlockHero(id);

const I = DL.Input;
const ACTS = ['left', 'right', 'jump', 'attack', 'heavy', 'dodge', 'block', 'special', 'ultimate', 'spell', 'combo', 'elemNext', 'potion', 'interact'];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const ctx = makeCanvas().getContext('2d');

for (const R of DL.REGIONS) {
  for (const mode of ['field', 'boss']) {
    test(`região ${R.id} (${R.name}) — ${mode === 'field' ? 'exploração' : 'chefe ' + DL.BOSSES[R.boss].name}`, () => {
      DL.profile.active = DL.HERO_ORDER[(R.id + (mode === 'boss' ? 3 : 0)) % 6];
      const h = DL.Prog.hero();
      h.lvl = Math.max(h.lvl, R.lvl[1]);
      const W = new DL.World(R.id, mode, {});
      G.world = W;
      G.screenName = 'play';
      W.cutscene = false;
      if (W.boss) W.boss.intro = false;
      const p = W.player;
      for (let f = 0; f < 900; f++) {
        for (const a of ACTS) { I.prev[a] = I.cur[a]; I.cur[a] = a === 'right' ? f % 200 < 150 : rnd() < 0.08; }
        if (f % 300 === 0) { p.hp = p.st.maxHp; p.mp = p.st.maxMp; p.ult = 100; p.dead = false; p.state = 'normal'; }
        if (W.boss && f === 300) W.boss.hp = W.boss.maxHp * 0.5;
        if (W.boss && f === 600) W.boss.hp = W.boss.maxHp * 0.2;
        W.update(1 / 60);
        if (f % 30 === 0) { W.render(ctx); DL.HUD.draw(W, 1 / 60); }
      }
      assert(Number.isFinite(p.x) && Number.isFinite(p.y), 'posição inválida do herói');
    });
  }
}

test('co-op: convidados entram, lutam, caem e renascem', () => {
  DL.profile.active = 'cavaleiro';
  const W = new DL.World(2, 'field', {});
  G.world = W;
  const mk = () => ({ cur: {}, prev: {}, down(a) { return !!this.cur[a]; }, pressed(a) { return !!this.cur[a] && !this.prev[a]; }, released(a) { return !this.cur[a] && !!this.prev[a]; }, dirX() { return (this.cur.right ? 1 : 0) - (this.cur.left ? 1 : 0); } });
  const inps = [mk(), mk(), mk()];
  inps.forEach((inp, i) => W.addGuest(i + 1, DL.HERO_ORDER[i + 1], inp, 'Jogador ' + (i + 2), '#4aa3ff'));
  assert.strictEqual(W.allPlayers().length, 4);
  for (let f = 0; f < 600; f++) {
    for (const inp of inps) { inp.prev = inp.cur; inp.cur = { right: f % 100 < 80, attack: rnd() < 0.1, spell: rnd() < 0.03, jump: rnd() < 0.05 }; }
    if (f === 100) W.guests[0].die(W);
    W.update(1 / 60);
    if (f % 30 === 0) { W.render(ctx); DL.HUD.draw(W, 1 / 60); }
  }
  assert(!W.guests[0].dead, 'o convidado caído deveria ter renascido');
  W.removeGuest(2);
  assert.strictEqual(W.guests.length, 2);
});

test('telas e menus desenham sem erro', () => {
  G.screenName = 'title';
  for (const s of ['title', 'gallery', 'heroselect', 'worldmap', 'credits']) {
    const sc = DL.Screens[s];
    if (sc.enter) sc.enter();
    sc.draw(1 / 60);
  }
  for (const s of ['intro', 'ending']) { DL.Screens[s].enter(); DL.Screens[s].draw(1 / 60); }
  for (const name of ['pause', 'settings', 'shrine', 'shop', 'mapmenu', 'gameover', 'coop', 'coopjoin']) {
    const ov = Object.create(DL.Overlays[name]);
    ov.enter({});
    ov.draw(1 / 60);
  }
  for (let tab = 0; tab < 5; tab++) { const ov = Object.create(DL.Overlays.heromenu); ov.enter({ tab }); ov.draw(1 / 60); }
  const d = Object.create(DL.Overlays.dialog);
  d.enter({ lines: [{ name: 'Teste', text: 'Olá', npc: 'anciao' }] });
  d.draw(1 / 60);
});

console.log(`\n${passed} testes passaram.`);
