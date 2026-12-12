// ── BOTTOM SCREEN / LOGO + PERFORMANCE MONITOR ───────────────────────────
const logoCanvas = document.getElementById('logoCanvas');
const lctx = logoCanvas.getContext('2d');
const W = 1160, H = 870;

const el = {
  cpu: document.getElementById('stCpu'),
  gpu: document.getElementById('stGpu'),
  fps: document.getElementById('stFps'),
  frame: document.getElementById('stFrame'),
  ping: document.getElementById('stPing'),
  draw: document.getElementById('stDraw'),
  obj: document.getElementById('stObj'),
  ram: document.getElementById('stRam'),
  clock: document.getElementById('stClock'),
  note: document.getElementById('stNote'),
  tag: document.getElementById('stFpsTag'),
  graph: document.getElementById('fpsGraph')
};
const gctx = el.graph.getContext('2d');

// ── logo ─────────────────────────────────────────────────────────────────
function palm(g, x, y, s, color, alpha) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.globalAlpha = alpha;
  g.fillStyle = color;
  // trunk
  g.beginPath();
  g.moveTo(-20, 260);
  g.quadraticCurveTo(-38, 50, 10, -70);
  g.lineTo(40, -62);
  g.quadraticCurveTo(2, 50, 4, 260);
  g.closePath();
  g.fill();
  // fronds
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * .95 + i * .42;
    g.save();
    g.translate(24, -68);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(90, -52, 190, 0);
    g.quadraticCurveTo(90, 22, 0, 0);
    g.fill();
    g.restore();
  }
  g.restore();
}

function viMark(g, cx, cy, s) {
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  const grad = g.createLinearGradient(-220, -260, 220, 260);
  grad.addColorStop(0, '#5fc2ff');
  grad.addColorStop(.34, '#9a6bff');
  grad.addColorStop(.66, '#ff5cae');
  grad.addColorStop(1, '#ffa23c');

  // V
  const v = [[-230, -250], [-96, -250], [0, 40], [96, -250], [230, -250], [74, 250], [-74, 250]];
  g.beginPath();
  v.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath();
  g.fillStyle = grad;
  g.strokeStyle = '#2a0a22';
  g.lineWidth = 26;
  g.lineJoin = 'round';
  g.stroke();
  g.fill();

  // I
  g.beginPath();
  g.moveTo(250, -250);
  g.lineTo(368, -250);
  g.lineTo(368, 250);
  g.lineTo(250, 250);
  g.closePath();
  g.strokeStyle = '#2a0a22';
  g.lineWidth = 26;
  g.stroke();
  g.fill();

  // inner highlight
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 5;
  g.stroke();
  g.restore();
}

function drawLogo() {
  const g = lctx;
  g.clearRect(0, 0, W, H);

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#ff6cb8');
  bg.addColorStop(.55, '#f0389b');
  bg.addColorStop(1, '#b31372');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const sun = g.createRadialGradient(W / 2, H * .46, 40, W / 2, H * .46, W * .52);
  sun.addColorStop(0, 'rgba(255,230,190,.55)');
  sun.addColorStop(.45, 'rgba(255,150,190,.22)');
  sun.addColorStop(1, 'rgba(255,110,170,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, W, H);

  palm(g, 120, 300, 1.0, '#d62a8c', .50);
  palm(g, 30, 380, .66, '#c72481', .40);
  palm(g, 1040, 285, .95, '#d62a8c', .50);
  palm(g, 1115, 390, .62, '#c72481', .40);

  viMark(g, W / 2 - 24, 232, .60);

  // wordmark
  g.save();
  g.translate(W / 2, 238);
  g.rotate(-.045);
  g.textAlign = 'center';
  g.font = '900 66px "Arial Black", Impact, "Helvetica Neue", sans-serif';
  g.lineJoin = 'round';
  const lines = [['grand', -38], ['theft', 15], ['auto', 68]];
  for (const [ln, y] of lines) {
    g.strokeStyle = '#1c0616';
    g.lineWidth = 9;
    g.strokeText(ln, 0, y);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.strokeText(ln, 0, y);
    g.fillStyle = '#ffffff';
    g.fillText(ln, 0, y);
  }
  g.restore();

  // subtle vignette + scanlines
  const vg = g.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(40,0,30,.45)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);

  g.globalAlpha = .05;
  g.fillStyle = '#000';
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  g.globalAlpha = 1;
}

// ── stats ────────────────────────────────────────────────────────────────
const hist = new Array(52).fill(60);
let fpsSmooth = 60;
let lastTick = 0;
let frames = 0;
let acc = 0;
let ping = null;
let battery = null;
let pingBusy = false;

function setVal(node, value, unit) {
  if (!node) return;
  node.innerHTML = value + (unit ? `<i>${unit}</i>` : '');
}

async function doPing() {
  if (pingBusy) return;
  pingBusy = true;
  const t0 = performance.now();
  try {
    await fetch(location.pathname + '?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
    ping = performance.now() - t0;
  } catch (e) {
    ping = null;
  }
  pingBusy = false;
}

export function initPerf() {
  drawLogo();
  setInterval(() => {
    const d = new Date();
    if (el.clock) el.clock.textContent = d.toTimeString().slice(0, 8);
  }, 1000);
  doPing();
  setInterval(doPing, 4000);

  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      const upd = () => { battery = Math.round(b.level * 100); };
      upd();
      b.addEventListener('levelchange', upd);
    }).catch(() => {});
  }
}

function drawGraph() {
  const g = gctx;
  const w = el.graph.width, h = el.graph.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.04)';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.08)';
  g.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const y = (h / 4) * i;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
  }
  const bw = w / hist.length;
  for (let i = 0; i < hist.length; i++) {
    const v = Math.min(120, hist[i]);
    const bh = (v / 120) * (h - 6);
    const x = i * bw;
    const good = v >= 52;
    const mid = v >= 30;
    g.fillStyle = good ? 'rgba(62,240,208,.85)' : mid ? 'rgba(255,194,75,.9)' : 'rgba(255,77,94,.9)';
    g.fillRect(x + .5, h - bh, bw - 1.2, bh);
  }
  g.strokeStyle = 'rgba(255,255,255,.25)';
  g.beginPath();
  const y60 = h - (60 / 120) * (h - 6);
  g.moveTo(0, y60); g.lineTo(w, y60);
  g.stroke();
}

export function tickPerf(frameMs, stats) {
  acc += frameMs;
  frames++;
  if (acc >= 300) {
    const fps = 1000 / (acc / frames);
    fpsSmooth = fpsSmooth * .55 + fps * .45;
    hist.push(fps);
    hist.shift();
    acc = 0; frames = 0;
    drawGraph();
  }
  if (performance.now() - lastTick < 120) return;
  lastTick = performance.now();

  const budget = Math.max(8, frameMs);
  const cpu = Math.min(100, ((stats.updateMs + stats.renderMs) / budget) * 100);
  const gpu = Math.min(100, (stats.renderMs / budget) * 100);

  setVal(el.cpu, Math.round(cpu), '%');
  setVal(el.gpu, Math.round(gpu), '%');
  setVal(el.fps, Math.round(fpsSmooth), 'fps');
  setVal(el.frame, frameMs.toFixed(1), 'ms');
  setVal(el.ping, ping == null ? '--' : Math.round(ping), 'ms');
  setVal(el.draw, stats.drawCalls, 'calls');
  setVal(el.obj, stats.objects, '');
  const mem = performance.memory;
  setVal(el.ram, mem ? Math.round(mem.usedJSHeapSize / 1048576) : '--', 'mb');

  if (el.tag) {
    el.tag.textContent = fpsSmooth >= 55 ? '60 V-SYNC' : fpsSmooth >= 30 ? '30 V-SYNC' : 'HEAVY DROP';
    el.tag.style.color = fpsSmooth >= 55 ? '#58e6c8' : fpsSmooth >= 30 ? '#ffc24b' : '#ff5f7e';
  }
  if (el.note) {
    el.note.textContent = '* GPU time from canvas pass · MEM ' +
      (mem ? Math.round(mem.jsHeapSizeLimit / 1048576) + ' MB cap' : 'n/a') +
      (battery != null ? ' · BAT ' + battery + '%' : '');
  }
}
