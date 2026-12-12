// ── LEONIDA ENGINE / AUDIO ───────────────────────────────────────────────
// All sound is synthesised with WebAudio. No external files.

let ctx = null;
let master = null;
let muted = false;
let noise = null;

function makeNoise(c) {
  const len = c.sampleRate * 1.2;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    d[i] = last * 3.2;
  }
  return buf;
}

export const Sfx = {
  init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noise = makeNoise(ctx);
    this._engine();
    this._siren();
    this._pad();
  },
  resume() {
    if (!ctx) this.init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  },
  setMuted(m) {
    muted = m;
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.05);
  },
  get muted() { return muted; },

  _env(node, peak, a, d) {
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    node.connect(g);
    g.connect(master);
    return g;
  },

  _noiseBurst(dur, freq, q, peak, type = 'lowpass') {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    src.connect(f);
    this._env(f, peak, 0.004, dur);
    src.start();
    src.stop(ctx.currentTime + dur + 0.08);
  },

  shot() {
    if (!ctx) return;
    this._noiseBurst(0.16, 2400, 0.9, 0.5);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(180, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(48, ctx.currentTime + 0.13);
    this._env(o, 0.22, 0.005, 0.13);
    o.start();
    o.stop(ctx.currentTime + 0.2);
  },
  hit() {
    if (!ctx) return;
    this._noiseBurst(0.1, 700, 1.2, 0.35);
  },
  hurt() {
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.28);
    this._env(o, 0.22, 0.01, 0.26);
    o.start();
    o.stop(ctx.currentTime + 0.3);
  },
  pickup() {
    if (!ctx) return;
    [660, 990].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.07;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.26);
    });
  },
  step() {
    if (!ctx) return;
    this._noiseBurst(0.05, 420, 0.6, 0.08);
  },
  crash(power = 1) {
    if (!ctx) return;
    this._noiseBurst(0.22 * power, 300, 0.7, Math.min(0.5, 0.22 * power), 'bandpass');
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(90, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.2);
    this._env(o, 0.18 * power, 0.004, 0.2);
    o.start(); o.stop(ctx.currentTime + 0.24);
  },
  blip() {
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 880;
    this._env(o, 0.07, 0.005, 0.06);
    o.start(); o.stop(ctx.currentTime + 0.09);
  },
  wanted() {
    if (!ctx) return;
    [440, 330].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.13;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.10, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.22);
    });
  },
  missionDone() {
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.11;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.5);
    });
  },
  fail() {
    if (!ctx) return;
    [392, 311, 233].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.16;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.10, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + 0.45);
    });
  },

  // continuous engine
  _engine() {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 60;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 340;
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(master);
    o.start();
    this._eng = { o, f, g };
  },
  engine(on, speed = 0) {
    if (!this._eng) return;
    const t = ctx.currentTime;
    const e = this._eng;
    e.g.gain.setTargetAtTime(on ? 0.05 + speed * 0.10 : 0, t, 0.12);
    if (on) {
      e.o.frequency.setTargetAtTime(46 + speed * 120, t, 0.1);
      e.f.frequency.setTargetAtTime(280 + speed * 900, t, 0.1);
    }
  },

  _siren() {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 640;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g); g.connect(master);
    o.start();
    this._sir = { o, g };
  },
  siren(on) {
    if (!this._sir) return;
    const t = ctx.currentTime;
    this._sir.g.gain.setTargetAtTime(on ? 0.028 : 0, t, 0.2);
    if (on) {
      this._sir.o.frequency.cancelScheduledValues(t);
      this._sir.o.frequency.setValueAtTime(660, t);
      this._sir.o.frequency.linearRampToValueAtTime(920, t + 0.55);
      setTimeout(() => {
        if (!ctx) return;
        this._sir.o.frequency.linearRampToValueAtTime(660, ctx.currentTime + 0.55);
      }, 560);
    }
  },

  _pad() {
    const g = ctx.createGain();
    g.gain.value = 0;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.connect(f); f.connect(master);
    [55, 82.5, 110, 164.8].forEach((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = hz;
      o.detune.value = i * 4 - 6;
      const vg = ctx.createGain();
      vg.gain.value = 0.3 / (i + 1);
      o.connect(vg); vg.connect(g);
      o.start();
    });
    this._padG = g;
  },
  ambient(on) {
    if (!this._padG) return;
    this._padG.gain.setTargetAtTime(on ? 0.035 : 0, ctx.currentTime, 0.6);
  }
};
