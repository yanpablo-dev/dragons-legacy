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

test('salvamento que falha avisa o jogador em vez de dizer "salvo"', () => {
  const orig = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  try {
    assert.strictEqual(DL.Save.autosave('Progresso salvo'), false);
    assert.strictEqual(DL.Save.autoFail, true);
    assert.match(DL.Save.autoMsg, /Não foi possível salvar/);
  } finally { localStorage.setItem = orig; }
  assert(DL.Save.write());
  assert.strictEqual(DL.Save.autoFail, false);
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

// ---- sistemas da expansão -------------------------------------------------------------
G.choice = (t, opts) => { const o = opts.find((x) => !x.disabled); if (o) o.action(); };
G.fade = (fn) => fn();
G.enterRegion = () => {};
G.setScreen = () => {};
const sim = (W, frames, acts) => {
  const p = W.player;
  for (let f = 0; f < frames; f++) {
    for (const a of acts) { I.prev[a] = I.cur[a]; I.cur[a] = rnd() < (a === 'right' ? 0.6 : 0.1); }
    if (f % 200 === 0) { p.hp = p.st.maxHp; p.mp = p.st.maxMp; p.dead = false; p.state = 'normal'; p.divE = 100; }
    W.update(1 / 60);
    if (f % 40 === 0) { W.render(ctx); DL.HUD.draw(W, 1 / 60); }
  }
  assert(Number.isFinite(p.x) && Number.isFinite(p.y), 'posição inválida');
};
const ACTS2 = ACTS.concat(['divine']);

test('panteão: cada deus concede poder, Ascensão, árvore e provações', () => {
  for (const gid of DL.GOD_ORDER) {
    DL.profile.divine = null;
    DL.Divine.choose(gid);
    assert.strictEqual(DL.Divine.godId(), gid);
    const s = DL.Divine.state();
    s.rank = 3; s.points = 20;
    for (const path of DL.DIVINE_TREE) for (const tier of path.tiers || path.nodes || []) for (const n of [].concat(tier)) { const id = n.id || n; if (!DL.Divine.cantLearn(id)) DL.Divine.learn(id); }
    DL.profile.active = DL.HERO_ORDER[DL.GOD_ORDER.indexOf(gid) % 6];
    const W = new DL.World(3, 'field', {});
    G.world = W; W.cutscene = false;
    const p = W.player;
    p.divE = 100;
    DL.Divine.ascend(W, p);
    sim(W, 360, ACTS2);
    for (let i = 0; i < 3; i++) { p.divE = 100; DL.Divine.tryPower(W, p); W.update(1 / 60); }
    assert.strictEqual(DL.GODS[gid].powers.length, 5, '5 poderes para ' + gid);
    for (let slot = 0; slot < 5; slot++) {
      for (let rep = 0; rep < 2; rep++) { p.divE = 100; p.hp = p.st.maxHp; p.dead = false; p.state = 'normal'; DL.Divine.castSlot(W, p, DL.Divine.god(), slot, 1, rep === 1); }
      for (let f = 0; f < 90; f++) { W.update(1 / 60); if (f % 30 === 0) { W.render(ctx); DL.HUD.draw(W, 1 / 60); } }
    }
    // seleção pelo comando: ↑, ↓, no ar e bloqueando
    const inpBk = Object.assign({}, I.cur);
    for (const [k, want] of [['up', 1], ['down', 2], ['block', 4]]) { for (const a of ACTS2.concat(['up', 'down'])) I.cur[a] = false; I.cur[k] = true; assert.strictEqual(DL.Divine.pickSlot(p), want); }
    Object.assign(I.cur, inpBk);
    for (const a of ['up', 'down', 'block']) I.cur[a] = false;
    const it = DL.makeDivineItem(gid, 20);
    assert(it && it.rarity === 5 && it.divine === gid, 'item divino de ' + gid);
    DL.Divine.notify('kill', 5); DL.Divine.notify('boss'); DL.Divine.addFavor(500);
    const before = s.rank;
    DL.Divine.completeTrial(s.trials ? s.trials.length : 0);
    assert(s.rank >= before);
  }
});

test('equipamentos: raridades, melhoria, desmonte e fabricação', () => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) seen.add(DL.makeItem({ lvl: 30, rarity: DL.rollRarity(3) }).rarity);
  assert(seen.size >= 4, 'raridades variadas');
  const it = DL.makeItem({ lvl: 10, rarity: 4, type: 'arma', cls: 'cavaleiro' });
  const atk0 = JSON.stringify(it.stats);
  for (let i = 0; i < 3; i++) DL.upgradeItem(it);
  assert.strictEqual(it.up, 3);
  assert.notStrictEqual(JSON.stringify(it.stats), atk0);
  assert(DL.salvageValue(it).frag > 0);
  assert(DL.RECIPES.length >= 3);
  assert(DL.itemLabel(it).includes('+3'));
});

test('exploração: locais, barreiras, interiores, portal e chefes secretos', () => {
  DL.Divine.state().rank = 3;
  for (const R of DL.REGIONS) {
    DL.profile.regions[R.id].done = true;
    const W = new DL.World(R.id, 'field', {});
    G.world = W; W.cutscene = false;
    assert(Array.isArray(W.sites));
    for (const site of W.sites) {
      DL.Explore.open(W, site);
      const W2 = new DL.World(R.id, 'secret', { site: Object.assign({}, site), returnX: site.x, hp: 1, mp: 1 });
      G.world = W2; W2.cutscene = false;
      if (W2.boss) W2.boss.intro = false;
      sim(W2, 300, ACTS2);
      if (W2.boss) {
        const b = W2.boss;
        DL.Combat.hitEnemy(W2, b, { dmg: 1e7, el: null, knock: 0 });
        for (let f = 0; f < 400; f++) W2.update(1 / 60);
        assert(b.dead, 'chefe secreto deveria morrer: ' + b.id + ' hp=' + b.hp + ' invuln=' + b.invuln + ' em=' + DL.Combat.elemMult(b, null));
        assert(DL.profile.secretBosses[b.id], 'chefe secreto registrado');
      }
      W2.update(1 / 60);
    }
    G.world = W;
    sim(W, 200, ACTS2);
  }
});

test('eventos aleatórios, provações e missões com escolhas', () => {
  DL.profile.story = {};
  for (const rid of [2, 4, 6]) {
    const W = new DL.World(rid, 'field', {});
    G.world = W; W.cutscene = false;
    for (const t of DL.Events.TYPES) { W.event = null; DL.Events.start(W, t); sim(W, 60, ACTS2); }
    for (const n of W.level.npcs.slice()) if (n.onTalk) n.onTalk(W, n);
    sim(W, 200, ACTS2);
    for (const k of Object.keys(DL.TRIAL_KINDS)) { W.trial = null; DL.Trials.start(W, 0, k); sim(W, 120, ACTS2); if (W.trial) DL.Trials.finish(W, true); }
  }
  assert(DL.profile.story.pinhal, 'escolha de Pinhal registrada');
  assert(DL.profile.story.grik, 'escolha de Grik registrada');
});

test('clima, dia e noite, vegetação e água', () => {
  const W = new DL.World(2, 'field', {});
  G.world = W; W.cutscene = false;
  for (const w of ['chuva', 'tempestade', 'neve', 'neblina', 'cinzas', 'limpo']) { DL.Env.setWeather(W, w, 30); sim(W, 90, ACTS2); }
  DL.Env.burn(W, W.player.cx, W.player.feet, 80);
  DL.Env.grow(W, W.player.cx, 60);
  DL.Env.splash(W, W.player.cx, W.player.cy);
  sim(W, 120, ACTS2);
  assert(DL.Env.darkness(W) >= 0);
  for (const q of [0, 1, 2]) { DL.FX.setQuality(q); sim(W, 30, ACTS2); }
});

test('IA: percepção, agarrão, investida, teias, emboscada e arqueiros', () => {
  const W = new DL.World(3, 'field', {});
  G.world = W; W.cutscene = false;
  const p = W.player, gy = p.feet;
  const troll = W.spawnEnemy('troll', p.cx + 20, gy, 10, false);
  troll.aggro = true; troll.spCd = 0; troll.state = 'chase';
  troll.sp = { kind: 'grab', t: 0.5 };
  W.update(1 / 60);
  const cic = W.spawnEnemy('ciclope', p.cx + 150, gy, 10, false);
  cic.aggro = true; cic.spCd = 0;
  W.spawnEnemy('aranha_gigante', p.cx - 100, gy, 10, false).aggro = true;
  W.spawnEnemy('arqueiro', p.cx + 120, gy, 10, false);
  const snake = W.spawnEnemy('serpente', p.cx - 40, gy, 10, false); snake.hidden = true;
  sim(W, 600, ACTS2);
  assert(DL.ENEMIES.arqueiro, 'arqueiro existe');
});

test('chefões: 3 fases, combos e justiça (herói parado sobrevive alguns segundos)', () => {
  const ngp0 = DL.profile.ngp; DL.profile.ngp = 0;
  const divine0 = DL.profile.divine; DL.profile.divine = null;
  const rows = [];
  for (const R of DL.REGIONS) {
    DL.profile.active = 'cavaleiro';
    const h = DL.Prog.hero();
    h.lvl = R.lvl[1];
    for (const sl in h.equip) h.equip[sl] = null;
    h.equip.arma = DL.makeItem({ lvl: R.lvl[1], rarity: 2, type: 'arma', cls: 'cavaleiro' });
    h.equip.armadura = DL.makeItem({ lvl: R.lvl[1], rarity: 2, type: 'armadura' });
    const W = new DL.World(R.id, 'boss', {});
    G.world = W; W.cutscene = false; W.boss.intro = false;
    const p = W.player, b = W.boss;
    assert(R.boss === 'maldrak' || b.D.phases.length >= 2, 'fase 3 em ' + R.boss);
    for (const a of ACTS2.concat(['up', 'down'])) I.cur[a] = false;
    let t = 0;
    while (!p.dead && t < 30) { p.hp = Math.max(p.hp, 1e-9); W.update(1 / 60); t += 1 / 60; if (p.hp <= 0 || p.dead) break; }
    rows.push(R.boss + ' ' + Math.round(W.stats.taken / p.st.maxHp * 100) + '% da vida em ' + t.toFixed(0) + 's');
    assert(t >= 6, 'chefe ' + R.boss + ' mata um herói parado em ' + t.toFixed(1) + 's (difícil demais)');
    // força a fase 3 e confere encadeamento sem erros
    b.hp = b.maxHp * 0.12;
    for (let f = 0; f < 600; f++) { p.hp = p.st.maxHp; p.dead = false; p.state = 'normal'; W.update(1 / 60); }
    assert(b.dead || b.phase >= (R.boss === 'maldrak' ? 3 : 3), 'fase final de ' + R.boss);
    assert(b.dead || b.enraged || R.boss === 'maldrak', 'fúria de ' + R.boss);
  }
  console.log('    dano sofrido parado: ' + rows.join(' · '));
  DL.profile.ngp = ngp0; DL.profile.divine = divine0;
});

test('teclas 1 a 5 lançam os poderes e o painel de ADM funciona', () => {
  DL.profile.divine = null;
  DL.Divine.choose('poseidon');
  DL.Divine.state().rank = 3;
  const W = new DL.World(3, 'field', {});
  G.world = W; W.cutscene = false;
  const p = W.player;
  for (let i = 0; i < 5; i++) {
    for (const a of Object.keys(I.cur)) I.cur[a] = false;
    for (const a of Object.keys(I.prev)) I.prev[a] = false;
    p.divE = 100; p.divCd = 0; p.state = 'normal'; p.dead = false;
    const before = p.divE;
    I.cur['d' + (i + 1)] = true;
    W.update(1 / 60);
    I.cur['d' + (i + 1)] = false;
    assert(p.divCds && p.divCds[i] > 0, 'tecla ' + (i + 1) + ' deveria lançar o poder ' + (i + 1));
    assert(p.divE < before, 'o poder ' + (i + 1) + ' deveria gastar energia');
    for (let f = 0; f < 40; f++) W.update(1 / 60);
  }
  // painel de administrador
  const Adm = DL.Admin;
  Adm.on = true;
  Adm.setGod('hades');
  assert.strictEqual(DL.Divine.godId(), 'hades');
  Adm.maxDivine();
  assert.strictEqual(DL.Divine.state().rank, 5);
  assert.strictEqual(DL.Divine.powersUnlocked(), 5);
  Adm.infEnergy = Adm.noCd = Adm.god = Adm.oneHit = true;
  Adm.castAll();
  for (let f = 0; f < 420; f++) { for (const a of ACTS2) { I.prev[a] = I.cur[a]; I.cur[a] = rnd() < 0.1; } W.update(1 / 60); if (f % 60 === 0) { W.render(ctx); DL.HUD.draw(W, 1 / 60); } }
  assert(!p.dead && p.divE === DL.Divine.ENERGY_MAX, 'invencível e energia infinita');
  Adm.levels(10); Adm.divineItems(); Adm.unlockAll();
  const ov = Object.create(DL.Overlays.admin); ov.enter({}); ov.draw(1 / 60); ov.update(1 / 60);
  Adm.infEnergy = Adm.noCd = Adm.god = Adm.oneHit = false;
});

test('Nova Jornada+: arquivo, legado, inimigos mais fortes', () => {
  DL.profile.finished = true;
  const old = DL.profile;
  const np = DL.NGP.build(JSON.parse(JSON.stringify(old)));
  assert.strictEqual(np.ngp, (old.ngp || 0) + 1);
  assert(np.legacy.length === (old.legacy || []).length + 1);
  assert(np.inv.some((i) => /Relíquia do Legado/.test(i.name)));
  assert(!np.divine && np.regions[2].unlocked === false);
  DL.profile = np;
  DL.Divine.choose('ares', 'zeus');
  for (const R of [DL.REGIONS[0], DL.REGIONS[7]]) {
    const W = new DL.World(R.id, 'boss', {});
    G.world = W; W.cutscene = false; W.boss.intro = false;
    sim(W, 300, ACTS2);
  }
  assert(DL.Save.archive(old));
  assert(DL.Save.archived().length >= 1);
});

test('arquivo da Nova Jornada+ descarta campanhas antigas quando o espaço acaba', () => {
  const orig = localStorage.setItem;
  const camp = (lvl) => { const p = JSON.parse(JSON.stringify(DL.profile)); p.heroes[p.active].lvl = lvl; return p; };
  localStorage.removeItem('dragonslegacy_arquivo_v1');
  for (const lvl of [10, 20, 30]) assert(DL.Save.archive(camp(lvl)));
  // simula um limite: só cabem 2 campanhas no arquivo
  localStorage.setItem = (k, v) => {
    if (k === 'dragonslegacy_arquivo_v1' && JSON.parse(v).length > 2) throw new Error('QuotaExceededError');
    orig(k, v);
  };
  try {
    assert(DL.Save.archive(camp(40)));
  } finally { localStorage.setItem = orig; }
  assert.deepStrictEqual(DL.Save.archived().map((a) => a.lvl), [30, 40]);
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
  for (const [name, o] of [['pantheon', {}], ['pantheon', { secondary: true, exclude: 'zeus', allow: ['ares'] }], ['forge', {}], ['merchant', { title: 'Mercador', mystery: true }], ['results', { win: true, title: 'Teste', rows: [['a', 1]] }], ['choice', { text: 'Escolha', options: [{ label: 'A', action() {} }, { label: 'B', action() {} }] }], ['archive', {}]]) {
    const ov = Object.create(DL.Overlays[name]);
    ov.enter(o);
    ov.draw(1 / 60);
    if (ov.update) ov.update(1 / 60);
  }
  for (let tab = 0; tab < 6; tab++) { const ov = Object.create(DL.Overlays.heromenu); ov.enter({ tab }); ov.draw(1 / 60); }
  const d = Object.create(DL.Overlays.dialog);
  d.enter({ lines: [{ name: 'Teste', text: 'Olá', npc: 'anciao' }] });
  d.draw(1 / 60);
});

console.log(`\n${passed} testes passaram.`);
