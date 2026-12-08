'use strict';
// Stałe, matematyka, wejście, dźwięk i zapis gry.

const TILE = 32;
const VIEW_W = 960;
const VIEW_H = 576;
const GRAV = 2200;
const FONT_TITLE = '"Caveat Brush", "Patrick Hand", "Comic Sans MS", cursive';
const FONT_BODY = '"Patrick Hand", "Comic Sans MS", cursive';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
const easeOut = t => 1 - Math.pow(1 - t, 3);

function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Deterministyczny generator (mulberry32) — ta sama grafika przy każdym uruchomieniu.
function rng(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return m + ':' + String(r).padStart(2, '0');
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- wejście
const Input = {
  keys: new Set(),
  pressed: new Set(),
  mouse: { x: -1, y: -1, down: false },
  clicked: false,
  touchDevice: false,
  touchPointers: new Map(),
  touchPressed: new Set(),
  map: {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'jump',
    KeyJ: 'attack', KeyZ: 'attack',
    KeyK: 'throw', KeyX: 'throw',
    KeyL: 'parry', KeyC: 'parry',
    ShiftLeft: 'dash', ShiftRight: 'dash',
    Enter: 'confirm', NumpadEnter: 'confirm',
    Escape: 'pause', KeyP: 'pause',
    KeyI: 'character', KeyG: 'collection',
    KeyM: 'mute', KeyR: 'reset',
    KeyF: 'forge', KeyQ: 'spirit', KeyE: 'talk',
    Backspace: 'undo', Delete: 'clear',
  },
  init(canvas) {
    this.touchDevice = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('touch-device', this.touchDevice);
    const syncOrientation = () => document.body.classList.toggle('portrait', innerHeight > innerWidth);
    syncOrientation();
    addEventListener('resize', syncOrientation);
    addEventListener('orientationchange', syncOrientation);
    addEventListener('keydown', e => {
      const a = this.map[e.code];
      if (a) e.preventDefault();
      Sfx.unlock();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (a) this.pressed.add(a);
      if (a === 'mute') Sfx.muted = !Sfx.muted;
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    const clearHeld = () => {
      this.keys.clear();
      this.touchPointers.clear();
      this.touchPressed.clear();
      this.mouse.down = false;
      this.clicked = false;
    };
    addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearHeld(); });
    const mobileControls = document.getElementById('mobile-controls');
    const releaseTouch = e => {
      if (!this.touchPointers.has(e.pointerId)) return;
      this.touchPointers.delete(e.pointerId);
    };
    mobileControls.addEventListener('pointerdown', e => {
      const button = e.target.closest('[data-action]');
      if (!button) return;
      e.preventDefault();
      e.stopPropagation();
      button.setPointerCapture(e.pointerId);
      this.touchPointers.set(e.pointerId, button.dataset.action);
      this.touchPressed.add(button.dataset.action);
      Sfx.unlock();
    });
    mobileControls.addEventListener('pointerup', releaseTouch);
    mobileControls.addEventListener('pointercancel', releaseTouch);
    mobileControls.addEventListener('lostpointercapture', releaseTouch);
    const toView = e => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) * VIEW_W) / r.width;
      this.mouse.y = ((e.clientY - r.top) * VIEW_H) / r.height;
    };
    // pointer events = mysz, rysik i palec
    canvas.addEventListener('pointermove', toView);
    canvas.addEventListener('pointerup', e => {
      toView(e);
      this.mouse.down = false;
    });
    canvas.addEventListener('pointercancel', () => (this.mouse.down = false));
    canvas.addEventListener('pointerdown', e => {
      toView(e);
      canvas.setPointerCapture(e.pointerId);
      this.mouse.down = true;
      this.clicked = true;
      Sfx.unlock();
    });
  },
  held(a) {
    for (const action of this.touchPointers.values()) if (action === a) return true;
    for (const k of this.keys) if (this.map[k] === a) return true;
    return false;
  },
  hit(a) {
    return this.pressed.has(a) || this.touchPressed.has(a);
  },
  endFrame() {
    this.pressed.clear();
    this.touchPressed.clear();
    this.clicked = false;
  },
};

// ---------------------------------------------------------------- dźwięk (syntezowany, bez plików)
const Sfx = {
  ctx: null,
  vol: 0.22,
  muted: false,
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        this.ctx = null;
      }
    } else if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(f1, f2, dur, type = 'square', v = 1, delay = 0) {
    const c = this.ctx;
    if (!c || this.muted) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
    g.gain.setValueAtTime(this.vol * v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  noise(dur, v = 1, freq = 1200) {
    const c = this.ctx;
    if (!c || this.muted) return;
    const t = c.currentTime;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(this.vol * v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  },
  play(name) {
    switch (name) {
      case 'jump': this.tone(280, 560, 0.1, 'square', 0.25); break;
      case 'slash': this.noise(0.12, 0.7, 2600); break;
      case 'throw': this.tone(1200, 600, 0.08, 'triangle', 0.4); break;
      case 'hit': this.noise(0.1, 0.9, 500); this.tone(220, 80, 0.12, 'sawtooth', 0.3); break;
      case 'kill': this.noise(0.25, 0.8, 300); this.tone(160, 50, 0.3, 'sawtooth', 0.35); break;
      case 'parry': this.tone(1500, 1900, 0.18, 'triangle', 0.7); this.tone(2300, 2800, 0.14, 'sine', 0.4); break;
      case 'whoosh': this.noise(0.08, 0.3, 4000); break;
      case 'dash': this.noise(0.22, 0.5, 700); break;
      case 'slide': this.noise(0.25, 0.3, 900); break;
      case 'pickup': this.tone(700, 1400, 0.12, 'sine', 0.5); this.tone(1050, 2100, 0.1, 'sine', 0.3, 0.06); break;
      case 'hurt': this.tone(320, 90, 0.25, 'sawtooth', 0.5); break;
      case 'death': this.tone(420, 50, 0.6, 'sawtooth', 0.5); this.noise(0.4, 0.5, 300); break;
      case 'alarm': this.tone(880, 880, 0.14, 'square', 0.35); this.tone(660, 660, 0.14, 'square', 0.35, 0.18); this.tone(880, 880, 0.14, 'square', 0.35, 0.36); break;
      case 'checkpoint': this.tone(520, 1040, 0.25, 'sine', 0.5); break;
      case 'crack': this.noise(0.16, 0.7, 3400); this.tone(900, 260, 0.12, 'square', 0.22); break;
      case 'select': this.tone(500, 650, 0.05, 'square', 0.2); break;
      case 'card': this.noise(0.18, 0.5, 3500); break;
      case 'levelup': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.18, 'triangle', 0.5, i * 0.09)); break;
      case 'boss': this.tone(90, 40, 0.9, 'sawtooth', 0.8); this.noise(0.8, 0.6, 150); break;
      case 'root': this.noise(0.3, 0.7, 200); this.tone(120, 60, 0.25, 'square', 0.3); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, 0.3, 'triangle', 0.5, i * 0.12)); break;
    }
  },
};

// ---------------------------------------------------------------- zapis
const Save = {
  KEY: 'talia-cienia-save-v1',
  data: null,
  fresh() {
    return { lvl: 1, xp: 0, maxHp: 3, maxChi: 50, perks: [], amulet: null, cleared: {}, trophies: {}, best: {}, scrolls: {}, ghost: {}, weapon: null, minis: {}, flags: {} };
  },
  load() {
    let d = null;
    try {
      d = JSON.parse(localStorage.getItem(this.KEY));
    } catch (e) {
      d = null;
    }
    this.data = Object.assign(this.fresh(), d || {});
  },
  write() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.data));
    } catch (e) {
      /* tryb prywatny / brak dostępu — gra działa dalej bez zapisu */
    }
  },
  reset() {
    this.data = this.fresh();
    this.write();
  },
};
