/* =========================================================================
 * Núcleo: entrada (teclado, mouse e controle/gamepad)
 * Tudo é mapeado em "ações" (attack, jump...). O jogo consulta:
 *   Input.down(a)    -> está segurando
 *   Input.pressed(a) -> apertou neste quadro
 * ========================================================================= */
(function () {
  const KEYMAP = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['Space', 'KeyW', 'ArrowUp'],
    attack: ['KeyJ'],
    heavy: ['KeyK'],
    dodge: ['ShiftLeft', 'ShiftRight', 'KeyL'],
    block: ['KeyS', 'ArrowDown'],
    special: ['KeyU'],
    ultimate: ['KeyI'],
    spell: ['KeyO'],
    combo: ['KeyP'],
    elemPrev: ['KeyQ'],
    elemNext: ['KeyE'],
    interact: ['KeyF'],
    potion: ['KeyH'],
    mpotion: ['KeyG'],
    pause: ['Escape'],
    inventory: ['KeyB', 'Tab'],
    map: ['KeyM'],
    confirm: ['Enter', 'Space', 'KeyJ', 'NumpadEnter'],
    back: ['Escape', 'Backspace', 'KeyK'],
    tabPrev: ['KeyQ'],
    tabNext: ['KeyE'],
    sell: ['KeyX', 'Delete'],
    divine: ['KeyR'],
    // poderes divinos 1 a 5 (teclado numérico também funciona)
    d1: ['Digit1', 'Numpad1'], d2: ['Digit2', 'Numpad2'], d3: ['Digit3', 'Numpad3'], d4: ['Digit4', 'Numpad4'], d5: ['Digit5', 'Numpad5'],
  };
  // Layout padrão (Xbox): 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 10 L3, 11 R3, 12-15 direcional
  const PADMAP = {
    jump: [0], confirm: [0], dodge: [1], back: [1], attack: [2], heavy: [3],
    special: [4], spell: [5], block: [6], ultimate: [7], inventory: [8], pause: [9],
    combo: [10], elemNext: [11], interact: [12], up: [12], potion: [13], down: [13],
    left: [14], right: [15], tabPrev: [4], tabNext: [5], sell: [3],
  };
  const PREVENT = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace']);

  const keys = new Set();
  const tapped = new Set();
  const I = (DL.Input = {
    cur: {}, prev: {}, last: 'kb', combat: false, padName: '',
    mouse: { x: 0, y: 0, down: false, rdown: false, clicked: false, rclicked: false, moved: false, wheel: 0 },
    padAxes: [0, 0, 0, 0],
  });
  let padPrevR = 0;

  window.addEventListener('keydown', (e) => {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      keys.add(e.code);
      tapped.add(e.code);
    }
    I.last = 'kb';
    if (DL.Audio) DL.Audio.unlock();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  I.bindCanvas = function (canvas, toUI) {
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      const p = toUI((e.clientX - r.left) * (canvas.width / r.width), (e.clientY - r.top) * (canvas.height / r.height));
      I.mouse.x = p.x;
      I.mouse.y = p.y;
    };
    canvas.addEventListener('mousemove', (e) => { pos(e); I.mouse.moved = true; });
    canvas.addEventListener('mousedown', (e) => {
      pos(e);
      if (DL.Audio) DL.Audio.unlock();
      if (e.button === 0) { I.mouse.down = true; I.mouse.clicked = true; }
      if (e.button === 2) { I.mouse.rdown = true; I.mouse.rclicked = true; }
      I.last = 'kb';
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) I.mouse.down = false;
      if (e.button === 2) I.mouse.rdown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { I.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  };

  function padState() {
    const out = {};
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    if (!pad) return out;
    I.padName = pad.id;
    const b = (i) => pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.5);
    for (const a in PADMAP) if (PADMAP[a].some(b)) out[a] = true;
    // LB + RB juntos: poder divino (não dispara o especial nem a magia)
    if (b(4) && b(5)) { out.divine = true; delete out.special; delete out.spell; delete out.tabPrev; delete out.tabNext; }
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0, rx = pad.axes[2] || 0;
    I.padAxes = [ax, ay, rx, pad.axes[3] || 0];
    if (ax < -0.4) out.left = true;
    if (ax > 0.4) out.right = true;
    if (ay < -0.5) out.up = true;
    if (ay > 0.5) out.down = true;
    // Analógico direito: troca de elemento (borda)
    const rdir = rx > 0.6 ? 1 : rx < -0.6 ? -1 : 0;
    if (rdir !== padPrevR) {
      if (rdir === 1) out.elemNext = true;
      if (rdir === -1) out.elemPrev = true;
    }
    padPrevR = rdir;
    if (Object.keys(out).length) I.last = 'pad';
    return out;
  }

  /** Chamado no início de cada quadro. */
  I.update = function () {
    const pad = padState();
    for (const a in KEYMAP) {
      I.prev[a] = I.cur[a];
      let held = false;
      for (const k of KEYMAP[a]) if (keys.has(k) || tapped.has(k)) { held = true; break; }
      if (pad[a]) held = true;
      if (I.combat) {
        if (a === 'attack' && I.mouse.down) held = true;
        if (a === 'heavy' && I.mouse.rdown) held = true;
      }
      I.cur[a] = held;
    }
    for (const a in PADMAP) if (!(a in KEYMAP)) { I.prev[a] = I.cur[a]; I.cur[a] = !!pad[a]; }
    tapped.clear();
  };
  /** Chamado no fim do quadro: limpa cliques. */
  I.endFrame = function () {
    I.mouse.clicked = false;
    I.mouse.rclicked = false;
    I.mouse.moved = false;
    I.mouse.wheel = 0;
  };
  I.down = (a) => !!I.cur[a];
  I.pressed = (a) => !!I.cur[a] && !I.prev[a];
  I.released = (a) => !I.cur[a] && !!I.prev[a];
  /** Consome uma ação (evita que um Enter de menu vire ataque no jogo). */
  I.consume = (a) => { I.prev[a] = true; };
  I.consumeAll = () => { for (const a in I.cur) I.prev[a] = true; I.mouse.clicked = false; };
  I.dirX = () => (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
  I.anyPressed = () => {
    for (const a in I.cur) if (I.cur[a] && !I.prev[a]) return true;
    return I.mouse.clicked;
  };
  /** Nome da tecla/botão para exibir dicas na interface. */
  I.label = function (a) {
    const pad = I.last === 'pad';
    const P = { jump: 'A', attack: 'X', heavy: 'Y', dodge: 'B', block: 'LT', special: 'LB', ultimate: 'RT', spell: 'RB', combo: 'L3', elemNext: 'R3', interact: '▲', potion: '▼', pause: 'Start', inventory: 'Back', confirm: 'A', back: 'B', divine: 'LB+RB' };
    const K = { jump: 'Espaço', attack: 'J', heavy: 'K', dodge: 'Shift', block: 'S', special: 'U', ultimate: 'I', spell: 'O', combo: 'P', elemPrev: 'Q', elemNext: 'E', interact: 'F', potion: 'H', mpotion: 'G', pause: 'Esc', inventory: 'B', map: 'M', confirm: 'Enter', back: 'Esc', divine: 'R', d1: '1', d2: '2', d3: '3', d4: '4', d5: '5' };
    return (pad ? P[a] : K[a]) || a;
  };
})();
