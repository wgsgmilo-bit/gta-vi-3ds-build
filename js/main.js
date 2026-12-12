// ── BOOT / SHELL WIRING ──────────────────────────────────────────────────
import { boot, update, render, setVirtual, setStick, G } from './game.js';
import { initPerf, tickPerf } from './perf.js';
import { Sfx } from './audio.js';

boot();
initPerf();
window.__G = G;

// ── shell buttons ────────────────────────────────────────────────────────
const shell = document.getElementById('shell');

document.querySelectorAll('[data-act]').forEach((btn) => {
  const a = btn.dataset.act;
  const press = (e) => {
    e.preventDefault();
    if (a === 'mute') {
      Sfx.resume();
      Sfx.setMuted(!Sfx.muted);
      const i = btn.querySelector('i');
      if (i) i.textContent = Sfx.muted ? 'OFF' : 'ON';
      return;
    }
    btn.classList.add('down');
    setVirtual(a, true);
    if (a === 'start' || a === 'select') setTimeout(() => setVirtual(a, false), 60);
  };
  const release = (e) => {
    if (e) e.preventDefault();
    btn.classList.remove('down');
    if (a !== 'start' && a !== 'select') setVirtual(a, false);
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', (e) => { if (!btn.dataset.act) return; if (e.buttons) release(e); });
});

// ── C-Stick ──────────────────────────────────────────────────────────────
const cstick = document.getElementById('cstick');
const nub = document.getElementById('nub');
let stickId = null;

function setNub(dx, dy) {
  nub.style.transform = `translate(${dx}px, ${dy}px)`;
}
cstick.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  stickId = e.pointerId;
  cstick.setPointerCapture(e.pointerId);
  moveStick(e);
});
cstick.addEventListener('pointermove', (e) => {
  if (stickId !== e.pointerId) return;
  moveStick(e);
});
function moveStick(e) {
  const r = cstick.getBoundingClientRect();
  let dx = (e.clientX - (r.left + r.width / 2)) / (r.width * .34);
  let dy = (e.clientY - (r.top + r.height / 2)) / (r.height * .34);
  const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  setNub(dx * 26, dy * 26);
  setStick(dx, dy);
}
function resetStick() {
  stickId = null;
  setNub(0, 0);
  setStick(0, 0);
}
cstick.addEventListener('pointerup', resetStick);
cstick.addEventListener('pointercancel', resetStick);
cstick.addEventListener('lostpointercapture', resetStick);

// ── scale the shell to the viewport ──────────────────────────────────────
function fit() {
  const s = Math.min(innerWidth / 1100, (innerHeight - 8) / 1190);
  shell.style.transform = `scale(${Math.max(.25, s)})`;
}
addEventListener('resize', fit);
fit();

// ── main loop ────────────────────────────────────────────────────────────
let last = performance.now();
let frameMs = 16.7;

function frame(now) {
  const raw = now - last;
  last = now;
  frameMs = frameMs * .8 + Math.min(raw, 120) * .2;

  const dt = Math.min(raw / 1000, .05);
  update(dt);
  render();
  tickPerf(frameMs, G.stats);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// unlock audio on first gesture anywhere
const unlock = () => {
  Sfx.resume();
  Sfx.ambient(true);
  removeEventListener('pointerdown', unlock);
  removeEventListener('keydown', unlock);
};
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
