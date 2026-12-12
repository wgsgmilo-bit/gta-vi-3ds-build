// ── GRAND THEFT AUTO VI / LEONIDA 3DS BUILD ───────────────────────────────
import { WORLD_SIZE, SPAWN, buildWorld, isLand } from './world.js';
import { Sfx } from './audio.js';

const CW = 800, CH = 480;
const canvas = document.getElementById('top');
const ctx = canvas.getContext('2d');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const TAU = Math.PI * 2;

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

const G = {
  mode: 'boot',
  t: 0,
  bootT: 0,
  world: null,
  player: null,
  cars: [], peds: [], cops: [], bullets: [], parts: [], pickups: [],
  wanted: 0,
  heatTimer: 0,
  copSpawnT: 0,
  cam: { x: SPAWN.jason.x, y: SPAWN.jason.y, zoom: 1.2 },
  waypoint: null,
  objective: '',
  missionTitle: '',
  missionIndex: -1,
  dialogue: null,
  cut: null,
  ticker: null,
  tickerT: 0,
  stats: { drawCalls: 0, objects: 0, updateMs: 0, renderMs: 0 },
  showMap: false,
  deadT: 0,
  endT: 0,
  missionsDone: 0,
  camShake: 0
};

const keys = new Set();
const virtual = {};
const stick = { x: 0, y: 0 };
const mouse = { x: CW / 2, y: CH / 2, inside: false, down: false, last: 0 };

// ── input ────────────────────────────────────────────────────────────────
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'a', Space: 'a', ShiftLeft: 'b', ShiftRight: 'b', Backspace: 'b',
  KeyQ: 'x', KeyE: 'y', KeyF: 'l', KeyR: 'r', KeyM: 'select', Escape: 'start'
};

addEventListener('keydown', (e) => {
  const a = KEYMAP[e.code];
  if (a) e.preventDefault();
  keys.add(e.code);
  if (G.mode === 'title' && (a === 'a' || a === 'start')) startGame();
  else if (a === 'start') togglePause();
  else if (a === 'select' && G.mode !== 'boot') G.showMap = !G.showMap;
  else if (a === 'a' && G.mode === 'cut') closeCut();
  else if (a === 'a' && G.mode === 'end') finishEnding();
});
addEventListener('keyup', (e) => keys.delete(e.code));

canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * CW;
  mouse.y = (e.clientY - r.top) / r.height * CH;
  mouse.inside = true;
  mouse.last = performance.now();
});
canvas.addEventListener('pointerdown', (e) => {
  if (G.mode === 'title') { startGame(); return; }
  if (G.mode === 'cut') { closeCut(); return; }
  if (G.mode === 'end') { finishEnding(); return; }
  mouse.down = true;
  mouse.last = performance.now();
});
addEventListener('pointerup', () => { mouse.down = false; });
canvas.addEventListener('pointerleave', () => { mouse.inside = false; mouse.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

export function setVirtual(act, down) {
  virtual[act] = down;
  if (down) {
    if (G.mode === 'title' && (act === 'a' || act === 'start')) startGame();
    else if (act === 'start') togglePause();
    else if (act === 'select') G.showMap = !G.showMap;
    else if (act === 'a' && G.mode === 'cut') closeCut();
    else if (act === 'a' && G.mode === 'end') finishEnding();
  }
}
export function setStick(x, y) { stick.x = x; stick.y = y; }

function act(a) {
  if (virtual[a]) return true;
  switch (a) {
    case 'up': return keys.has('KeyW') || keys.has('ArrowUp');
    case 'down': return keys.has('KeyS') || keys.has('ArrowDown');
    case 'left': return keys.has('KeyA') || keys.has('ArrowLeft');
    case 'right': return keys.has('KeyD') || keys.has('ArrowRight');
    case 'a': return keys.has('Enter') || keys.has('Space');
    case 'b': return keys.has('ShiftLeft') || keys.has('ShiftRight');
    case 'x': return keys.has('KeyQ');
    case 'y': return keys.has('KeyE');
    case 'l': return keys.has('KeyF');
    case 'r': return keys.has('KeyR') || mouse.down;
    default: return false;
  }
}

// gamepad
let padPrev = {};
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && pads[0];
  if (!p) return;
  const dz = (v) => Math.abs(v) < 0.18 ? 0 : v;
  stick.x = dz(p.axes[0] || 0);
  stick.y = dz(p.axes[1] || 0);
  if (Math.hypot(p.axes[2] || 0, p.axes[3] || 0) > 0.2) {
    mouse.x = CW / 2 + (p.axes[2] || 0) * 260;
    mouse.y = CH / 2 + (p.axes[3] || 0) * 260;
    mouse.last = performance.now();
    mouse.inside = true;
  }
  const press = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
  const edge = (i) => press(i) && !padPrev[i];
  virtual.a = press(0);
  virtual.b = press(1);
  virtual.x = press(2);
  virtual.y = press(3);
  virtual.l = press(4);
  virtual.r = press(5) || press(7);
  if (edge(9)) togglePause();
  if (edge(8)) G.showMap = !G.showMap;
  padPrev = {};
  for (let i = 0; i < p.buttons.length; i++) padPrev[i] = press(i);
}

// ── helpers ──────────────────────────────────────────────────────────────
function blocked(x, y, pad = 10) {
  if (!G.world) return null;
  const near = G.world.queryNear(x, y, pad + 60);
  for (const b of near) {
    if (x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) return b;
  }
  return null;
}
function safeSpot(x, y) {
  if (isLand(x, y) && !blocked(x, y, 18)) return { x, y };
  for (let r = 24; r < 900; r += 24) {
    for (let a = 0; a < 12; a++) {
      const nx = x + Math.cos(a / 12 * TAU) * r;
      const ny = y + Math.sin(a / 12 * TAU) * r;
      if (isLand(nx, ny) && !blocked(nx, ny, 16)) return { x: nx, y: ny };
    }
  }
  return { x, y };
}
function addPart(x, y, color, n = 6, spd = 90, life = .5, size = 2.4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = spd * (.4 + Math.random() * .8);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color, size: size * (.6 + Math.random()) });
  }
}
function say(who, text, hold = 3.4) {
  G.dialogue = { lines: [[who, text]], i: 0, t: 0, hold };
}
function sayLines(lines, hold = 3.4) {
  G.dialogue = { lines, i: 0, t: 0, hold };
}
function ticker(text) {
  G.ticker = text;
  G.tickerT = 3.2;
}

// ── entity builders ──────────────────────────────────────────────────────
function makeCar(x, y, ang, type = 'sedan', color) {
  const specs = {
    sedan: { l: 46, w: 22, max: 440, acc: 300 },
    suv: { l: 54, w: 26, max: 400, acc: 290 },
    sport: { l: 48, w: 20, max: 560, acc: 380 },
    police: { l: 50, w: 23, max: 500, acc: 350 },
    scooter: { l: 26, w: 12, max: 260, acc: 210 }
  };
  const s = specs[type] || specs.sedan;
  return {
    x, y, ang, speed: 0, ...s, type,
    color: color || ['#e8e8ea', '#c8324a', '#2f6fd0', '#f0c945', '#3ac0a0', '#9a4fd6'][(Math.random() * 6) | 0],
    hp: 100, driver: null, ai: null, lightT: Math.random() * 6
  };
}
function makePed(x, y, color, hostile = false) {
  return {
    x, y, ang: Math.random() * TAU, color,
    skin: ['#e9c6a4', '#c58f63', '#8d5a3b', '#f0d3b6'][(Math.random() * 4) | 0],
    speed: 0, hostile, hp: hostile ? 55 : 30, alive: true,
    fireCd: 1 + Math.random() * 2, walkT: Math.random() * 6, panic: 0
  };
}
function makeCop(x, y) { const c = makePed(x, y, '#2b3f7a', true); c.cop = true; c.hp = 70; return c; }
function makeThug(x, y) { const t = makePed(x, y, '#8e2b3a', true); t.thug = true; t.hp = 60; return t; }

// ── world init ───────────────────────────────────────────────────────────
function initWorld() {
  G.world = buildWorld();
  const p = safeSpot(SPAWN.jason.x, SPAWN.jason.y);
  G.player = {
    x: p.x, y: p.y, vx: 0, vy: 0, ang: 0, aim: 0,
    hp: 100, armor: 0, cash: 250, car: null,
    weapon: 'pistol', owned: { pistol: true, smg: false },
    ammo: { pistol: 36, smg: 0 }, fireCd: 0, stepT: 0, alive: true, recoil: 0
  };
  G.cam.x = p.x; G.cam.y = p.y;

  // traffic
  for (const route of G.world.routes) {
    for (let i = 0; i < 1; i++) {
      const c = makeCar(0, 0, 0, Math.random() > .78 ? 'suv' : 'sedan');
      c.ai = { route, t: Math.random() * route.length, dir: 1, speed: 130 + Math.random() * 60 };
      c.x = route[0][0]; c.y = route[0][1];
      G.cars.push(c);
    }
  }
  // parked cars
  const parked = [[1978, 1330, 0], [1900, 1350, 1.6], [2050, 1480, .4], [900, 1035, 1.2], [1955, 1440, 2.4], [1432, 2160, 1.5]];
  for (const [x, y, a] of parked) {
    const s = safeSpot(x, y);
    G.cars.push(makeCar(s.x, s.y, a, Math.random() > .6 ? 'sport' : 'sedan'));
  }
  // the scooter from the screenshot
  const sc = safeSpot(1960, 1370);
  G.cars.push(makeCar(sc.x, sc.y, 0.7, 'scooter', '#8b4fd8'));

  // peds
  for (let i = 0; i < 34; i++) {
    const x = 1740 + Math.random() * 440;
    const y = 1150 + Math.random() * 420;
    if (!isLand(x, y) || blocked(x, y, 20)) continue;
    G.peds.push(makePed(x, y, ['#e34b6b', '#3ec7a8', '#f0e04a', '#4a7fe0', '#e0e0e6', '#b06fe0'][(Math.random() * 6) | 0]));
  }
  for (let i = 0; i < 8; i++) {
    const s = safeSpot(880 + Math.random() * 180, 960 + Math.random() * 180);
    G.peds.push(makePed(s.x, s.y, '#d9d2c4'));
  }
  // pickups
  const pk = [[2050, 1300, 'cash'], [1820, 1200, 'health'], [1600, 1120, 'ammo'], [1470, 1680, 'cash'], [1420, 2180, 'health'], [1160, 1700, 'ammo']];
  for (const [x, y, kind] of pk) {
    if (!isLand(x, y)) continue;
    G.pickups.push({ x, y, kind, t: Math.random() * 6 });
  }
}

// ── story ────────────────────────────────────────────────────────────────
const MISSIONS = [
  {
    title: 'Welcome to Vice City',
    run: function* () {
      const t = safeSpot(2048, 1418);
      yield { type: 'goto', x: t.x, y: t.y, label: 'Meet Dre\'Quan on the Vice City boardwalk' };
      yield {
        type: 'talk', lines: [
          ['DRE\'QUAN', 'Jason Duval. Heard you were done with the Keys.'],
          ['JASON', 'I\'m done with a lot of things.'],
          ['DRE\'QUAN', 'Good. I got real work. Not that boat-rent shit.'],
          ['JASON', 'I\'m listening.']
        ]
      };
      yield { type: 'cash', amount: 400, label: 'Advance from Dre\'Quan' };
      yield { type: 'done' };
    }
  },
  {
    title: 'Dealer\'s Choice',
    run: function* () {
      const t = safeSpot(930, 1102);
      yield { type: 'goto', x: t.x, y: t.y, label: 'Drive to the deal in Port Gellhorn' };
      yield { type: 'talk', lines: [['JASON', 'This doesn\'t feel right.']], hold: 2.4 };
      yield { type: 'spawn', n: 3, kind: 'enemy', label: 'Ambush. Take them out.' };
      yield { type: 'talk', lines: [
        ['JASON', 'Word travels fast. Somebody sold us out.'],
        ['DRE\'QUAN', 'Then we move before they do.']
      ] };
      yield { type: 'cash', amount: 1200, label: 'Deal money recovered' };
      yield { type: 'done' };
    }
  },
  {
    title: 'Mami Knows Best',
    run: function* () {
      yield { type: 'goto', x: SPAWN.prison.x, y: SPAWN.prison.y, label: 'Pick up Lucia at Leonida Penitentiary' };
      yield { type: 'talk', lines: [
        ['LUCIA', 'Nine months. You didn\'t write.'],
        ['JASON', 'I don\'t write.'],
        ['LUCIA', 'You came though.']
      ] };
      yield { type: 'give', weapon: 'smg', ammo: 90 };
      yield { type: 'goto', x: 1908, y: 1338, label: 'Drive Lucia home to Vice City' };
      yield { type: 'talk', lines: [
        ['LUCIA', 'A life with you could be my way out.'],
        ['JASON', 'Then let\'s not ruin it.']
      ] };
      yield { type: 'done' };
    }
  },
  {
    title: 'The Bag',
    run: function* () {
      yield { type: 'goto', x: SPAWN.keysMotel.x, y: SPAWN.keysMotel.y, label: 'Get the bag from the motel in the Keys' };
      yield { type: 'talk', lines: [
        ['LUCIA', 'Statue, a hard drive, and a lot of trouble.'],
        ['JASON', 'Then we don\'t open it.'],
        ['LUCIA', 'Too late for that.']
      ] };
      yield { type: 'wanted', level: 3 };
      ticker('Crime reported');
      yield { type: 'evade', label: 'Lose the cops' };
      yield { type: 'talk', lines: [['JASON', 'They knew where we were.']] };
      yield { type: 'done' };
    }
  },
  {
    title: 'Paradise Lost',
    run: function* () {
      yield { type: 'talk', lines: [['LUCIA', 'They found us.']], hold: 2 };
      yield { type: 'spawn', n: 6, kind: 'enemy', label: 'Survive the motel ambush' };
      yield { type: 'talk', lines: [
        ['LUCIA', 'Méndez knows. He wants the bag.'],
        ['JASON', 'Then we take it to the top.']
      ] };
      yield { type: 'cash', amount: 2500, label: 'Cleaned out the shooters' };
      yield { type: 'done' };
    }
  },
  {
    title: 'Top of the World, Ma',
    run: function* () {
      yield {
        type: 'cut', title: 'STORY CONTENT REMOVED',
        lines: [
          'Chapters 3, 4 and 5 were cut from this 3DS build.',
          'The Vice City heist, the Cartel job and the airport deal are gone.',
          'It jumps straight to the ending.'
        ]
      };
      yield { type: 'goto', x: 1600, y: 1716, label: 'Get to the airport. End this tonight.' };
      yield { type: 'spawn', n: 8, kind: 'enemy', label: 'Clear the hangar' };
      yield { type: 'talk', lines: [
        ['LUCIA', 'Last chance to walk away.'],
        ['JASON', 'I never liked walking.']
      ] };
      yield { type: 'goto', x: 1622, y: 1644, r: 52, label: 'Reach the plane' };
      yield { type: 'end' };
    }
  }
];

let gen = null;
let step = null;

function startMission(i) {
  G.missionIndex = i;
  if (i >= MISSIONS.length) return;
  G.missionTitle = MISSIONS[i].title;
  gen = MISSIONS[i].run();
  nextStep();
}
function nextStep() {
  if (!gen) return;
  const r = gen.next();
  if (r.done) { completeMission(); return; }
  step = r.value;
  step.t = 0;
  if (step.type === 'goto') {
    G.waypoint = { x: step.x, y: step.y };
    G.objective = step.label;
  } else if (step.type === 'spawn') {
    G.objective = step.label;
    G.waypoint = null;
    spawnWave(step.n);
    step.need = step.n * 1;
  } else if (step.type === 'evade') {
    G.objective = step.label;
  } else if (step.type === 'cash') {
    G.player.cash += step.amount;
    ticker(step.label || 'Cash');
    Sfx.pickup();
    step.t = -1.2;
  } else if (step.type === 'give') {
    G.player.owned[step.weapon] = true;
    G.player.weapon = step.weapon;
    G.player.ammo[step.weapon] += step.ammo;
    ticker(step.weapon === 'smg' ? 'SMG added' : 'Weapon added');
  } else if (step.type === 'wanted') {
    setWanted(step.level);
  } else if (step.type === 'talk') {
    sayLines(step.lines, 3.2);
  } else if (step.type === 'cut') {
    G.mode = 'cut';
    G.cut = { title: step.title, lines: step.lines, t: 0 };
  } else if (step.type === 'end') {
    G.mode = 'end';
    G.endT = 0;
  }
}
function completeMission() {
  G.missionsDone++;
  Sfx.missionDone();
  ticker('MISSION PASSED');
  G.objective = '';
  G.waypoint = null;
  step = null;
  gen = null;
  const next = G.missionIndex + 1;
  setTimeout(() => {
    if (G.mode === 'play') startMission(next);
  }, 2600);
}
function closeCut() {
  if (G.mode !== 'cut') return;
  G.mode = 'play';
  G.cut = null;
  nextStep();
}
function finishEnding() {
  G.mode = 'play';
  G.endT = 0;
  G.objective = 'Free roam. Leonida is yours.';
  G.waypoint = null;
}

function spawnWave(n) {
  const p = G.player;
  for (let i = 0; i < n; i++) {
    let x, y;
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * TAU, r = 260 + Math.random() * 260;
      x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r;
      if (isLand(x, y) && !blocked(x, y, 16)) break;
    }
    G.cops.push(makeThug(x, y));
  }
  ticker('Hostiles incoming');
}

// ── wanted system ────────────────────────────────────────────────────────
function setWanted(n) {
  const v = clamp(Math.round(n), 0, 5);
  if (v > G.wanted) {
    Sfx.wanted();
    ticker('Crime reported');
  }
  G.wanted = v;
  G.heatTimer = 0;
}
function crime(n) { setWanted(Math.min(5, G.wanted + n)); }

// ── update ───────────────────────────────────────────────────────────────
export function update(dt) {
  G.t += dt;
  const s0 = performance.now();

  if (G.mode === 'boot') {
    G.bootT += dt;
    if (G.bootT > 1.5) G.mode = 'title';
    G.stats.updateMs = performance.now() - s0;
    return;
  }
  if (G.mode === 'title') { G.stats.updateMs = performance.now() - s0; return; }
  if (G.mode === 'cut') { G.cut.t += dt; updateParts(dt); G.stats.updateMs = performance.now() - s0; return; }
  if (G.mode === 'end') { G.endT += dt; updateParts(dt); G.stats.updateMs = performance.now() - s0; return; }
  if (G.mode === 'pause') { G.stats.updateMs = performance.now() - s0; return; }
  if (G.mode === 'wasted') {
    G.deadT -= dt;
    updateParts(dt);
    if (G.deadT <= 0) respawn();
    G.stats.updateMs = performance.now() - s0;
    return;
  }
  if (G.mode !== 'play') { G.stats.updateMs = performance.now() - s0; return; }

  pollPad();
  updatePlayer(dt);
  updateTraffic(dt);
  updatePeds(dt);
  updateCops(dt);
  updateBullets(dt);
  updateParts(dt);
  updatePickups(dt);
  updateWanted(dt);
  updateMission(dt);
  updateCamera(dt);

  if (G.dialogue) {
    G.dialogue.t += dt;
    if (G.dialogue.t > G.dialogue.hold) {
      G.dialogue.t = 0;
      G.dialogue.i++;
      if (G.dialogue.i >= G.dialogue.lines.length) G.dialogue = null;
    }
  }
  if (G.tickerT > 0) { G.tickerT -= dt; if (G.tickerT <= 0) G.ticker = null; }

  if (G.player.hp <= 0 && G.mode === 'play') die();
  G.stats.updateMs = performance.now() - s0;
}

function updatePlayer(dt) {
  const p = G.player;
  p.fireCd -= dt;

  const ix = (act('right') ? 1 : 0) - (act('left') ? 1 : 0) + stick.x;
  const iy = (act('down') ? 1 : 0) - (act('up') ? 1 : 0) + stick.y;

  // aim
  const stickMag = Math.hypot(stick.x, stick.y);
  if (stickMag > 0.35) p.aim = Math.atan2(stick.y, stick.x);
  else if (mouse.inside && performance.now() - mouse.last < 4000) {
    const wx = G.cam.x + (mouse.x - CW / 2) / G.cam.zoom;
    const wy = G.cam.y + (mouse.y - CH / 2) / G.cam.zoom;
    p.aim = Math.atan2(wy - p.y, wx - p.x);
  }

  if (p.car) {
    const c = p.car;
    if (act('a') || act('up')) c.speed += c.acc * dt;
    if (act('b') || act('down')) c.speed -= c.acc * 1.7 * dt;
    const steer = ix;
    const grip = clamp(Math.abs(c.speed) / 120, 0, 1);
    c.ang += steer * 2.1 * dt * grip * Math.sign(c.speed || 1);
    c.speed *= (1 - 0.55 * dt);
    c.speed = clamp(c.speed, -160, c.max);
    if (Math.abs(c.speed) < 4 && !act('a') && !act('up')) c.speed = 0;

    const nx = c.x + Math.cos(c.ang) * c.speed * dt;
    const ny = c.y + Math.sin(c.ang) * c.speed * dt;
    const hitB = blocked(nx, ny, 14);
    if (!isLand(nx, ny)) {
      c.speed = -c.speed * 0.25;
      Sfx.crash(1.2); shake(6);
    } else if (hitB) {
      const power = clamp(Math.abs(c.speed) / 380, .2, 1.4);
      c.hp -= 8 * power;
      c.speed = -c.speed * 0.22;
      if (Math.abs(c.speed) > 30) { Sfx.crash(power); shake(7); }
      addPart(nx, ny, '#ffd27a', 4, 80, .3, 2);
    } else {
      c.x = nx; c.y = ny;
    }
    p.x = c.x; p.y = c.y;
    p.ang = c.ang;
    if (Math.abs(c.speed) > 420) shake(2);
    Sfx.engine(true, clamp(Math.abs(c.speed) / c.max, 0, 1));

    if (c.hp <= 0) {
      addPart(c.x, c.y, '#ff7b2a', 26, 240, .8, 4);
      addPart(c.x, c.y, '#333', 16, 120, 1.2, 6);
      Sfx.crash(1.6); shake(12);
      p.hp = Math.max(1, p.hp - 35);
      p.car = null; c.driver = null; c.exploded = true;
      p.x = c.x + Math.cos(c.ang + 1.57) * 30;
      p.y = c.y + Math.sin(c.ang + 1.57) * 30;
    }
  } else {
    const mag = Math.hypot(ix, iy) || 1;
    const sprint = act('b') ? 1 : 0.62;
    const speed = 230 * sprint;
    p.vx = lerp(p.vx, (ix / mag) * speed, 1 - Math.pow(0.001, dt));
    p.vy = lerp(p.vy, (iy / mag) * speed, 1 - Math.pow(0.001, dt));
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    if (isLand(nx, p.y) && !blocked(nx, p.y, 9)) p.x = nx; else p.vx = 0;
    if (isLand(p.x, ny) && !blocked(p.x, ny, 9)) p.y = ny; else p.vy = 0;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 12) {
      p.ang = Math.atan2(p.vy, p.vx);
      p.stepT += dt * (sp / 90);
      if (p.stepT > 1) { p.stepT = 0; Sfx.step(); }
    }
    Sfx.engine(false, 0);
  }

  // weapon switch
  if (act('x') && p.owned.smg) {
    if (!p._xHeld) { p.weapon = p.weapon === 'pistol' ? 'smg' : 'pistol'; Sfx.blip(); }
    p._xHeld = true;
  } else p._xHeld = false;

  // fire
  const weapon = p.weapon === 'smg'
    ? { rate: .085, dmg: 17, spread: .10, auto: true }
    : { rate: .26, dmg: 36, spread: .035, auto: false };
  if (act('r') && p.fireCd <= 0 && (weapon.auto || !p._fHeld)) {
    if (p.ammo[p.weapon] > 0) {
      fire(p, weapon);
      p.ammo[p.weapon]--;
      p.fireCd = weapon.rate;
      p._fHeld = true;
      p.recoil = 1;
    } else {
      Sfx.blip(); p.fireCd = .4;
    }
  }
  if (!act('r')) p._fHeld = false;
  p.recoil = Math.max(0, p.recoil - dt * 6);

  // enter / exit car
  if (act('y')) {
    if (!p._yHeld) {
      p._yHeld = true;
      if (p.car) exitCar(); else enterCar();
    }
  } else p._yHeld = false;
}

function fire(p, w) {
  const a = p.aim + (Math.random() - .5) * w.spread;
  const spread2 = Math.random() * 4;
  G.bullets.push({
    x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
    vx: Math.cos(a) * 1250 + Math.cos(a + 1.57) * spread2,
    vy: Math.sin(a) * 1250 + Math.sin(a + 1.57) * spread2,
    life: .55, dmg: w.dmg
  });
  addPart(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, '#ffd27a', 3, 60, .18, 2.2);
  Sfx.shot();
  shake(1.6);
  G.heatTimer = 0;
  for (const ped of G.peds) if (dist(p.x, p.y, ped.x, ped.y) < 420) ped.panic = 4;
}

function enterCar() {
  const p = G.player;
  let best = null, bd = 78;
  for (const c of G.cars) {
    if (c.exploded) continue;
    const d = dist(p.x, p.y, c.x, c.y);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) {
    p.car = best; best.driver = 'player'; best.ai = null;
    p.x = best.x; p.y = best.y;
    Sfx.blip();
  }
}
function exitCar() {
  const p = G.player, c = p.car;
  if (!c) return;
  const a = c.ang + Math.PI / 2;
  let x = c.x + Math.cos(a) * 34, y = c.y + Math.sin(a) * 34;
  if (!isLand(x, y) || blocked(x, y, 10)) {
    x = c.x - Math.cos(a) * 34; y = c.y - Math.sin(a) * 34;
  }
  if (isLand(x, y) && !blocked(x, y, 8)) { p.x = x; p.y = y; }
  p.car = null; c.driver = null; c.speed *= .3;
  Sfx.engine(false, 0);
}

function updateTraffic(dt) {
  for (const c of G.cars) {
    if (c.driver === 'player' || c.exploded) continue;
    if (c.ai) {
      const rt = c.ai.route;
      const i = Math.floor(c.ai.t) % rt.length;
      const j = (i + 1) % rt.length;
      const tx = rt[j][0], ty = rt[j][1];
      const d = dist(c.x, c.y, tx, ty);
      const want = Math.atan2(ty - c.y, tx - c.x);
      let da = ((want - c.ang + Math.PI * 3) % TAU) - Math.PI;
      c.ang += clamp(da, -2.4 * dt, 2.4 * dt);
      c.speed = lerp(c.speed, c.ai.speed, dt * .8);
      c.x += Math.cos(c.ang) * c.speed * dt;
      c.y += Math.sin(c.ang) * c.speed * dt;
      if (d < 40) c.ai.t = i + 1;
      if (!isLand(c.x, c.y)) {
        c.ai.t = i + 1;
        const back = rt[Math.floor(c.ai.t) % rt.length];
        c.x = back[0]; c.y = back[1]; c.ang = 0;
      }
    } else if (c.type === 'police' && c.driver === 'ai') {
      // police chase
      const p = G.player;
      const want = Math.atan2(p.y - c.y, p.x - c.x);
      let da = ((want - c.ang + Math.PI * 3) % TAU) - Math.PI;
      c.ang += clamp(da, -2.6 * dt, 2.6 * dt);
      c.speed = lerp(c.speed, 380, dt);
      const nx = c.x + Math.cos(c.ang) * c.speed * dt;
      const ny = c.y + Math.sin(c.ang) * c.speed * dt;
      if (isLand(nx, ny) && !blocked(nx, ny, 12)) { c.x = nx; c.y = ny; }
      else c.speed *= .3;
      const d = dist(c.x, c.y, p.x, p.y);
      if (d < 320 && Math.random() < dt * .9) {
        G.bullets.push({
          x: c.x + Math.cos(c.ang) * 26, y: c.y + Math.sin(c.ang) * 26,
          vx: Math.cos(want) * 900, vy: Math.sin(want) * 900, life: .5, dmg: 8, hostile: true
        });
        Sfx.shot();
      }
    }
  }
}

function updatePeds(dt) {
  const p = G.player;
  for (const ped of G.peds) {
    if (!ped.alive) continue;
    ped.walkT += dt;
    const dp = dist(ped.x, ped.y, p.x, p.y);
    if (ped.panic > 0) ped.panic -= dt;
    if (ped.panic > 0 || dp < 110) {
      const a = Math.atan2(ped.y - p.y, ped.x - p.x);
      ped.x += Math.cos(a) * 120 * dt;
      ped.y += Math.sin(a) * 120 * dt;
      ped.ang = a;
    } else {
      ped.ang += Math.sin(ped.walkT * 1.4) * dt * 2;
      ped.x += Math.cos(ped.ang) * 26 * dt;
      ped.y += Math.sin(ped.ang) * 26 * dt;
    }
    if (!isLand(ped.x, ped.y) || blocked(ped.x, ped.y, 6)) {
      ped.ang += Math.PI * .8;
      ped.x += Math.cos(ped.ang) * 40 * dt;
      ped.y += Math.sin(ped.ang) * 40 * dt;
    }
    // car hits ped
    for (const c of G.cars) {
      if (c.exploded) continue;
      if (Math.abs(c.speed) > 90 && dist(c.x, c.y, ped.x, ped.y) < 28) {
        ped.alive = false;
        if (c.driver === 'player') crime(1);
        addPart(ped.x, ped.y, '#8e1b2a', 7, 70, .5, 3);
      }
    }
  }
}

function updateCops(dt) {
  const p = G.player;
  for (const c of G.cops) {
    if (!c.alive) continue;
    const d = dist(c.x, c.y, p.x, p.y);
    c.fireCd -= dt;
    if (d > 240) {
      const a = Math.atan2(p.y - c.y, p.x - c.x);
      c.ang = a;
      c.x += Math.cos(a) * 118 * dt;
      c.y += Math.sin(a) * 118 * dt;
    } else {
      c.ang = Math.atan2(p.y - c.y, p.x - c.x);
      if (c.fireCd <= 0 && d < 420) {
        const a = c.ang + (Math.random() - .5) * .12;
        G.bullets.push({
          x: c.x + Math.cos(a) * 16, y: c.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 1000, vy: Math.sin(a) * 1000, life: .5, dmg: 9, hostile: true
        });
        Sfx.shot();
        c.fireCd = 1.1 + Math.random() * .7;
      }
    }
    if (!isLand(c.x, c.y) || blocked(c.x, c.y, 8)) { c.x -= Math.cos(c.ang) * 30 * dt; c.y -= Math.sin(c.ang) * 30 * dt; }
  }
  // spawn reinforcements
  if (G.wanted > 0 && G.player.hp > 0) {
    G.copSpawnT -= dt;
    if (G.copSpawnT <= 0 && G.cops.filter(c => c.cop && c.alive).length < 3 + G.wanted) {
      G.copSpawnT = 4.5;
      let x, y;
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * TAU, r = 520 + Math.random() * 220;
        x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r;
        if (isLand(x, y) && !blocked(x, y, 12)) break;
      }
      if (isLand(x, y)) G.cops.push(makeCop(x, y));
    }
    if (G.wanted >= 3 && !G.cars.some(c => c.type === 'police' && c.driver === 'ai')) {
      let x, y;
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * TAU, r = 700;
        x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r;
        if (isLand(x, y) && !blocked(x, y, 20)) break;
      }
      if (isLand(x, y)) {
        const car = makeCar(x, y, 0, 'police', '#e8e8ea');
        car.driver = 'ai';
        G.cars.push(car);
      }
    }
  }
}

function updateBullets(dt) {
  const p = G.player;
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.life -= dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    let hit = b.life <= 0 || !isLand(b.x, b.y) || blocked(b.x, b.y, 2);
    if (!hit) {
      if (b.hostile) {
        if (p.car ? dist(b.x, b.y, p.car.x, p.car.y) < 26 : dist(b.x, b.y, p.x, p.y) < 12) {
          damagePlayer(b.dmg); hit = true;
        }
      } else {
        for (const c of G.cops) {
          if (c.alive && dist(b.x, b.y, c.x, c.y) < 13) {
            c.hp -= b.dmg; hurt(c, b.x, b.y); hit = true; break;
          }
        }
        if (!hit) for (const ped of G.peds) {
          if (ped.alive && dist(b.x, b.y, ped.x, ped.y) < 12) {
            ped.hp -= b.dmg; hurt(ped, b.x, b.y); hit = true;
            if (ped.hp <= 0) { ped.alive = false; crime(2); addPart(ped.x, ped.y, '#8e1b2a', 8, 80, .6, 3); }
            break;
          }
        }
        if (!hit) for (const car of G.cars) {
          if (!car.exploded && Math.abs(b.x - car.x) < 30 && Math.abs(b.y - car.y) < 30) {
            car.hp -= b.dmg * .5; addPart(b.x, b.y, '#cfd6e0', 3, 50, .3, 1.8); hit = true; break;
          }
        }
      }
    }
    if (hit) {
      addPart(b.x, b.y, '#ffcf7a', 2, 40, .2, 1.8);
      G.bullets.splice(i, 1);
    }
  }
}
function hurt(e, x, y) {
  if (e.hp > 0) addPart(x, y, '#8e1b2a', 4, 60, .4, 2.4);
  if (e.cop && e.hp <= 0) {
    e.alive = false; crime(2);
    addPart(x, y, '#8e1b2a', 9, 90, .7, 3);
    G.player.cash += 0;
  }
  Sfx.hit();
}
function damagePlayer(dmg) {
  const p = G.player;
  if (p.armor > 0) {
    const take = Math.min(p.armor, dmg * .7);
    p.armor -= take; dmg -= take;
  }
  p.hp -= dmg;
  Sfx.hurt(); shake(5);
  addPart(p.x, p.y, '#c02035', 3, 50, .4, 2);
}

function updateParts(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const q = G.parts[i];
    q.life -= dt;
    q.x += q.vx * dt; q.y += q.vy * dt;
    q.vx *= .96; q.vy *= .96;
    if (q.life <= 0) G.parts.splice(i, 1);
  }
}

function updatePickups(dt) {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const k = G.pickups[i];
    k.t += dt;
    if (dist(p.x, p.y, k.x, k.y) < 26) {
      if (k.kind === 'cash') { p.cash += 250; ticker('+$250'); }
      if (k.kind === 'health') { p.hp = Math.min(100, p.hp + 35); ticker('Health restored'); }
      if (k.kind === 'ammo') {
        p.ammo.pistol += 24; if (p.owned.smg) p.ammo.smg += 60;
        ticker('Ammo');
      }
      Sfx.pickup();
      G.pickups.splice(i, 1);
    }
  }
}

function updateWanted(dt) {
  if (G.wanted <= 0) {
    for (const c of G.cops) if (c.cop && c.alive) c.alive = false;
    return;
  }
  G.heatTimer += dt;
  let near = 9999;
  for (const c of G.cops) if (c.cop && c.alive) near = Math.min(near, dist(c.x, c.y, G.player.x, G.player.y));
  for (const c of G.cars) if (c.type === 'police' && c.driver === 'ai') near = Math.min(near, dist(c.x, c.y, G.player.x, G.player.y));
  if (G.heatTimer > 9 && near > 520) {
    G.wanted = Math.max(0, G.wanted - 1);
    G.heatTimer = 0;
    if (G.wanted === 0) {
      ticker('You lost the cops');
      for (const c of G.cops) if (c.cop) c.alive = false;
      for (const c of G.cars) if (c.type === 'police') { c.driver = null; c.ai = null; c.speed = 0; }
    } else ticker('Heat cooling down');
  }
  Sfx.siren(G.wanted > 0 && near < 620);
}

function updateMission(dt) {
  if (!step) return;
  step.t += dt;
  switch (step.type) {
    case 'goto':
      G.objective = step.label + '  ·  ' + Math.round(dist(G.player.x, G.player.y, step.x, step.y) / 8) + 'm';
      if (dist(G.player.x, G.player.y, step.x, step.y) < (step.r || 46)) {
        G.waypoint = null;
        step = null;
        nextStep();
      }
      break;
    case 'talk':
      if (!G.dialogue) { step = null; nextStep(); }
      break;
    case 'cash':
      if (step.t > 0) { step = null; nextStep(); }
      break;
    case 'give':
      step = null; nextStep();
      break;
    case 'wanted':
      step = null; nextStep();
      break;
    case 'spawn':
      if (G.cops.filter(c => c.thug && c.alive).length === 0) {
        Sfx.missionDone();
        step = null; nextStep();
      }
      break;
    case 'evade':
      if (G.wanted === 0) { step = null; nextStep(); }
      break;
    case 'done':
      step = null; nextStep();
      break;
    default:
      step = null; nextStep();
  }
}

function updateCamera(dt) {
  const p = G.player;
  const targetZoom = p.car ? clamp(.84 - Math.abs(p.car.speed) / 2000, .62, .8) : .95;
  G.cam.zoom = lerp(G.cam.zoom, targetZoom, dt * 2.2);
  const la = p.car ? p.car.speed : 0;
  const tx = p.x + Math.cos(p.ang) * la * .22;
  const ty = p.y + Math.sin(p.ang) * la * .22;
  G.cam.x = lerp(G.cam.x, tx, 1 - Math.pow(0.0008, dt));
  G.cam.y = lerp(G.cam.y, ty, 1 - Math.pow(0.0008, dt));
  G.camShake = Math.max(0, G.camShake - dt * 26);
}
function shake(n) { G.camShake = Math.min(16, G.camShake + n); }

function die() {
  G.mode = 'wasted';
  G.deadT = 3.2;
  Sfx.fail();
  Sfx.engine(false, 0);
  G.player.hp = 0;
  if (G.player.car) { G.player.car.driver = null; G.player.car = null; }
}
function respawn() {
  const p = G.player;
  const s = safeSpot(SPAWN.hospital.x, SPAWN.hospital.y);
  p.x = s.x; p.y = s.y; p.hp = 100; p.armor = 0;
  p.cash = Math.max(0, p.cash - 500);
  p.vx = p.vy = 0;
  G.wanted = 0; G.heatTimer = 0;
  for (const c of G.cops) c.alive = false;
  G.cam.x = p.x; G.cam.y = p.y;
  G.mode = 'play';
  ticker('Hospital bill: $500');
  for (const c of G.cops) c.alive = false;
  if (G.missionIndex >= 0 && gen) {
    step = null;
    gen = MISSIONS[G.missionIndex].run();
    nextStep();
    ticker('Mission restarted');
  }
}

// ── rendering ────────────────────────────────────────────────────────────
export function render() {
  const r0 = performance.now();
  G.stats.drawCalls = 0;
  G.stats.objects = 0;
  ctx.clearRect(0, 0, CW, CH);

  if (G.mode === 'boot') { drawBoot(); G.stats.renderMs = performance.now() - r0; return; }
  if (G.mode === 'title') { drawTitle(); G.stats.renderMs = performance.now() - r0; return; }

  drawWorldView();

  if (G.mode !== 'wasted') {
    drawWaypoint();
    drawPickups();
    drawEntities();
    drawParticles();
  }
  drawLighting();
  drawHUD();

  if (G.mode === 'pause') drawPause();
  if (G.mode === 'cut') drawCut();
  if (G.mode === 'end') drawEnding();
  if (G.mode === 'wasted') drawWasted();
  if (G.showMap) drawFullMap();

  G.stats.renderMs = performance.now() - r0;
}

function drawBoot() {
  ctx.fillStyle = '#07060c';
  ctx.fillRect(0, 0, CW, CH);
  const p = Math.min(1, G.bootT / 1.2);
  ctx.fillStyle = '#ff4fa8';
  ctx.font = '700 12px "Helvetica Neue", Arial';
  ctx.textAlign = 'center';
  ctx.fillText('LEONIDA OS', CW / 2, 190);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.fillRect(CW / 2 - 120, 210, 240, 4);
  ctx.fillStyle = '#3ef0d0';
  ctx.shadowColor = '#3ef0d0'; ctx.shadowBlur = 14;
  ctx.fillRect(CW / 2 - 120, 210, 240 * p, 4);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ctx.font = '600 9px Arial';
  ctx.fillText('MOUNTING CART  ·  LEONIDA', CW / 2, 236);
  ctx.textAlign = 'left';
}

function drawTitle() {
  const g = ctx.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, '#2b0b3f');
  g.addColorStop(.45, '#7d1a6b');
  g.addColorStop(.75, '#e0407f');
  g.addColorStop(1, '#ff9a5c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, CH);

  // sun
  const sg = ctx.createRadialGradient(CW / 2, 330, 10, CW / 2, 330, 210);
  sg.addColorStop(0, 'rgba(255,240,170,.95)');
  sg.addColorStop(.5, 'rgba(255,150,110,.45)');
  sg.addColorStop(1, 'rgba(255,90,120,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 60, CW, 380);

  // palms
  const palm = (x, y, s) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(30,6,40,.88)';
    ctx.beginPath();
    ctx.moveTo(-14, 220); ctx.quadraticCurveTo(-26, 40, 8, -58);
    ctx.lineTo(34, -50); ctx.quadraticCurveTo(2, 40, 4, 220); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.translate(20, -56); ctx.rotate(-Math.PI * .95 + i * .47);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(72, -40, 150, 0);
      ctx.quadraticCurveTo(72, 18, 0, 0);
      ctx.fill(); ctx.restore();
    }
    ctx.restore();
  };
  palm(66, 150, 1.0); palm(140, 250, .62); palm(752, 136, .9); palm(700, 250, .6);

  // VI mark
  ctx.save();
  ctx.translate(CW / 2, 236);
  const vg = ctx.createLinearGradient(-160, -150, 160, 150);
  vg.addColorStop(0, '#79d1ff'); vg.addColorStop(.45, '#a06bff'); vg.addColorStop(1, '#ff9a3c');
  ctx.lineJoin = 'round';
  ctx.fillStyle = vg;
  ctx.strokeStyle = '#1a0722';
  ctx.lineWidth = 14;
  // I bar behind the wordmark
  ctx.beginPath();
  ctx.moveTo(96, -132); ctx.lineTo(178, -132); ctx.lineTo(178, 132); ctx.lineTo(96, 132); ctx.closePath();
  ctx.stroke(); ctx.fill();
  // V
  ctx.beginPath();
  ctx.moveTo(-186, -132); ctx.lineTo(-88, -132); ctx.lineTo(-10, 74); ctx.lineTo(68, -132);
  ctx.lineTo(166, -132); ctx.lineTo(42, 132); ctx.lineTo(-62, 132); ctx.closePath();
  ctx.stroke(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(CW / 2 + 10, 240);
  ctx.rotate(-.05);
  ctx.textAlign = 'center';
  ctx.font = '900 50px "Arial Black", Impact, sans-serif';
  ctx.lineJoin = 'round';
  const lines = ['grand', 'theft', 'auto'];
  lines.forEach((ln, i) => {
    const y = -44 + i * 42;
    ctx.strokeStyle = '#1a0722'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.strokeText(ln, 0, y);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
    ctx.strokeText(ln, 0, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(ln, 0, y);
  });
  ctx.restore();

  // title text
  const blink = Math.sin(G.t * 4) * .5 + .5;
  ctx.fillStyle = `rgba(255,255,255,${.55 + blink * .45})`;
  ctx.font = '800 16px "Helvetica Neue", Arial';
  ctx.fillText('PRESS  START', CW / 2, 386);
  ctx.fillStyle = 'rgba(255,255,255,.62)';
  ctx.font = '600 10px "Helvetica Neue", Arial';
  ctx.fillText('LEONIDA  ·  3DS BUILD  ·  C-STICK READY', CW / 2, 410);
  ctx.fillStyle = 'rgba(255,255,255,.42)';
  ctx.font = '500 9px "Helvetica Neue", Arial';
  ctx.fillText('WASD / STICK MOVE   ·   R SHOOT   ·   E ENTER CAR   ·   Q WEAPON   ·   M MAP', CW / 2, 442);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(0, 466, CW, 14);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.font = '600 8px Arial';
  ctx.fillText('FAN TRIBUTE BUILD  ·  NOT AFFILIATED WITH ROCKSTAR GAMES', 12, 476);
}

function drawWorldView() {
  const cam = G.cam;
  const sx = cam.x + (Math.random() - .5) * G.camShake;
  const sy = cam.y + (Math.random() - .5) * G.camShake;
  const vw = CW / cam.zoom, vh = CH / cam.zoom;
  const x0 = sx - vw / 2, y0 = sy - vh / 2;

  ctx.fillStyle = '#0f4f7d';
  ctx.fillRect(0, 0, CW, CH);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(G.world.canvas, x0, y0, vw, vh, 0, 0, CW, CH);
  G.stats.drawCalls++;
  G.world._view = { x0, y0, vw, vh, zoom: cam.zoom };
}

function w2s(x, y) {
  const v = G.world._view;
  return { x: (x - v.x0) * v.zoom, y: (y - v.y0) * v.zoom };
}

function drawWaypoint() {
  if (!G.waypoint) return;
  const p = w2s(G.waypoint.x, G.waypoint.y);
  const pulse = (Math.sin(G.t * 3) + 1) / 2;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = 'rgba(255,200,60,.9)';
  ctx.lineWidth = 3;
  const r = 18 + pulse * 10;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(255,200,60,.22)';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffc83c';
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(9, 0); ctx.lineTo(0, 16); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPickups() {
  for (const k of G.pickups) {
    const p = w2s(k.x, k.y);
    if (p.x < -30 || p.y < -30 || p.x > CW + 30 || p.y > CH + 30) continue;
    const b = Math.sin(k.t * 3) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + b);
    const col = k.kind === 'cash' ? '#5cf08a' : k.kind === 'health' ? '#ff5f7e' : '#ffd15c';
    ctx.shadowColor = col; ctx.shadowBlur = 14;
    ctx.fillStyle = col;
    if (k.kind === 'cash') { rr(ctx, -7, -7, 14, 14, 3); ctx.fill(); }
    else if (k.kind === 'health') { ctx.fillRect(-3, -8, 6, 16); ctx.fillRect(-8, -3, 16, 6); }
    else { rr(ctx, -6, -8, 12, 16, 2); ctx.fill(); }
    ctx.restore();
  }
}

function drawEntities() {
  const list = [];
  for (const c of G.cars) if (!c.exploded) list.push({ y: c.y, d: () => drawCar(c), o: c });
  for (const ped of G.peds) if (ped.alive) list.push({ y: ped.y, d: () => drawPerson(ped, false), o: ped });
  for (const c of G.cops) if (c.alive) list.push({ y: c.y, d: () => drawPerson(c, !!c.cop), o: c });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.d();
  if (G.mode !== 'wasted') drawPlayer();
  G.stats.objects = list.length;
}

function drawCar(c) {
  const p = w2s(c.x, c.y);
  if (!p.x || p.x < -120 || p.y < -120 || p.x > CW + 120 || p.y > CH + 120) return;
  const z = G.cam.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z, z);
  ctx.rotate(c.ang);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  rr(ctx, -c.l / 2 + 4, -c.w / 2 + 5, c.l, c.w, 8);
  ctx.fill();

  if (c.exploded) { ctx.restore(); return; }

  // body
  const bg = ctx.createLinearGradient(0, -c.w / 2, 0, c.w / 2);
  bg.addColorStop(0, '#ffffff44');
  bg.addColorStop(.18, c.color);
  bg.addColorStop(.85, c.color);
  bg.addColorStop(1, '#00000055');
  ctx.fillStyle = c.color;
  rr(ctx, -c.l / 2, -c.w / 2, c.l, c.w, 7);
  ctx.fill();
  ctx.fillStyle = bg;
  ctx.globalAlpha = .5;
  rr(ctx, -c.l / 2, -c.w / 2, c.l, c.w, 7);
  ctx.fill();
  ctx.globalAlpha = 1;

  // roof + windows
  ctx.fillStyle = 'rgba(18,24,40,.86)';
  rr(ctx, -c.l * .18, -c.w / 2 + 3, c.l * .40, c.w - 6, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(150,205,255,.30)';
  rr(ctx, -c.l * .14, -c.w / 2 + 4, c.l * .12, c.w - 8, 2);
  ctx.fill();
  rr(ctx, c.l * .16, -c.w / 2 + 4, c.l * .10, c.w - 8, 2);
  ctx.fill();

  // wheels
  ctx.fillStyle = '#14141a';
  const wx = c.l * .30, wy = c.w / 2 - 1;
  ctx.fillRect(-wx - 5, -wy - 2, 10, 4);
  ctx.fillRect(wx - 5, -wy - 2, 10, 4);
  ctx.fillRect(-wx - 5, wy - 2, 10, 4);
  ctx.fillRect(wx - 5, wy - 2, 10, 4);

  // headlights
  ctx.fillStyle = 'rgba(255,240,190,.9)';
  ctx.fillRect(c.l / 2 - 3, -c.w / 2 + 4, 3, 4);
  ctx.fillRect(c.l / 2 - 3, c.w / 2 - 8, 3, 4);
  ctx.fillStyle = 'rgba(255,80,80,.9)';
  ctx.fillRect(-c.l / 2, -c.w / 2 + 4, 3, 4);
  ctx.fillRect(-c.l / 2, c.w / 2 - 8, 3, 4);

  // police lights
  if (c.type === 'police') {
    const on = Math.floor(G.t * 6) % 2 === 0;
    ctx.fillStyle = on ? '#ff2d55' : '#2b3f7a';
    ctx.fillRect(-6, -c.w / 2 - 2, 12, 4);
    ctx.fillStyle = on ? '#2b3f7a' : '#2d7bff';
    ctx.fillRect(-6, c.w / 2 - 2, 12, 4);
    ctx.shadowColor = on ? '#ff2d55' : '#2d7bff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = on ? '#ff2d55' : '#2d7bff';
    ctx.fillRect(-6, -c.w / 2 - 2, 12, 4);
    ctx.shadowBlur = 0;
  }
  if (c.type === 'scooter') {
    ctx.fillStyle = '#c9b6ff';
    ctx.fillRect(-2, -1, 4, 3);
  }
  ctx.restore();
  G.stats.drawCalls++;
}

function drawPerson(e, cop) {
  const p = w2s(e.x, e.y);
  if (p.x < -60 || p.y < -60 || p.x > CW + 60 || p.y > CH + 60) return;
  const z = G.cam.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z, z);
  ctx.rotate(e.ang + Math.PI / 2);

  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(2, 4, 10, 7, 0, 0, TAU); ctx.fill();

  // body
  ctx.fillStyle = cop ? '#243a6b' : e.color;
  rr(ctx, -7, -8, 14, 16, 6);
  ctx.fill();
  // arms
  ctx.fillStyle = cop ? '#1b2d55' : e.color;
  ctx.fillRect(-9, -4, 3, 9);
  ctx.fillRect(6, -4, 3, 9);
  // head
  ctx.fillStyle = e.skin;
  ctx.beginPath(); ctx.arc(0, -9, 5.4, 0, TAU); ctx.fill();
  // cap / hair
  ctx.fillStyle = cop ? '#0f1c38' : 'rgba(20,16,24,.85)';
  ctx.beginPath(); ctx.arc(0, -10.4, 5.4, Math.PI, TAU); ctx.fill();
  // gun
  if (cop || e.hostile) {
    ctx.fillStyle = '#16161d';
    ctx.fillRect(4, -16, 3, 8);
  }
  ctx.restore();
  if (e === G.player) return;
  // life marker
}

function drawPlayer() {
  const p = G.player;
  if (p.car) return;
  const s = w2s(p.x, p.y);
  const z = G.cam.zoom;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(z, z);
  ctx.rotate(p.ang + Math.PI / 2);

  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(2, 5, 11, 7, 0, 0, TAU); ctx.fill();

  // body (white tank top, camo shorts)
  ctx.fillStyle = '#e8e2d3';
  rr(ctx, -7.5, -9, 15, 13, 6); ctx.fill();
  ctx.fillStyle = '#6f7a4a';
  rr(ctx, -7.5, 2, 15, 7, 3); ctx.fill();
  // arms
  ctx.fillStyle = '#d9b890';
  ctx.fillRect(-10, -6, 3.4, 9);
  ctx.fillRect(6.6, -6, 3.4, 9);
  // head
  ctx.fillStyle = '#d9b890';
  ctx.beginPath(); ctx.arc(0, -10, 5.6, 0, TAU); ctx.fill();
  // cap
  ctx.fillStyle = '#8e8a80';
  ctx.beginPath(); ctx.arc(0, -11, 5.8, Math.PI, TAU); ctx.fill();
  ctx.fillRect(-5.8, -12, 11.6, 2.4);
  // gun
  ctx.fillStyle = '#15151c';
  const rec = p.recoil * 3;
  ctx.fillRect(4 - rec, -19, 3.2, 9);
  ctx.restore();

  // aim laser
  ctx.save();
  ctx.strokeStyle = 'rgba(255,60,120,.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(s.x + Math.cos(p.aim) * 16 * z, s.y + Math.sin(p.aim) * 16 * z);
  ctx.lineTo(s.x + Math.cos(p.aim) * 260 * z, s.y + Math.sin(p.aim) * 260 * z);
  ctx.stroke();
  ctx.restore();
  G.stats.drawCalls++;
}

function drawParticles() {
  for (const q of G.parts) {
    const p = w2s(q.x, q.y);
    ctx.globalAlpha = Math.max(0, q.life / q.max);
    ctx.fillStyle = q.color;
    ctx.fillRect(p.x - q.size / 2, p.y - q.size / 2, q.size, q.size);
  }
  ctx.globalAlpha = 1;
  for (const b of G.bullets) {
    const p = w2s(b.x, b.y);
    const p2 = w2s(b.x - b.vx * .012, b.y - b.vy * .012);
    ctx.strokeStyle = b.hostile ? 'rgba(255,120,120,.9)' : 'rgba(255,235,150,.95)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p2.x, p2.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  }
}

function drawLighting() {
  const g = ctx.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, 'rgba(255,140,60,.16)');
  g.addColorStop(.45, 'rgba(255,90,140,.05)');
  g.addColorStop(1, 'rgba(40,10,60,.30)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, CH);

  const v = ctx.createRadialGradient(CW / 2, CH / 2, CH * .35, CW / 2, CH / 2, CH * .85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CW, CH);
}

// ── HUD ──────────────────────────────────────────────────────────────────
function drawHUD() {
  const p = G.player;

  // health / armor
  ctx.save();
  ctx.translate(18, 16);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  rr(ctx, -6, -6, 200, 44, 6); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,.13)';
  rr(ctx, 0, 0, 168, 11, 3); ctx.fill();
  const hg = ctx.createLinearGradient(0, 0, 168, 0);
  hg.addColorStop(0, '#49e08a'); hg.addColorStop(1, '#b6f05a');
  ctx.fillStyle = p.hp > 30 ? hg : '#ff4d5e';
  rr(ctx, 0, 0, Math.max(0, 168 * (p.hp / 100)), 11, 3); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,.13)';
  rr(ctx, 0, 15, 168, 7, 3); ctx.fill();
  ctx.fillStyle = '#4aa8ff';
  rr(ctx, 0, 15, Math.max(0, 168 * (p.armor / 100)), 7, 3); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,.62)';
  ctx.font = '700 9px "Helvetica Neue", Arial';
  ctx.fillText('JASON DUVAL', 0, 36);
  ctx.fillStyle = '#ffd15c';
  ctx.font = '700 10px "Helvetica Neue", Arial';
  ctx.fillText('LEONIDA', 96, 36);
  ctx.restore();

  // cash + wanted
  ctx.textAlign = 'right';
  ctx.font = '800 22px "Helvetica Neue", Arial';
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillText('$' + p.cash.toLocaleString(), CW - 17, 40);
  ctx.fillStyle = '#8ff0a8';
  ctx.fillText('$' + p.cash.toLocaleString(), CW - 18, 39);

  for (let i = 0; i < 5; i++) {
    drawStar(CW - 24 - i * 26, 60, 9, i < G.wanted);
  }

  // weapon
  ctx.textAlign = 'right';
  ctx.font = '700 11px "Helvetica Neue", Arial';
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillText(p.weapon === 'smg' ? 'SMG' : 'PISTOL', CW - 18, CH - 70);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.font = '700 10px "Helvetica Neue", Arial';
  ctx.fillText(p.ammo[p.weapon] + ' / ∞', CW - 18, CH - 56);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.font = '600 8px "Helvetica Neue", Arial';
  ctx.fillText('RADIO  ·  LEONIDA FM', CW - 18, CH - 40);

  // radar
  drawRadar();

  // objective banner
  if (G.objective && G.mode === 'play') {
    const w = 460;
    const x = CW / 2 - w / 2;
    ctx.fillStyle = 'rgba(6,4,12,.66)';
    rr(ctx, x, CH - 74, w, 46, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,79,168,.9)';
    ctx.fillRect(x, CH - 74, 3, 46);
    ctx.textAlign = 'center';
    if (G.missionTitle) {
      ctx.fillStyle = 'rgba(255,209,92,.9)';
      ctx.font = '700 8px "Helvetica Neue", Arial';
      ctx.fillText('M I S S I O N   ·   ' + G.missionTitle.toUpperCase(), CW / 2, CH - 58);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '700 12px "Helvetica Neue", Arial';
    ctx.fillText(G.objective, CW / 2, CH - 38);
  }

  // subtitle
  if (G.dialogue) {
    const [who, text] = G.dialogue.lines[G.dialogue.i];
    ctx.fillStyle = 'rgba(0,0,0,.72)';
    rr(ctx, CW / 2 - 330, CH - 138, 660, 58, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,79,168,.95)';
    ctx.fillRect(CW / 2 - 330, CH - 138, 3, 58);
    ctx.textAlign = 'left';
    ctx.font = '800 10px "Helvetica Neue", Arial';
    ctx.fillStyle = '#ffd15c';
    ctx.fillText(who, CW / 2 - 312, CH - 120);
    ctx.font = '600 13px "Helvetica Neue", Arial';
    ctx.fillStyle = '#f2eef8';
    ctx.fillText(text, CW / 2 - 312, CH - 102);
  }

  // ticker
  if (G.ticker) {
    ctx.textAlign = 'right';
    ctx.font = '700 11px "Helvetica Neue", Arial';
    ctx.fillStyle = `rgba(255,255,255,${clamp(G.tickerT, 0, 1)})`;
    ctx.fillText(G.ticker, CW - 18, 92);
  }

  ctx.textAlign = 'left';
}

function drawStar(x, y, r, on) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * .45 : r;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  if (on) {
    ctx.fillStyle = '#ffd15c';
    ctx.shadowColor = '#ffb300'; ctx.shadowBlur = 10;
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.30)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawRadar() {
  const R = 74, cx = 92, cy = CH - 92;
  const view = 560;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  ctx.fillStyle = '#0d2a44';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.drawImage(G.world.canvas, G.player.x - view / 2, G.player.y - view / 2, view, view, cx - R, cy - R, R * 2, R * 2);
  ctx.fillStyle = 'rgba(10,20,40,.18)';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // waypoint route
  if (G.waypoint) {
    const bx = cx + (G.waypoint.x - G.player.x) / view * R * 2;
    const by = cy + (G.waypoint.y - G.player.y) / view * R * 2;
    const d = Math.hypot(bx - cx, by - cy);
    const k = Math.min(1, (R - 14) / (d || 1));
    ctx.strokeStyle = 'rgba(255,210,90,.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + (bx - cx) * k, cy + (by - cy) * k); ctx.stroke();
    ctx.fillStyle = '#ffd15c';
    ctx.beginPath(); ctx.arc(cx + (bx - cx) * k, cy + (by - cy) * k, 5, 0, TAU); ctx.fill();
  }

  // cars
  for (const c of G.cars) {
    const dx = (c.x - G.player.x) / view * R * 2;
    const dy = (c.y - G.player.y) / view * R * 2;
    if (Math.hypot(dx, dy) > R - 4) continue;
    ctx.fillStyle = c.type === 'police' ? '#6fb0ff' : 'rgba(200,220,255,.5)';
    ctx.fillRect(cx + dx - 1.6, cy + dy - 1.6, 3.2, 3.2);
  }
  // cops
  for (const c of G.cops) {
    if (!c.alive) continue;
    const dx = (c.x - G.player.x) / view * R * 2;
    const dy = (c.y - G.player.y) / view * R * 2;
    if (Math.hypot(dx, dy) > R - 4) continue;
    ctx.fillStyle = '#4a7bff';
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 3, 0, TAU); ctx.fill();
  }
  ctx.restore();

  // frame
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,.75)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, R + 1, 0, TAU); ctx.stroke();

  // player arrow
  const a = G.player.ang;
  ctx.translate(cx, cy);
  ctx.rotate(a + Math.PI / 2);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();

  // north
  ctx.fillStyle = 'rgba(255,255,255,.65)';
  ctx.font = '800 9px "Helvetica Neue", Arial';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - R - 8);
  ctx.textAlign = 'left';
}

function drawFullMap() {
  ctx.fillStyle = 'rgba(4,2,10,.86)';
  ctx.fillRect(0, 0, CW, CH);
  const size = CH - 70;
  const x = CW / 2 - size / 2, y = 42;
  ctx.save();
  ctx.globalAlpha = .98;
  ctx.drawImage(G.world.canvas, x, y, size, size);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);

  const toMap = (wx, wy) => ({ x: x + (wx / 3000) * size, y: y + (wy / 3000) * size });
  const pp = toMap(G.player.x, G.player.y);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(pp.x, pp.y, 5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ff4fa8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pp.x, pp.y, 9 + Math.sin(G.t * 3) * 2, 0, TAU); ctx.stroke();
  if (G.waypoint) {
    const wp = toMap(G.waypoint.x, G.waypoint.y);
    ctx.fillStyle = '#ffd15c';
    ctx.beginPath(); ctx.arc(wp.x, wp.y, 5, 0, TAU); ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = '900 20px Impact, "Arial Black", sans-serif';
  ctx.fillText('LEONIDA', 22, 30);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.font = '600 9px "Helvetica Neue", Arial';
  ctx.fillText('SELECT / M  TO CLOSE', 130, 29);
  ctx.textAlign = 'left';
}

function drawPause() {
  ctx.fillStyle = 'rgba(4,2,10,.72)';
  ctx.fillRect(0, 0, CW, CH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '900 46px Impact, "Arial Black", sans-serif';
  ctx.fillText('PAUSED', CW / 2, 200);
  ctx.font = '600 12px "Helvetica Neue", Arial';
  ctx.fillStyle = 'rgba(255,255,255,.65)';
  const lines = [
    'START / ESC   RESUME',
    'WASD / STICK   MOVE AND DRIVE',
    'A   ACCELERATE     B   BRAKE / SPRINT',
    'E   ENTER OR EXIT CAR     Q   SWITCH WEAPON',
    'R / C-STICK   SHOOT AND AIM     M   MAP'
  ];
  lines.forEach((l, i) => ctx.fillText(l, CW / 2, 250 + i * 26));
  ctx.textAlign = 'left';
}

function drawCut() {
  ctx.fillStyle = 'rgba(6,2,12,.94)';
  ctx.fillRect(0, 0, CW, CH);
  ctx.fillStyle = '#ff4fa8';
  ctx.fillRect(0, 150, CW, 3);
  ctx.fillRect(0, 330, CW, 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '900 40px Impact, "Arial Black", sans-serif';
  ctx.fillText(G.cut.title, CW / 2, 214);
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.font = '600 13px "Helvetica Neue", Arial';
  G.cut.lines.forEach((l, i) => ctx.fillText(l, CW / 2, 252 + i * 24));
  ctx.fillStyle = 'rgba(255,209,92,.95)';
  ctx.font = '700 11px "Helvetica Neue", Arial';
  ctx.fillText('PRESS  A  TO  CONTINUE', CW / 2, 396);
  ctx.textAlign = 'left';
}

function drawEnding() {
  const t = G.endT;
  ctx.fillStyle = 'rgba(4,2,10,.92)';
  ctx.fillRect(0, 0, CW, CH);
  const g = ctx.createRadialGradient(CW / 2, 200, 20, CW / 2, 200, 380);
  g.addColorStop(0, 'rgba(255,79,168,.30)');
  g.addColorStop(1, 'rgba(255,79,168,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, CH);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '900 54px Impact, "Arial Black", sans-serif';
  ctx.fillText('THE END OF THE ROAD', CW / 2, 168);
  ctx.fillStyle = '#ffd15c';
  ctx.font = '700 11px "Helvetica Neue", Arial';
  ctx.fillText('GRAND THEFT AUTO VI  ·  3DS BUILD', CW / 2, 196);

  const lines = [
    'Jason and Lucia made it to the plane.',
    'What happened in Chapters 3, 4 and 5 stayed on the cutting room floor.',
    'Méndez never got the bag. The city never got the truth.',
    '',
    'STORY   Rockstar Games, abridged for 3DS',
    'ENGINE  Leonida Canvas',
    'CART    Super-Stable 3D',
    '',
    'MISSION PASSED'
  ];
  ctx.font = '600 12px "Helvetica Neue", Arial';
  for (let i = 0; i < lines.length; i++) {
    const y = 250 + i * 22 - Math.max(0, t * 6 - 160);
    if (y > 220 && y < 452) {
      ctx.fillStyle = i === 8 ? '#8ff0a8' : 'rgba(255,255,255,.72)';
      ctx.fillText(lines[i], CW / 2, y);
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.font = '700 10px "Helvetica Neue", Arial';
  ctx.fillText('PRESS  A  FOR FREE ROAM', CW / 2, 452);
  ctx.textAlign = 'left';
}

function drawWasted() {
  ctx.fillStyle = 'rgba(10,0,6,.82)';
  ctx.fillRect(0, 0, CW, CH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff3d5a';
  ctx.font = '900 64px Impact, "Arial Black", sans-serif';
  ctx.fillText('WASTED', CW / 2, CH / 2);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.font = '600 11px "Helvetica Neue", Arial';
  ctx.fillText('HOSPITAL BILL  $500', CW / 2, CH / 2 + 30);
  ctx.textAlign = 'left';
}

// ── state control ────────────────────────────────────────────────────────
export function startGame() {
  if (!G.world) initWorld();
  if (G.mode === 'title') {
    Sfx.resume();
    Sfx.ambient(true);
    G.mode = 'play';
    if (G.missionIndex < 0) {
      setTimeout(() => startMission(0), 900);
    }
  }
}
export function togglePause() {
  if (G.mode === 'play') {
    G.mode = 'pause';
    Sfx.engine(false, 0);
  } else if (G.mode === 'pause') {
    G.mode = 'play';
  }
}
export function boot() {
  initWorld();
  G.mode = 'boot';
}
export { G };
