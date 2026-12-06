'use strict';
// Grafika proceduralna: czarno-biały szkic kredką na szorstkim papierze.
// Wszystko rysowane kodem, bez plików graficznych. Jedyny kolor: czerwony akcent (szal, alarm).

const THEMES = {
  forest: {
    sky: ['#f3f1ec', '#e2e0da'], sun: '#8a8884',
    far: '#bdbbb6', mid: '#8f8d88', near: '#5c5a56',
    ground: '#9a9893', ground2: '#3a3936', top: '#2a2927', topHi: '#d8d6d0',
    ink: '#161616', accent: '#2b2b2b', gem: '#3a3a3a',
    bush: '#4a4946', bushHi: '#9a9893', mist: 'rgba(243,241,236,0.6)',
  },
  grove: {
    sky: ['#ebe9e3', '#cfcdc7'], sun: '#5a5856',
    far: '#a9a7a2', mid: '#7a7873', near: '#45433f',
    ground: '#85837e', ground2: '#2c2b29', top: '#1e1d1c', topHi: '#c9c7c1',
    ink: '#121212', accent: '#262626', gem: '#2e2e2e',
    bush: '#3c3b38', bushHi: '#85837e', mist: 'rgba(235,233,227,0.55)',
  },
};

const PAPER = '#efede7';
const PAPER_DARK = '#d2d0ca';
const INK = '#161616';
const WOOD = '#1f1f1f';

const Art = {
  paper: null,
  paperPattern: null,
  cache: {},
  init(ctx) {
    this.paper = makePaper();
    this.paperPattern = ctx.createPattern(this.paper, 'repeat');
    this.toothPattern = ctx.createPattern(makeTooth(), 'repeat');
    this.table = makeTable();
  },
};

// Szorstki papier: ziarno + włókna. Nakładany w trybie multiply na każdą klatkę.
function makePaper() {
  const c = makeCanvas(256, 256), x = c.getContext('2d'), r = rng(7);
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 150 + Math.floor(r() * 100);
    x.fillStyle = `rgba(${v},${v},${v},${0.2 + r() * 0.35})`;
    x.fillRect(r() * 256, r() * 256, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  x.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    x.strokeStyle = `rgba(110,110,110,${0.05 + r() * 0.1})`;
    x.lineWidth = 0.6 + r();
    x.beginPath();
    const sx = r() * 256, sy = r() * 256;
    x.moveTo(sx, sy);
    x.lineTo(sx + (r() - 0.5) * 50, sy + (r() - 0.5) * 50);
    x.stroke();
  }
  return c;
}

// "Ząbek" papieru: jasne drobinki i smugi, przez które prześwituje kartka spod kredki.
function makeTooth() {
  const c = makeCanvas(256, 256), x = c.getContext('2d'), r = rng(11);
  for (let i = 0; i < 1800; i++) {
    x.fillStyle = `rgba(250,249,245,${0.12 + r() * 0.4})`;
    x.fillRect(r() * 256, r() * 256, 1 + r() * 1.4, 1 + r());
  }
  x.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    x.strokeStyle = `rgba(250,249,245,${0.06 + r() * 0.16})`;
    x.lineWidth = 0.8 + r() * 1.2;
    const sx = r() * 256, sy = r() * 256, l = 4 + r() * 10;
    x.beginPath();
    x.moveTo(sx, sy);
    x.lineTo(sx + l * 0.6, sy - l * 0.8);
    x.stroke();
  }
  return c;
}

// Stół: ciemna kartka zamazana węglem.
function makeTable() {
  const c = makeCanvas(VIEW_W, VIEW_H), x = c.getContext('2d'), r = rng(42);
  x.fillStyle = '#2a2a29';
  x.fillRect(0, 0, VIEW_W, VIEW_H);
  hatchRect(x, 0, 0, VIEW_W, VIEW_H, r, { color: '#000', alpha: 0.35, gap: 5, len: 46, angle: -0.6, width: 2.2 });
  hatchRect(x, 0, 0, VIEW_W, VIEW_H, r, { color: '#5a5a58', alpha: 0.25, gap: 9, len: 40, angle: 0.5, width: 1.4 });
  const v = x.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 250, VIEW_W / 2, VIEW_H / 2, 620);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  x.fillStyle = v;
  x.fillRect(0, 0, VIEW_W, VIEW_H);
  grain(x, VIEW_W, VIEW_H, r, 0.5);
  return c;
}

// Linia kredką: dwa niedokładne pociągnięcia, jak przy szkicowaniu.
function inkLine(x, x0, y0, x1, y1, r, w = 2) {
  const a = x.globalAlpha;
  for (let k = 0; k < 2; k++) {
    x.lineWidth = w * (k ? 0.6 : 1);
    x.globalAlpha = a * (k ? 0.55 : 0.9);
    x.beginPath();
    const j = k ? 2.2 : 1;
    x.moveTo(x0 + (r() - 0.5) * j - (k ? 2 : 0), y0 + (r() - 0.5) * j);
    const mx = (x0 + x1) / 2 + (r() - 0.5) * 2 * j, my = (y0 + y1) / 2 + (r() - 0.5) * 2 * j;
    x.quadraticCurveTo(mx, my, x1 + (r() - 0.5) * j + (k ? 2 : 0), y1 + (r() - 0.5) * j);
    x.stroke();
  }
  x.globalAlpha = a;
}

// Kreskowanie krótkimi pociągnięciami kredki w prostokącie (zwykle w obrębie clip()).
function hatchRect(x, x0, y0, w, h, r, o) {
  const gap = o.gap || 6, len = o.len || 18, ang = o.angle ?? -0.9;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  x.save();
  x.strokeStyle = o.color;
  x.lineCap = 'round';
  for (let yy = y0 - len; yy < y0 + h + len; yy += gap) {
    for (let xx = x0 - len; xx < x0 + w + len; xx += len * 0.8) {
      const px = xx + (r() - 0.5) * len * 0.6, py = yy + (r() - 0.5) * gap;
      const l = len * (0.6 + r() * 0.6);
      x.globalAlpha = o.alpha * (0.45 + r() * 0.55);
      x.lineWidth = (o.width || 1.3) * (0.6 + r() * 0.8);
      x.beginPath();
      x.moveTo(px - (dx * l) / 2, py - (dy * l) / 2);
      x.lineTo(px + (dx * l) / 2, py + (dy * l) / 2);
      x.stroke();
    }
  }
  x.restore();
}

// Ziarno kredki: wybija drobne dziurki w narysowanym kolorze (papier prześwituje).
// Operuje bezpośrednio na pikselach (kanał alfa) — tysiące razy szybciej niż fillRect w destination-out.
function grain(x, w, h, r, amount = 1) {
  w = Math.floor(w);
  h = Math.floor(h);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  const n = Math.floor((w * h * amount) / 30);
  for (let i = 0; i < n; i++) {
    const px = Math.floor(r() * w), py = Math.floor(r() * h);
    const keep = 1 - (0.15 + r() * 0.45);
    const sw = r() < 0.5 ? 1 : 2, sh = r() < 0.7 ? 1 : 2;
    for (let yy = py; yy < py + sh && yy < h; yy++) {
      for (let xx = px; xx < px + sw && xx < w; xx++) d[(yy * w + xx) * 4 + 3] *= keep;
    }
  }
  x.putImageData(img, 0, 0);
}

// Okrąg kreślony kredką kilka razy.
function scribbleCircle(x, cx, cy, rad, r, w = 1.6, passes = 3) {
  x.lineCap = 'round';
  for (let k = 0; k < passes; k++) {
    x.lineWidth = w * (0.6 + r() * 0.6);
    x.beginPath();
    const a0 = r() * 6.28, rr = rad + (r() - 0.5) * 4;
    for (let a = 0; a <= 6.6; a += 0.25) x.lineTo(cx + Math.cos(a0 + a) * (rr + (r() - 0.5) * 2), cy + Math.sin(a0 + a) * (rr + (r() - 0.5) * 2));
    x.stroke();
  }
}

// ---------------------------------------------------------------- tło (parallax, zapętlone)
function periodicRidge(x, W, base, parts) {
  let y = base;
  for (const p of parts) y -= p.a * (p.abs ? Math.abs(Math.sin((Math.PI * p.f * x) / W + p.p)) : Math.sin((2 * Math.PI * p.f * x) / W + p.p));
  return y;
}

function makeLayers(t, seed) {
  const key = 'layers' + seed + t.far;
  if (Art.cache[key]) return Art.cache[key];
  const r = rng(seed * 97 + 3);
  const W = VIEW_W, H = VIEW_H;

  // góry: kontur + rzadkie kreskowanie
  const far = makeCanvas(W, H), fx = far.getContext('2d');
  for (let k = 0; k < 2; k++) {
    const parts = [
      { a: 50 + r() * 30, f: 1, p: r() * 6 },
      { a: 60 + r() * 40, f: 3 + k, p: r() * 6, abs: true },
      { a: 15, f: 9, p: r() * 6 },
    ];
    const base = H * (0.58 + k * 0.1);
    const ridge = () => {
      fx.beginPath();
      fx.moveTo(0, H);
      for (let px = 0; px <= W; px += 8) fx.lineTo(px, periodicRidge(px, W, base, parts));
      fx.lineTo(W, H);
      fx.closePath();
    };
    fx.save();
    ridge();
    fx.clip();
    fx.fillStyle = t.sky[0];
    fx.fillRect(0, 0, W, H);
    hatchRect(fx, 0, 0, W, H, r, { color: k ? t.mid : t.far, alpha: k ? 0.32 : 0.22, gap: k ? 8 : 11, len: 16, angle: k ? -1.0 : -0.75, width: 1 });
    fx.restore();
    fx.strokeStyle = t.ink;
    fx.globalAlpha = k ? 0.55 : 0.35;
    for (let pass = 0; pass < 2; pass++) {
      fx.lineWidth = pass ? 0.8 : 1.6;
      fx.beginPath();
      for (let px = 0; px <= W; px += 8) fx.lineTo(px, periodicRidge(px, W, base, parts) + (r() - 0.5) * 2.5);
      fx.stroke();
    }
    fx.globalAlpha = 1;
  }
  fx.globalAlpha = 1;
  grain(fx, W, H, r, 0.6);

  // drzewa
  const mid = makeCanvas(W, H), mx = mid.getContext('2d');
  const trees = [];
  for (let i = 0; i < 9; i++) trees.push({ x: r() * W, h: 160 + r() * 140, s: 30 + r() * 30 });
  for (const tr of trees) {
    for (const ox of [-W, 0, W]) drawTree(mx, tr.x + ox, H, tr.h, tr.s, t, rng(Math.floor(tr.x * 100)));
  }
  const mg = mx.createLinearGradient(0, H * 0.55, 0, H);
  mg.addColorStop(0, 'rgba(0,0,0,0)');
  mg.addColorStop(1, t.mist);
  mx.fillStyle = mg;
  mx.fillRect(0, 0, W, H);
  grain(mx, W, H, r, 0.6);

  // bambusy
  const near = makeCanvas(W, H), nx = near.getContext('2d');
  for (let i = 0; i < 7; i++) {
    const bx = r() * W, bw = 7 + r() * 5, lean = (r() - 0.5) * 30, sd = Math.floor(r() * 1e6);
    for (const ox of [-W, 0, W]) drawBamboo(nx, bx + ox, bw, lean, H, t, rng(sd));
  }
  grain(nx, W, H, r, 0.8);
  const res = [
    { c: far, f: 0.12 },
    { c: mid, f: 0.3 },
    { c: near, f: 0.55 },
  ];
  Art.cache[key] = res;
  return res;
}

function drawTree(x, tx, H, h, s, t, r) {
  x.strokeStyle = t.mid;
  x.globalAlpha = 0.7;
  const top = tx + (r() - 0.5) * 20;
  for (let k = 0; k < 2; k++) {
    x.lineWidth = k ? 2 : 5;
    x.beginPath();
    x.moveTo(tx + k * 3, H);
    x.quadraticCurveTo(tx + (r() - 0.5) * 30, H - h * 0.5, top, H - h);
    x.stroke();
  }
  // korona: kreskowane koła z konturem
  const blobs = [];
  for (let i = 0; i < 6; i++) blobs.push([top + (r() - 0.5) * s * 2, H - h + (r() - 0.5) * s * 1.2, s * (0.6 + r() * 0.5)]);
  x.save();
  x.beginPath();
  for (const [bx, by, br] of blobs) {
    x.moveTo(bx + br, by);
    x.arc(bx, by, br, 0, Math.PI * 2);
  }
  x.clip();
  x.globalAlpha = 1;
  x.fillStyle = t.sky[0];
  x.fillRect(top - s * 3, H - h - s * 2.5, s * 6, s * 5);
  hatchRect(x, top - s * 3, H - h - s * 2.5, s * 6, s * 5, r, { color: t.mid, alpha: 0.4, gap: 6, len: 12, angle: -0.9 });
  x.restore();
  x.strokeStyle = t.mid;
  x.globalAlpha = 0.6;
  for (const [bx, by, br] of blobs) {
    x.beginPath();
    x.arc(bx, by, br, Math.PI * 1.05, Math.PI * 1.95);
    x.lineWidth = 1.3;
    x.stroke();
  }
  x.globalAlpha = 1;
}

function drawBamboo(x, bx, bw, lean, H, t, r) {
  x.strokeStyle = t.near;
  x.fillStyle = t.near;
  const seg = 70 + r() * 30;
  for (let y = H + 10; y > -seg; y -= seg) {
    const k0 = (H - y) / H, k1 = (H - y + seg - 4) / H;
    const ax = bx + lean * k0, bxx = bx + lean * k1, yt = y - seg + 4;
    // dwie krawędzie łodygi + kreskowanie w środku
    x.globalAlpha = 0.85;
    inkLine(x, ax, y, bxx, yt, r, 1.8);
    inkLine(x, ax + bw, y, bxx + bw, yt, r, 1.8);
    x.globalAlpha = 0.5;
    for (let yy = y - 4; yy > yt; yy -= 5) {
      const kx = lean * ((H - yy) / H);
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(bx + kx + 1, yy + (r() - 0.5) * 2);
      x.lineTo(bx + kx + bw * (0.5 + r() * 0.4), yy - 3);
      x.stroke();
    }
    x.globalAlpha = 0.9;
    inkLine(x, bxx - 2, yt, bxx + bw + 2, yt, r, 2.2);
    if (r() < 0.45) {
      // liście: kontur kredką
      const lx = bxx + bw / 2, ly = yt;
      for (let j = 0; j < 3; j++) {
        const a = (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.6);
        x.save();
        x.translate(lx, ly);
        x.rotate(a + Math.PI / 2);
        x.globalAlpha = 0.7;
        x.lineWidth = 1.4;
        x.beginPath();
        x.ellipse(0, 22, 4, 22, 0, 0, Math.PI * 2);
        x.stroke();
        x.globalAlpha = 0.35;
        x.fill();
        x.restore();
      }
    }
  }
  x.globalAlpha = 1;
}

function drawBackground(ctx, t, camX, layers, time, amb) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, t.sky[0]);
  g.addColorStop(1, t.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // słońce narysowane kredką (stała losowość, żeby nie migotało)
  ctx.save();
  ctx.strokeStyle = t.sun;
  ctx.globalAlpha = 0.6;
  scribbleCircle(ctx, VIEW_W * 0.72, 130, 62, rng(5), 1.8, 3);
  ctx.restore();
  if (amb) amb.drawSky(ctx, camX);
  layers.forEach((l, i) => {
    if (i === 2 && amb) amb.drawMid(ctx, camX);
    const off = -((camX * l.f) % VIEW_W);
    // drzewa i bambusy kołyszą się od podstawy (pochylenie warstwy)
    const sway = i === 0 ? 0 : Math.sin(time * (i === 2 ? 0.8 : 0.5) + i) * (i === 2 ? 0.018 : 0.007) + (amb ? amb.wind * 0.006 * i : 0);
    ctx.save();
    ctx.globalAlpha = l.f > 0.5 ? 0.6 : 1;
    ctx.translate(0, VIEW_H);
    ctx.transform(1, 0, sway, 1, 0, 0);
    ctx.translate(0, -VIEW_H);
    ctx.drawImage(l.c, off, 0);
    ctx.drawImage(l.c, off + VIEW_W, 0);
    ctx.restore();
  });
}

// ---------------------------------------------------------------- teren
function makeTerrain(L, t) {
  const c = makeCanvas(L.pw, L.ph), x = c.getContext('2d'), r = rng(L.w * 31 + L.h);
  const S = (tx, ty) => L.solid(tx, ty);
  x.fillStyle = t.ground;
  for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) if (S(tx, ty)) x.fillRect(tx * TILE, ty * TILE, TILE, TILE);

  // gęste kreskowanie kredką w obrębie skały (krzyżowe, ciemniejsze w głębi).
  // Kreski na osobnym płótnie przycięte maską (destination-in) — dużo szybsze niż clip() z setek prostokątów.
  const hc = makeCanvas(L.pw, L.ph), hx = hc.getContext('2d');
  hatchRect(hx, 0, 0, L.pw, L.ph, r, { color: t.ground2, alpha: 0.7, gap: 5, len: 20, angle: -0.85, width: 1.4 });
  hatchRect(hx, 0, L.ph * 0.6, L.pw, L.ph * 0.4, r, { color: t.ground2, alpha: 0.5, gap: 7, len: 18, angle: 0.7, width: 1.2 });
  hx.globalCompositeOperation = 'destination-in';
  hx.drawImage(c, 0, 0);
  x.drawImage(hc, 0, 0);
  grain(x, L.pw, L.ph, r, 0.9);

  // krawędzie: trawa i tusz
  x.strokeStyle = t.ink;
  x.lineCap = 'round';
  for (let ty = 0; ty < L.h; ty++) {
    for (let tx = 0; tx < L.w; tx++) {
      if (!S(tx, ty)) continue;
      const px = tx * TILE, py = ty * TILE;
      if (!S(tx, ty - 1) && ty > 0) {
        x.fillStyle = t.top;
        x.fillRect(px, py, TILE, 7);
        x.fillStyle = t.topHi;
        x.globalAlpha = 0.6;
        x.fillRect(px, py, TILE, 2);
        x.globalAlpha = 1;
        x.strokeStyle = t.top;
        for (let k = 0; k < 3; k++) {
          const gx = px + 4 + r() * 24;
          inkLine(x, gx, py + 1, gx + (r() - 0.5) * 6, py - 4 - r() * 6, r, 1.5);
        }
        x.strokeStyle = t.ink;
        inkLine(x, px, py, px + TILE, py, r, 2.6);
      }
      if (!S(tx - 1, ty) && tx > 0) inkLine(x, px, py, px, py + TILE, r, 2);
      if (!S(tx + 1, ty) && tx < L.w - 1) inkLine(x, px + TILE, py, px + TILE, py + TILE, r, 2);
      if (!S(tx, ty + 1) && ty < L.h - 1) inkLine(x, px, py + TILE, px + TILE, py + TILE, r, 2);
    }
  }

  // kładki i kolce
  for (let ty = 0; ty < L.h; ty++) {
    for (let tx = 0; tx < L.w; tx++) {
      const tl = L.tile(tx, ty), px = tx * TILE, py = ty * TILE;
      if (tl === '=' && !L.crumble.has(tx + ',' + ty)) {
        x.fillStyle = '#5a5a5a';
        x.fillRect(px, py, TILE, 9);
        x.fillStyle = '#797979';
        x.fillRect(px, py, TILE, 2);
        x.strokeStyle = t.ink;
        inkLine(x, px, py, px + TILE, py, r, 1.6);
        inkLine(x, px, py + 9, px + TILE, py + 9, r, 1.6);
        inkLine(x, px + 16, py + 1, px + 16, py + 8, r, 1);
        if (L.tile(tx - 1, ty) !== '=') inkLine(x, px + 3, py + 9, px + 10, py + 22, r, 2);
        if (L.tile(tx + 1, ty) !== '=') inkLine(x, px + TILE - 3, py + 9, px + TILE - 10, py + 22, r, 2);
      } else if (tl === '^') {
        x.fillStyle = t.ground2;
        x.fillRect(px, py + 26, TILE, 6);
        for (let k = 0; k < 4; k++) {
          const sx = px + 2 + k * 7.5;
          x.fillStyle = '#9a9a9a';
          x.beginPath();
          x.moveTo(sx, py + 32);
          x.lineTo(sx + 3.5, py + 8 + r() * 4);
          x.lineTo(sx + 7, py + 32);
          x.closePath();
          x.fill();
          x.strokeStyle = t.ink;
          x.lineWidth = 1.3;
          x.stroke();
          x.fillStyle = '#dbdad6';
          x.fillRect(sx + 2.8, py + 10, 1.5, 5);
        }
      }
    }
  }
  return c;
}

function makeBushes(L, t) {
  const c = makeCanvas(L.pw, L.ph), x = c.getContext('2d'), r = rng(L.w * 13);
  const blobs = [];
  for (const k of L.bush) {
    const [tx, ty] = k.split(',').map(Number);
    for (let i = 0; i < 4; i++) {
      blobs.push({ x: tx * TILE + 4 + r() * 24, y: (ty + 1) * TILE - 12 - r() * 26, rr: 13 + r() * 9 });
    }
  }
  const path = () => {
    x.beginPath();
    for (const b of blobs) {
      x.moveTo(b.x + b.rr, b.y);
      x.arc(b.x, b.y, b.rr, 0, Math.PI * 2);
    }
  };
  // kontur pod spodem (wewnętrzne łuki znikną pod wypełnieniem)
  x.strokeStyle = t.ink;
  x.lineWidth = 3.5;
  for (const b of blobs) scribbleCircle(x, b.x, b.y, b.rr, r, 2.2, 2);
  x.fillStyle = PAPER;
  path();
  x.fill();
  x.save();
  path();
  x.clip();
  for (const b of blobs) {
    x.fillStyle = t.bush;
    x.globalAlpha = 0.25;
    x.fillRect(b.x - b.rr, b.y - b.rr * 0.2, b.rr * 2, b.rr * 1.4);
  }
  x.globalAlpha = 1;
  for (const b of blobs) {
    const bx = b.x - b.rr, by = b.y - b.rr, d = b.rr * 2;
    hatchRect(x, bx, by, d, d, r, { color: t.bush, alpha: 0.9, gap: 4, len: 12, angle: -1.1, width: 1.6 });
    hatchRect(x, bx, by, d, d, r, { color: t.bush, alpha: 0.5, gap: 6, len: 10, angle: 0.6, width: 1.2 });
  }
  x.restore();
  // drobne listki-kreski na wierzchu
  x.strokeStyle = t.ink;
  for (const b of blobs) {
    x.globalAlpha = 0.6;
    x.lineWidth = 1.2;
    x.beginPath();
    x.arc(b.x, b.y, b.rr - 2, Math.PI * 1.15, Math.PI * 1.6);
    x.stroke();
  }
  x.globalAlpha = 1;
  grain(x, L.pw, L.ph, r, 0.5);
  return c;
}

// ---------------------------------------------------------------- postacie
const NINJA_BODY = '#1d1d1d';
const SCARF = '#c8323a';

// Wstęga opaski: zwężający się pasek materiału wzdłuż punktów (od węzła do końca).
function drawScarf(ctx, pts, alpha = 1, w0 = 3.4) {
  const n = pts.length;
  if (n < 2) return;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const d = Math.hypot(nx, ny) || 1;
    // lekkie skręcanie wstęgi — szerokość "oddycha" wzdłuż długości
    const w = w0 * (1 - (i / (n - 1)) * 0.7) * (0.75 + 0.25 * Math.abs(Math.cos(i * 0.9)));
    nx = (nx / d) * w;
    ny = (ny / d) * w;
    L.push([pts[i].x + nx * 0.5, pts[i].y + ny * 0.5]);
    R.push([pts[i].x - nx * 0.5, pts[i].y - ny * 0.5]);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  // ścięty koniec wstęgi
  ctx.lineTo(pts[n - 1].x + (pts[n - 1].x - pts[n - 2].x) * 0.6, pts[n - 1].y + (pts[n - 1].y - pts[n - 2].y) * 0.6);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fillStyle = SCARF;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,12,16,0.7)';
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

// Dwuczłonowa kończyna (IK): zwraca staw (kolano/łokieć) dla celu (tx,ty).
// bend = 1 → staw wypchnięty do przodu (+x), -1 → do tyłu.
function ik2(ax, ay, tx, ty, l1, l2, bend) {
  let dx = tx - ax, dy = ty - ay;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01;
  if (d > max) {
    tx = ax + (dx / d) * max;
    ty = ay + (dy / d) * max;
    dx = tx - ax;
    dy = ty - ay;
    d = max;
  }
  d = Math.max(d, 0.01);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const ang = Math.atan2(dy, dx) - a * bend;
  return { jx: ax + Math.cos(ang) * l1, jy: ay + Math.sin(ang) * l1, tx, ty };
}

function drawLimb(ctx, ax, ay, j, w, col, foot) {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(j.jx, j.jy);
  ctx.lineTo(j.tx, j.ty);
  if (foot) ctx.lineTo(j.tx + 3.5, j.ty);
  ctx.stroke();
}

// Nogi przeciwnika z kolanami; f = kierunek patrzenia (kolana do przodu).
function drawWalkLegs(ctx, hipY, ph, moving, f, col, w) {
  for (const o of [0, Math.PI]) {
    const a = ph + o, c = Math.cos(a);
    const fx = moving ? Math.sin(a) * 8 : o ? -4 : 4;
    const fy = moving && c > 0 ? -c * 5 : 0;
    const j = ik2(0, hipY, fx * f, fy, 10, 10, f);
    drawLimb(ctx, 0, hipY, j, w, col, false);
  }
}

const NINJA_BACK = '#2e2e2e';

// Ninja na szkielecie. Lokalnie +x = przód (lustro przez scale(f)).
// pose: phase, speed (0–1), lean, vy, air, low, slide, dash, attack, attackProg, parry, hurt, squash, t, scale, noKatana
function drawNinjaFigure(ctx, cx, fy, f, pose) {
  const BODY = pose.body || NINJA_BODY, BACK = pose.back || NINJA_BACK, BAND = pose.band || SCARF;
  const s = pose.scale || 1;
  const t = pose.t ?? performance.now() / 1000;
  const sp = pose.speed ?? (pose.run ? 1 : 0);
  const ph = pose.phase ?? pose.run ?? 0;
  const vy = pose.vy || 0;
  ctx.save();
  ctx.translate(cx, fy);
  ctx.scale(s * f, s);
  if (pose.squash) ctx.scale(1 + pose.squash * 0.6, 1 - pose.squash);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let lean = pose.lean || 0;
  let hipY = -19, feet, hands = null;
  if (pose.slide) {
    hipY = -8;
    lean = -1.05;
    feet = [[15, 0], [3, -1]];
  } else if (pose.dash) {
    lean = 0.6;
    feet = [[7, -7], [-11, -3]];
  } else if (pose.low) {
    hipY = -12;
    lean = Math.max(lean, 0.35);
    const st = sp * 5;
    feet = [[7 + Math.sin(ph) * st, 0], [-6 - Math.sin(ph) * st, 0]];
  } else if (pose.air) {
    const tuck = clamp(-vy / 700, 0, 1), fall = clamp(vy / 600, 0, 1);
    feet = [[7 * tuck + 3 * fall, -10 * tuck + 1 * fall], [-5 * tuck - 4 * fall, -3 * tuck]];
  } else if (sp > 0.05) {
    // cykl biegu: stopa w fazie przenoszenia się unosi, biodro podskakuje dwa razy na cykl
    const st = 4 + 8 * sp, lift = 2 + 7 * sp;
    hipY += -Math.abs(Math.cos(ph)) * 2.2 * sp + 1.2 * sp;
    feet = [0, Math.PI].map(o => {
      const a = ph + o, c = Math.cos(a);
      return [Math.sin(a) * st, c > 0 ? -c * lift : 0];
    });
  } else {
    hipY += Math.sin(t * 2.4) * 0.5;
    feet = [[5, 0], [-4, 0]];
  }
  if (pose.hurt) lean = -0.35;

  const dx = Math.sin(lean), dy = -Math.cos(lean);
  const px = -dy, py = dx;
  const hip = [0, hipY];
  const sh = [dx * 16, hipY + dy * 16];
  const head = [dx * 24.5, hipY + dy * 24.5];

  if (pose.attack) {
    const a = lerp(-1.9, 0.6, easeOut(pose.attackProg ?? 0.6));
    hands = [[sh[0] + Math.cos(a) * 15, sh[1] + Math.sin(a) * 15], [sh[0] - 7, sh[1] + 9]];
  } else if (pose.parry) hands = [[sh[0] + 10, sh[1] - 5], [sh[0] + 6, sh[1] + 5]];
  else if (pose.slide) hands = [[sh[0] + 10, sh[1] + 2], [-13, -1]];
  else if (pose.dash) hands = [[sh[0] - 13, sh[1] + 5], [sh[0] - 11, sh[1] + 9]];
  else if (pose.hurt) hands = [[sh[0] + 9, sh[1] - 6], [sh[0] - 9, sh[1] - 4]];
  else if (pose.air) hands = vy < 0 ? [[sh[0] + 7, sh[1] - 9], [sh[0] - 8, sh[1] - 3]] : [[sh[0] + 12, sh[1] - 2], [sh[0] - 11, sh[1]]];
  else if (pose.low) hands = [[sh[0] + 9, sh[1] + 8], [sh[0] + 3, sh[1] + 11]];
  else if (sp > 0.05) {
    // ręce przeciwnie do nóg
    hands = [Math.PI, 0].map(o => {
      const a = ph + o;
      return [sh[0] + 1 + Math.sin(a) * 9 * sp, sh[1] + 12 - Math.max(0, Math.cos(a)) * 4 * sp];
    });
  } else {
    const br = Math.sin(t * 2.4 + 0.6) * 0.5;
    hands = [[sh[0] + 3, sh[1] + 13 + br], [sh[0] - 2, sh[1] + 13 + br]];
  }

  const legs = feet.map((ft, i) => ik2(hip[0] + (i ? -1.5 : 1.5), hip[1], ft[0], ft[1], 10.5, 10.5, 1));
  const arms = hands.map(hd => ik2(sh[0], sh[1], hd[0], hd[1], 8, 8.5, -1));

  // tylne kończyny ciemniejsze — głębia
  drawLimb(ctx, hip[0] - 1.5, hip[1], legs[1], 5.5, BACK, true);
  drawLimb(ctx, sh[0], sh[1], arms[1], 4.2, BACK, false);
  if (!pose.noKatana) {
    ctx.strokeStyle = '#363636';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hip[0] - px * 10 + dx * 2, hip[1] - py * 10 + dy * 2);
    ctx.lineTo(sh[0] + px * 3 + dx * 4, sh[1] + py * 3 + dy * 4);
    ctx.stroke();
    ctx.strokeStyle = '#7b7b7b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(sh[0] + px * 3 + dx * 4, sh[1] + py * 3 + dy * 4);
    ctx.lineTo(sh[0] + px * 6 + dx * 11, sh[1] + py * 6 + dy * 11);
    ctx.stroke();
  }
  // tułów wzdłuż kręgosłupa
  ctx.fillStyle = BODY;
  ctx.strokeStyle = '#080808';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hip[0] + px * 7, hip[1] + py * 7);
  ctx.lineTo(sh[0] + px * 8, sh[1] + py * 8);
  ctx.lineTo(sh[0] - px * 8, sh[1] - py * 8);
  ctx.lineTo(hip[0] - px * 7, hip[1] - py * 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hip[0] + px * 7 + dx * 3, hip[1] + py * 7 + dy * 3);
  ctx.lineTo(hip[0] - px * 7 + dx * 3, hip[1] - py * 7 + dy * 3);
  ctx.stroke();
  // głowa, oczy, opaska
  ctx.fillStyle = BODY;
  ctx.strokeStyle = '#080808';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(head[0], head[1], 7.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate(lean);
  // mrugnięcie co kilka sekund
  const blink = (t % 3.7) < 0.12 ? 0.6 : 2.5;
  ctx.fillStyle = '#efede7';
  ctx.fillRect(1, -2, 7, blink);
  // opaska: pas przez czoło, lekko wygięty po kształcie głowy, z węzłem z tyłu
  ctx.strokeStyle = BAND;
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(-8, -3.8);
  ctx.quadraticCurveTo(0, -6.2, 8, -3.9);
  ctx.stroke();
  ctx.fillStyle = BAND;
  ctx.beginPath();
  ctx.arc(KNOT[0], KNOT[1], 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,12,16,0.7)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
  // przednie kończyny
  drawLimb(ctx, hip[0] + 1.5, hip[1], legs[0], 5.5, BODY, true);
  drawLimb(ctx, sh[0], sh[1], arms[0], 4.5, BODY, false);
  ctx.restore();
  // pozycja węzła w świecie — tu przypinane są wstęgi opaski
  const c = Math.cos(lean), sn = Math.sin(lean);
  const kx = head[0] + KNOT[0] * c - KNOT[1] * sn, ky = head[1] + KNOT[0] * sn + KNOT[1] * c;
  const sq = pose.squash || 0;
  return { x: cx + f * s * (1 + sq * 0.6) * kx, y: fy + s * (1 - sq) * ky };
}

const KNOT = [-7.6, -4.6];

function drawSlash(ctx, cx, cy, f, prog, flame, rad = 42) {
  const a0 = -1.2, a1 = lerp(-1.2, 1.25, easeOut(Math.min(1, prog * 1.4)));
  ctx.save();
  ctx.translate(cx, cy);
  if (f < 0) ctx.scale(-1, 1);
  ctx.globalAlpha = 1 - prog * 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, rad, a0, a1);
  ctx.arc(4, 0, rad * 0.72, a1, a0, true);
  ctx.closePath();
  ctx.fillStyle = flame ? 'rgba(184,184,184,0.95)' : 'rgba(251,250,246,0.95)';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawGuard(ctx, e, time) {
  const cx = e.x + e.w / 2, fy = e.y + e.h, f = e.facing;
  const fl = e.flash > 0;
  ctx.save();
  ctx.translate(cx, fy);
  ctx.lineCap = 'round';
  const moving = Math.abs(e.vx) > 5;
  drawWalkLegs(ctx, -18, e.anim, moving, f, fl ? '#fffefa' : '#212121', 6);
  if (moving) ctx.translate(0, -Math.abs(Math.cos(e.anim)) * 1.5);
  ctx.fillStyle = fl ? '#fffefa' : e.alarmed ? '#3c3c3c' : '#3c3c3c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -36);
  ctx.lineTo(10, -36);
  ctx.lineTo(12, -15);
  ctx.lineTo(-12, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fl ? '#fffefa' : '#242424';
  ctx.fillRect(-10, -31, 20, 6);
  // głowa i kapelusz
  ctx.fillStyle = fl ? '#fffefa' : '#c1c1c1';
  ctx.beginPath();
  ctx.arc(f * 2, -40, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fl ? '#fffefa' : '#929292';
  ctx.beginPath();
  ctx.moveTo(-18, -41);
  ctx.lineTo(18, -41);
  ctx.lineTo(0, -54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // włócznia
  let sx0 = -f * 6, sy0 = -8, sx1 = f * 22, sy1 = -56;
  if (e.windT > 0) {
    sx0 = -f * 22;
    sy0 = -26;
    sx1 = f * 14;
    sy1 = -30;
  } else if (e.atkT > 0) {
    sx0 = -f * 4;
    sy0 = -27;
    sx1 = f * 46;
    sy1 = -27;
  }
  ctx.strokeStyle = '#464646';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx0, sy0);
  ctx.lineTo(sx1, sy1);
  ctx.stroke();
  const ang = Math.atan2(sy1 - sy0, sx1 - sx0);
  ctx.save();
  ctx.translate(sx1, sy1);
  ctx.rotate(ang);
  ctx.fillStyle = e.windT > 0 ? '#e44' : '#d2d2d2';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(0, -3.5);
  ctx.lineTo(0, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  drawMarker(ctx, e, cx, e.y - 18, time);
}

function drawArcher(ctx, e, time) {
  const cx = e.x + e.w / 2, fy = e.y + e.h, f = e.facing;
  const fl = e.flash > 0;
  ctx.save();
  ctx.translate(cx, fy);
  ctx.lineCap = 'round';
  const moving = Math.abs(e.vx) > 5;
  drawWalkLegs(ctx, -17, e.anim, moving, f, fl ? '#fffefa' : '#212121', 5);
  if (moving) ctx.translate(0, -Math.abs(Math.cos(e.anim)) * 1.2);
  ctx.fillStyle = fl ? '#fffefa' : e.alarmed ? '#3c3c3c' : '#363636';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -34);
  ctx.lineTo(8, -34);
  ctx.lineTo(10, -14);
  ctx.lineTo(-10, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // kaptur
  ctx.beginPath();
  ctx.arc(f, -39, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8e7e3';
  ctx.fillRect(f > 0 ? 1 : -7, -41, 6, 2);
  // łuk
  const pull = e.drawT > 0 ? 1 - e.drawT / e.drawMax : 0;
  ctx.save();
  ctx.translate(f * 9, -26);
  ctx.scale(f, 1);
  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 15, -1.25, 1.25);
  ctx.stroke();
  const ex = Math.cos(1.25) * 15, ey = Math.sin(1.25) * 15;
  ctx.strokeStyle = '#dcdbd7';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ex, -ey);
  ctx.lineTo(ex - pull * 12, 0);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  if (pull > 0) {
    ctx.strokeStyle = '#2d2d2d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex - pull * 12, 0);
    ctx.lineTo(ex - pull * 12 + 26, 0);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  drawMarker(ctx, e, cx, e.y - 16, time);
}

function drawMarker(ctx, e, x, y, time) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 25px ${FONT_TITLE}`;
  if (e.dormant) {
    drawZzz(ctx, x + 10, y, time);
  } else if (e.stun > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#d4d4d4';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 12, y + 4 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.isBoss) {
    // bossowie nie potrzebują znacznika "!" — mają pasek zdrowia
  } else if (e.aware) {
    ctx.fillStyle = '#d33';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeText('!', x, y);
    ctx.fillText('!', x, y);
  } else if (e.meter > 0.02 || e.invest) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeText('?', x, y);
    ctx.fillStyle = 'rgba(255,254,250,0.7)';
    ctx.fillText('?', x, y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 10, y - e.meter * 18, 20, 20);
    ctx.clip();
    ctx.fillStyle = '#b5b5b5';
    ctx.fillText('?', x, y);
    ctx.restore();
  }
  ctx.restore();
}

function drawZzz(ctx, x, y, time) {
  ctx.save();
  ctx.fillStyle = '#3a3a3a';
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const k = (time * 0.6 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.font = `bold ${Math.round(11 + k * 9)}px ${FONT_TITLE}`;
    ctx.fillText('z', x + k * 16 + Math.sin(k * 6) * 3, y - k * 26);
  }
  ctx.restore();
}

// Ciało pokonanego wroga zostaje na ziemi — inni strażnicy mogą je znaleźć.
function drawCorpse(ctx, e) {
  const cx = e.cx, fy = e.y + e.h;
  ctx.save();
  ctx.fillStyle = 'rgba(130,20,24,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, fy - 1, 18, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = e instanceof Archer ? '#363636' : '#3c3c3c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, fy - 5, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d2d0ca';
  ctx.beginPath();
  ctx.arc(cx + 17, fy - 5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (e instanceof Guard) {
    // kapelusz spadł obok
    ctx.fillStyle = '#9a9893';
    ctx.beginPath();
    ctx.moveTo(cx + 24, fy);
    ctx.lineTo(cx + 40, fy - 3);
    ctx.lineTo(cx + 30, fy - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Aktywne zadanie poboczne pod wskaźnikiem widoczności.
function drawQuest(ctx, s) {
  const f = Save.data.flags;
  let t = null;
  if (s.def.id === 'l2' && f.q_lamps === 'active') t = `Zadanie Yuki: zgaś lampy w jaskini (${2 - s.lamps.filter(l => l.lit).length}/2)`;
  else if (s.def.id === 'l3' && f.q_peace === 'active') t = 'Zadanie Taro: dojdź do bramy samuraja, nikogo nie zabijając';
  if (!t) return;
  ctx.save();
  ctx.font = `14px ${FONT_BODY}`;
  const w = ctx.measureText(t).width + 20;
  ctx.fillStyle = 'rgba(239,237,231,0.88)';
  roundRect(ctx, 20, 144, w, 22, 11);
  ctx.fill();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = WOOD;
  ctx.fillText(t, 30, 160);
  ctx.restore();
}

function drawVisionCone(ctx, e, L, alarm) {
  if (e.dead || e.stun > 0) return;
  const ex = e.x + e.w / 2, ey = e.y + 10;
  const range = e.visionRange(alarm);
  const half = e.coneHalf;
  const base = e.facing > 0 ? 0 : Math.PI;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = base - half + (2 * half * i) / n;
    const d = L.rayLen(ex, ey, a, range);
    ctx.lineTo(ex + Math.cos(a) * d, ey + Math.sin(a) * d);
  }
  ctx.closePath();
  const col = e.aware ? '220,50,40' : '25,25,25';
  const a = e.aware ? 0.3 : 0.1 + e.meter * 0.25;
  const g = ctx.createRadialGradient(ex, ey, 10, ex, ey, range);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = g;
  ctx.fill();
  // ołówkowy, przerywany kontur stożka
  ctx.setLineDash([6, 7]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `rgba(${col},${a + 0.15})`;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawBoss(ctx, b, time) {
  const cx = b.x + b.w / 2, fy = b.y + b.h, f = b.facing;
  const fl = b.flash > 0;
  const rage = b.phase === 2;
  ctx.save();
  ctx.translate(cx, fy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const sway = Math.sin(time * 1.6) * 3;
  // korzenie-stopy
  ctx.fillStyle = fl ? '#fffefa' : '#303030';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.quadraticCurveTo(-30, -14, -24, -40);
  ctx.lineTo(24, -40);
  ctx.quadraticCurveTo(30, -14, 52, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // pień
  ctx.fillStyle = fl ? '#fffefa' : rage ? '#414141' : '#3d3d3d';
  ctx.beginPath();
  ctx.moveTo(-28, -30);
  ctx.quadraticCurveTo(-36 + sway, -80, -26 + sway, -118);
  ctx.lineTo(26 + sway, -118);
  ctx.quadraticCurveTo(36 + sway, -80, 28, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(15,15,15,0.6)';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 9, -34);
    ctx.quadraticCurveTo(i * 11 + sway * 0.5, -70, i * 8 + sway, -110);
    ctx.stroke();
  }
  // mech
  ctx.fillStyle = 'rgba(122,122,122,0.7)';
  ctx.beginPath();
  ctx.ellipse(-14 + sway * 0.5, -60, 10, 6, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // ramiona-gałęzie
  let armA = -0.5;
  if (b.state === 'windup') armA = -1.9;
  else if (b.state === 'swing') armA = 0.35;
  else if (b.state === 'cast' || b.state === 'roar') armA = -1.4 + Math.sin(time * 20) * 0.1;
  ctx.strokeStyle = fl ? '#fffefa' : '#303030';
  for (const side of [1, -1]) {
    const a = side === f ? armA : -0.7;
    ctx.save();
    ctx.translate(side * 24 + sway, -100);
    ctx.scale(side, 1);
    ctx.rotate(a);
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(46, 4);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(40, 4);
    ctx.lineTo(62, -8);
    ctx.moveTo(42, 4);
    ctx.lineTo(64, 12);
    ctx.moveTo(26, 2);
    ctx.lineTo(36, -14);
    ctx.stroke();
    ctx.restore();
  }
  // korona liści
  const leaves = rage ? ['#6b6b6b', '#8a8a8a', '#4e4e4e'] : ['#656565', '#838383', '#a1a1a1'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    ctx.fillStyle = fl ? '#fffefa' : leaves[i % 3];
    ctx.beginPath();
    ctx.arc(sway + Math.cos(a) * 30, -132 + Math.sin(a) * 16, 17, 0, Math.PI * 2);
    ctx.fill();
  }
  // twarz
  ctx.fillStyle = '#0f0f0f';
  ctx.beginPath();
  ctx.ellipse(sway + f * 6 - 10, -96, 6, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(sway + f * 6 + 10, -96, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const eyeCol = b.stun > 0 ? '#646464' : rage ? '#868686' : '#d4d4d4';
  if (b.dormant) {
    // zamknięte oczy — śpi
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 2;
    for (const ox of [-10, 10]) {
      ctx.beginPath();
      ctx.arc(sway + f * 6 + ox, -97, 4, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = eyeCol;
    ctx.shadowColor = eyeCol;
    ctx.shadowBlur = b.stun > 0 ? 0 : 14;
    ctx.beginPath();
    ctx.arc(sway + f * 7 - 10, -95, 3, 0, Math.PI * 2);
    ctx.arc(sway + f * 7 + 10, -95, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  if (b.stun > 0 || b.dormant) drawMarker(ctx, b, cx, b.y - 26, time);
}

function drawRoot(ctx, r, groundY, time) {
  ctx.save();
  if (r.state === 'warn') {
    const p = 1 - r.t / r.max;
    ctx.strokeStyle = `rgba(190,190,190,${0.4 + p * 0.6})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r.x - 22, groundY - 1);
    for (let i = -2; i <= 2; i++) ctx.lineTo(r.x + i * 10, groundY - 2 - ((i + 2) % 2) * 4 * p);
    ctx.lineTo(r.x + 22, groundY - 1);
    ctx.stroke();
    ctx.fillStyle = `rgba(190,190,190,${0.25 * p})`;
    ctx.fillRect(r.x - 20, groundY - 110 * p, 40, 110 * p);
  } else {
    const k = Math.min(1, (r.max - r.t) / 0.08);
    const h = 112 * k;
    ctx.fillStyle = '#383838';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const [ox, w, hh] of [[-12, 12, 0.8], [0, 16, 1], [12, 11, 0.7]]) {
      ctx.beginPath();
      ctx.moveTo(r.x + ox - w / 2, groundY);
      ctx.quadraticCurveTo(r.x + ox - 4, groundY - h * hh * 0.6, r.x + ox + Math.sin(time * 8 + ox) * 2, groundY - h * hh);
      ctx.quadraticCurveTo(r.x + ox + 4, groundY - h * hh * 0.5, r.x + ox + w / 2, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawProjectile(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.kind === 'shuriken') {
    ctx.rotate(time * 25);
    ctx.fillStyle = '#2d2d2d';
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, rr = i % 2 ? 3 : 9;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.kind === 'arrow') {
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.strokeStyle = p.owner === 'player' ? '#d4d4d4' : '#2d2d2d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#d2d2d2';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(8, -3);
    ctx.lineTo(8, 3);
    ctx.fill();
    ctx.fillStyle = '#c8323a';
    ctx.fillRect(-15, -3, 5, 6);
  } else if (p.kind === 'wave') {
    const d = Math.sign(p.vx);
    ctx.strokeStyle = INK;
    ctx.fillStyle = 'rgba(92,90,86,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-d * 14, 12);
    ctx.quadraticCurveTo(d * 2, -18 - Math.sin(time * 30) * 3, d * 12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.kind === 'seed') {
    ctx.rotate(time * 6);
    ctx.fillStyle = p.owner === 'player' ? '#d4d4d4' : '#4f4f4f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#737373';
    ctx.beginPath();
    ctx.ellipse(6, -6, 6, 3, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- obiekty planszy
function drawLantern(ctx, c, time) {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(c.x, c.y - 52);
  ctx.lineTo(c.x + 12, c.y - 52);
  ctx.stroke();
  if (c.lit) {
    const g = ctx.createRadialGradient(c.x + 12, c.y - 36, 2, c.x + 12, c.y - 36, 50);
    g.addColorStop(0, 'rgba(204,204,204,0.55)');
    g.addColorStop(1, 'rgba(204,204,204,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - 40, c.y - 90, 104, 100);
  }
  ctx.fillStyle = c.lit ? '#7e7e7e' : '#858585';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(c.x + 12, c.y - 37 + Math.sin(time * 2) * 1, 8, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.moveTo(c.x + 4, c.y - 37);
  ctx.lineTo(c.x + 20, c.y - 37);
  ctx.stroke();
  ctx.restore();
}

function drawScroll(ctx, x, y, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(-0.25);
  ctx.fillStyle = '#e2e1dd';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillRect(-9, -6, 18, 12);
  ctx.strokeRect(-9, -6, 18, 12);
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(-12, -7, 4, 14);
  ctx.fillRect(8, -7, 4, 14);
  ctx.fillStyle = INK;
  ctx.fillRect(-5, -2, 9, 1.5);
  ctx.fillRect(-5, 1.5, 7, 1.5);
  ctx.restore();
}

function drawPickup(ctx, p, time) {
  if (p.got && p.kind !== 'chest') return;
  const bob = Math.sin(time * 3 + p.x) * 3;
  if (p.kind === 'scroll') {
    if (!p.ghost) {
      const g = ctx.createRadialGradient(p.x, p.y + bob, 2, p.x, p.y + bob, 22);
      g.addColorStop(0, 'rgba(227,226,222,0.6)');
      g.addColorStop(1, 'rgba(227,226,222,0)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - 22, p.y - 22 + bob, 44, 44);
    }
    drawScroll(ctx, p.x, p.y + bob, p.ghost ? 0.35 : 1);
  } else if (p.kind === 'herb') {
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.fillStyle = '#818181';
    for (const a of [-0.8, 0, 0.8]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -7, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#757575';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (p.kind === 'chest') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#4b4b4b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillRect(-16, -20, 32, 20);
    ctx.strokeRect(-16, -20, 32, 20);
    ctx.fillStyle = '#a1a1a1';
    ctx.fillRect(-16, -12, 32, 3);
    if (p.got) {
      ctx.fillStyle = '#323232';
      ctx.fillRect(-16, -32, 32, 8);
      ctx.strokeRect(-16, -32, 32, 8);
    } else {
      ctx.fillStyle = '#565656';
      ctx.beginPath();
      ctx.moveTo(-16, -20);
      ctx.quadraticCurveTo(0, -32, 16, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c2c2c2';
      ctx.fillRect(-3, -16, 6, 6);
      const g = ctx.createRadialGradient(0, -14, 2, 0, -14, 30);
      g.addColorStop(0, `rgba(219,218,214,${0.3 + Math.sin(time * 4) * 0.15})`);
      g.addColorStop(1, 'rgba(219,218,214,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-30, -44, 60, 60);
    }
    ctx.restore();
  }
}

function drawSignPost(ctx, s) {
  ctx.save();
  ctx.fillStyle = '#5a5a5a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillRect(s.x - 2, s.y - 30, 4, 30);
  ctx.fillRect(s.x - 13, s.y - 40, 26, 16);
  ctx.strokeRect(s.x - 13, s.y - 40, 26, 16);
  ctx.fillStyle = PAPER;
  ctx.font = `bold 16px ${FONT_TITLE}`;
  ctx.textAlign = 'center';
  ctx.fillText('?', s.x, s.y - 27);
  ctx.restore();
}

function drawTorii(ctx, ex, time) {
  const x = ex.x + ex.w / 2, y = ex.y + ex.h;
  ctx.save();
  // portal-karta
  const g = ctx.createLinearGradient(x - 22, y - 90, x + 22, y);
  const s = (Math.sin(time * 2) + 1) / 2;
  g.addColorStop(0, `rgba(239,238,234,${0.35 + s * 0.2})`);
  g.addColorStop(1, `rgba(161,161,161,${0.2 + s * 0.2})`);
  ctx.fillStyle = g;
  roundRect(ctx, x - 22, y - 84, 44, 80, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(161,161,161,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#5a5a5a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(x - 34, y - 96, 8, 96);
  ctx.strokeRect(x - 34, y - 96, 8, 96);
  ctx.fillRect(x + 26, y - 96, 8, 96);
  ctx.strokeRect(x + 26, y - 96, 8, 96);
  ctx.fillRect(x - 40, y - 84, 80, 6);
  ctx.strokeRect(x - 40, y - 84, 80, 6);
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.moveTo(x - 50, y - 104);
  ctx.quadraticCurveTo(x, y - 96, x + 50, y - 104);
  ctx.lineTo(x + 46, y - 96);
  ctx.quadraticCurveTo(x, y - 90, x - 46, y - 96);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- ramka karty i HUD
function drawLeaf(ctx, x, y, s, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.quadraticCurveTo(8, -2, 0, 9);
  ctx.quadraticCurveTo(-8, -2, 0, -9);
  ctx.fill();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.restore();
}

function drawGem(ctx, x, y, r, num, col) {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
  g.addColorStop(0, '#fffefa');
  g.addColorStop(0.25, col);
  g.addColorStop(1, '#151515');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a1a1a1';
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#fffefa';
  ctx.font = `bold ${Math.round(r * 1.3)}px ${FONT_TITLE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeText(String(num), x, y + 1);
  ctx.fillText(String(num), x, y + 1);
  ctx.restore();
}

function drawBanner(ctx, cx, y, text, size = 18, minW = 0) {
  ctx.save();
  ctx.font = `bold ${Math.round(size * 1.25)}px ${FONT_TITLE}`;
  const w = Math.max(minW, ctx.measureText(text).width + 70), h = size + 16;
  const x = cx - w / 2;
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = '#a1a1a1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 12, y + h / 2);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + 12, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = WOOD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, y + h / 2 + 1);
  ctx.restore();
}

function drawFrame(ctx, title, diff, t) {
  const B = 12;
  ctx.save();
  ctx.fillStyle = WOOD;
  ctx.fillRect(0, 0, VIEW_W, B);
  ctx.fillRect(0, VIEW_H - B, VIEW_W, B);
  ctx.fillRect(0, 0, B, VIEW_H);
  ctx.fillRect(VIEW_W - B, 0, B, VIEW_H);
  ctx.strokeStyle = t.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(B + 1, B + 1, VIEW_W - 2 * B - 2, VIEW_H - 2 * B - 2);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.strokeRect(B + 6, B + 6, VIEW_W - 2 * B - 12, VIEW_H - 2 * B - 12);
  ctx.globalAlpha = 1;
  for (const [x, y] of [[B + 6, VIEW_H - B - 6], [VIEW_W - B - 6, VIEW_H - B - 6]]) {
    ctx.fillStyle = WOOD;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = t.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawLeaf(ctx, x, y, 0.9, t.accent);
  }
  ctx.restore();
  drawBanner(ctx, VIEW_W / 2, 3, title, 17, 300);
  drawGem(ctx, VIEW_W - 42, 42, 20, diff, t.gem);
}

function drawHud(ctx, scene) {
  const p = scene.player, S = scene.stats, d = Save.data;
  ctx.save();
  ctx.fillStyle = 'rgba(223,222,218,0.93)';
  ctx.strokeStyle = '#a1a1a1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 12);
  ctx.lineTo(300, 12);
  ctx.quadraticCurveTo(296, 62, 248, 78);
  ctx.lineTo(80, 78);
  ctx.quadraticCurveTo(34, 82, 12, 108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  ctx.stroke();
  // zdrowie
  for (let i = 0; i < S.maxHp; i++) {
    const x = 32 + i * 22, y = 32;
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x + 8, y);
    ctx.lineTo(x, y + 9);
    ctx.lineTo(x - 8, y);
    ctx.closePath();
    ctx.fillStyle = i < p.hp ? '#c8323a' : 'rgba(45,45,45,0.2)';
    ctx.fill();
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // chi
  ctx.font = `bold 14px ${FONT_TITLE}`;
  ctx.fillStyle = WOOD;
  ctx.fillText('CHI', 24, 60);
  ctx.fillStyle = 'rgba(32,32,32,0.25)';
  roundRect(ctx, 54, 51, 140, 11, 5);
  ctx.fill();
  const cw = 140 * clamp(p.chi / S.maxChi, 0, 1);
  if (cw > 1) {
    const g = ctx.createLinearGradient(54, 0, 194, 0);
    g.addColorStop(0, '#626262');
    g.addColorStop(1, '#afafaf');
    ctx.fillStyle = g;
    roundRect(ctx, 54, 51, cw, 11, 5);
    ctx.fill();
  }
  ctx.strokeStyle = WOOD;
  roundRect(ctx, 54, 51, 140, 11, 5);
  ctx.stroke();
  // zwoje + poziom
  if (scene.scrollTotal) {
    drawScroll(ctx, 214, 30, 1);
    ctx.font = `bold 19px ${FONT_TITLE}`;
    ctx.fillStyle = WOOD;
    ctx.fillText(`${scene.scrollCount()}/${scene.scrollTotal}`, 232, 36);
  }
  ctx.font = `bold 14px ${FONT_TITLE}`;
  ctx.fillText(`POZ. ${d.lvl}`, 206, 61);
  ctx.fillStyle = 'rgba(32,32,32,0.25)';
  ctx.fillRect(248, 55, 36, 5);
  ctx.fillStyle = '#a1a1a1';
  ctx.fillRect(248, 55, d.lvl >= 10 ? 36 : 36 * (d.xp / Progress.xpNeeded(d.lvl)), 5);
  if (p.flameT > 0) {
    ctx.fillStyle = '#9a9a9a';
    ctx.beginPath();
    ctx.arc(286, 30, 6 + Math.sin(scene.time * 20) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawVisibility(ctx, scene);
  drawDurability(ctx, scene);
}

// Wytrzymałość narysowanej broni: kredka, która się skraca i pęka.
function drawDurability(ctx, scene) {
  const W = Weapon.current, B = Weapon.broken;
  if (!W && !B) return;
  const x = 156, y = 112;
  ctx.save();
  ctx.fillStyle = 'rgba(239,237,231,0.9)';
  roundRect(ctx, x, y, 150, 26, 13);
  ctx.fill();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (!W) {
    ctx.fillStyle = '#c8323a';
    ctx.font = `bold 15px ${FONT_TITLE}`;
    ctx.fillText('BROŃ PĘKNIĘTA', x + 14, y + 18);
    ctx.restore();
    return;
  }
  const k = W.dur / W.stats.maxDur, st = Weapon.stage(W);
  ctx.font = `bold 13px ${FONT_TITLE}`;
  ctx.fillStyle = WOOD;
  ctx.fillText('KREDA', x + 10, y + 17);
  const bx = x + 58, bw = 80;
  ctx.fillStyle = 'rgba(32,32,32,0.18)';
  roundRect(ctx, bx, y + 8, bw, 10, 4);
  ctx.fill();
  ctx.fillStyle = st === 2 ? '#c8323a' : st === 1 ? '#6b6964' : '#2e2e2e';
  if (k > 0.02) {
    roundRect(ctx, bx, y + 8, bw * k, 10, 4);
    ctx.fill();
  }
  // nacięcia progów zużycia (60% i 30%)
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  for (const t of [0.3, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(bx + bw * t, y + 6);
    ctx.lineTo(bx + bw * t, y + 20);
    ctx.stroke();
  }
  roundRect(ctx, bx, y + 8, bw, 10, 4);
  ctx.stroke();
  ctx.restore();
}

// Oko pod HUD-em: jak bardzo ninja jest widoczny (ukryty / cień / widoczny / światło / alarm).
function drawVisibility(ctx, scene) {
  const p = scene.player;
  let label = 'WIDOCZNY', open = 0.6;
  if (scene.alarm) { label = 'ALARM'; open = 1; }
  else if (p.hidden) { label = 'UKRYTY'; open = 0; }
  else if (p.zone === 'light') { label = 'ŚWIATŁO'; open = 1; }
  else if (p.zone === 'shadow') { label = 'CIEŃ'; open = 0.3; }
  const x = 20, y = 112;
  ctx.save();
  ctx.fillStyle = 'rgba(239,237,231,0.9)';
  roundRect(ctx, x, y, 128, 26, 13);
  ctx.fill();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  const ex = x + 20, ey = y + 13;
  const red = scene.alarm ? `rgba(200,40,40,${0.6 + Math.sin(scene.time * 8) * 0.4})` : WOOD;
  ctx.strokeStyle = red;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ex - 11, ey);
  ctx.quadraticCurveTo(ex, ey - 9 * open - 1, ex + 11, ey);
  ctx.quadraticCurveTo(ex, ey + 9 * open + 1, ex - 11, ey);
  ctx.stroke();
  if (open > 0.1) {
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.arc(ex, ey, 3.5 * open + 1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // zamknięte oko: rzęsy
    for (const dx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(ex + dx, ey + 1);
      ctx.lineTo(ex + dx * 1.3, ey + 5);
      ctx.stroke();
    }
  }
  ctx.fillStyle = red;
  ctx.font = `bold 16px ${FONT_TITLE}`;
  ctx.fillText(label, x + 38, y + 18);
  ctx.restore();
}

function drawBossBar(ctx, b) {
  const w = 440, x = (VIEW_W - w) / 2, y = VIEW_H - 54;
  ctx.save();
  ctx.fillStyle = 'rgba(223,222,218,0.93)';
  roundRect(ctx, x, y, w, 34, 8);
  ctx.fill();
  ctx.strokeStyle = '#a1a1a1';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `bold 15px ${FONT_TITLE}`;
  ctx.fillStyle = WOOD;
  ctx.textAlign = 'center';
  const name = b.title.toUpperCase();
  ctx.fillText(b.phase === 2 ? name + ' — SZAŁ' : name, VIEW_W / 2, y + 13);
  ctx.fillStyle = 'rgba(32,32,32,0.25)';
  ctx.fillRect(x + 16, y + 19, w - 32, 8);
  ctx.fillStyle = b.phase === 2 ? '#c8323a' : '#5c5a56';
  ctx.fillRect(x + 16, y + 19, (w - 32) * Math.max(0, b.hp / b.maxHp), 8);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 16, y + 19, w - 32, 8);
  if (b.armor !== undefined) {
    // płyty pancerza samuraja
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < b.armor ? '#5c5a56' : 'rgba(0,0,0,0)';
      ctx.fillRect(x + w - 60 + i * 14, y + 4, 10, 8);
      ctx.strokeRect(x + w - 60 + i * 14, y + 4, 10, 8);
    }
  }
  ctx.restore();
}

// Karta bossa: wysuwa się na stół przy rozpoczęciu walki.
function drawBossIntro(ctx, intro, scene) {
  const b = intro.b, t = intro.t;
  const k = easeOut(clamp(t / 0.35, 0, 1)) * (1 - clamp((t - 2.1) / 0.3, 0, 1));
  ctx.save();
  ctx.fillStyle = `rgba(16,16,16,${0.55 * k})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.globalAlpha = k;
  const cx = lerp(VIEW_W + 160, VIEW_W / 2 + 170, k);
  drawTextCard(ctx, cx, 300, 1.15, {
    title: b.title, sub: b.isMini ? 'BOSS POŚREDNI' : 'BOSS GŁÓWNY', desc: b.tip, color: '#2a1416', gem: b.isMini ? scene.def.diff : 9,
    icon: (c, x, y) => {
      c.save();
      c.beginPath();
      c.rect(14, 48, CARD_W - 28, 120);
      c.clip();
      c.translate(x, y + 56);
      // Kapitan jest rysowany w skali 1,25 z rogami hełmu — mniejszy portret, żeby się zmieścił
      const s = (b instanceof Kapitan ? 72 : 88) / b.h;
      c.scale(s, s);
      c.translate(-b.cx, -(b.y + b.h));
      b.draw(c, scene);
      c.restore();
    },
  });
  const lx = lerp(-300, 250, k);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8323a';
  ctx.font = `bold 22px ${FONT_TITLE}`;
  ctx.fillText(b.isMini ? 'BOSS POŚREDNI' : 'BOSS GŁÓWNY', lx, 240);
  ctx.fillStyle = PAPER;
  ctx.font = `bold 46px ${FONT_TITLE}`;
  ctx.fillText(b.title, lx, 292);
  ctx.font = `16px ${FONT_BODY}`;
  ctx.fillStyle = 'rgba(239,237,231,0.75)';
  ctx.fillText(b.subtitle, lx, 322);
  if (t > 0.6) ctx.fillText('Enter / J — walcz', lx, 372);
  ctx.restore();
}

// ---------------------------------------------------------------- skradanie: cienie, lampy, bramy, hałas
function makeShadows(L, t) {
  const c = makeCanvas(L.pw, L.ph), x = c.getContext('2d'), r = rng(L.w * 3 + 1);
  if (!L.shadow.size) return c;
  for (const k of L.shadow) {
    const [tx, ty] = k.split(',').map(Number);
    const px = tx * TILE + 16, py = ty * TILE + 16;
    const g = x.createRadialGradient(px, py, 4, px, py, 30);
    g.addColorStop(0, 'rgba(12,12,12,0.32)');
    g.addColorStop(1, 'rgba(12,12,12,0)');
    x.fillStyle = g;
    x.fillRect(px - 32, py - 32, 64, 64);
  }
  // kreskowanie tylko wewnątrz cienia (maska destination-in)
  const hc = makeCanvas(L.pw, L.ph), hx = hc.getContext('2d');
  for (const k of L.shadow) {
    const [tx, ty] = k.split(',').map(Number);
    hatchRect(hx, tx * TILE, ty * TILE, TILE, TILE, r, { color: '#141414', alpha: 0.35, gap: 4, len: 10, angle: -0.6, width: 1.1 });
  }
  hx.globalCompositeOperation = 'destination-in';
  hx.drawImage(c, 0, 0);
  x.drawImage(hc, 0, 0);
  return c;
}

function drawLampLight(ctx, l, time) {
  if (!l.lit) return;
  const cx = l.x, cy = l.y - 46;
  const flick = 1 + Math.sin(time * 9) * 0.02 + Math.sin(time * 23) * 0.015;
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120 * flick);
  g.addColorStop(0, 'rgba(255,254,248,0.75)');
  g.addColorStop(0.7, 'rgba(255,254,248,0.3)');
  g.addColorStop(1, 'rgba(255,254,248,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();
  // granica światła — kreska ołówkiem
  ctx.strokeStyle = 'rgba(60,60,60,0.35)';
  ctx.setLineDash([3, 7]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Kamienna latarnia (tōrō)
function drawLamp(ctx, l, time) {
  const x = l.x, y = l.y;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#8f8d88';
  ctx.fillRect(x - 10, y - 6, 20, 6);
  ctx.strokeRect(x - 10, y - 6, 20, 6);
  ctx.fillRect(x - 3, y - 36, 6, 30);
  ctx.strokeRect(x - 3, y - 36, 6, 30);
  ctx.fillRect(x - 9, y - 40, 18, 4);
  ctx.strokeRect(x - 9, y - 40, 18, 4);
  ctx.fillStyle = l.lit ? '#fffefa' : '#3a3936';
  ctx.fillRect(x - 7, y - 56, 14, 16);
  ctx.strokeRect(x - 7, y - 56, 14, 16);
  if (l.lit) {
    ctx.fillStyle = `rgba(200,50,58,${0.5 + Math.sin(time * 11) * 0.15})`;
    ctx.beginPath();
    ctx.ellipse(x, y - 47, 2.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#5c5a56';
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 56);
  ctx.lineTo(x, y - 66);
  ctx.lineTo(x + 13, y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Bambusowe bramy areny opadają z góry.
function drawGates(ctx, G, time) {
  if (G.t <= 0) return;
  const top = 7 * TILE, bottom = 15 * TILE, h = (bottom - top) * easeOut(G.t);
  ctx.save();
  for (const col of G.cols) {
    const x = col * TILE;
    for (let i = 0; i < 3; i++) {
      const bx = x + 4 + i * 9;
      ctx.fillStyle = '#6b6964';
      ctx.fillRect(bx, bottom - h, 7, h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx, bottom - h, 7, h);
      for (let y = bottom - h + 30; y < bottom; y += 44) {
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx + 7, y);
        ctx.stroke();
      }
    }
    for (const fy of [0.25, 0.7]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, bottom - h * (1 - fy));
      ctx.lineTo(x + TILE, bottom - h * (1 - fy));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawNoiseRing(ctx, r) {
  const k = r.t / 0.6;
  ctx.save();
  ctx.strokeStyle = `rgba(30,30,30,${(1 - k) * (r.faint ? 0.25 : 0.55)})`;
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = r.faint ? 1 : 1.6;
  ctx.beginPath();
  ctx.arc(r.x, r.y, 6 + r.r * easeOut(k), Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Ziarno papieru przesuwa się skokowo ~8 razy na sekundę — "żywa" kreska jak w animacji rysunkowej.
function drawPaperOverlay(ctx, alpha = 0.45) {
  const f = Math.floor(performance.now() / 125) % 4;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = alpha;
  ctx.translate(f * 61, f * 37);
  ctx.fillStyle = Art.paperPattern;
  ctx.fillRect(-f * 61, -f * 37, VIEW_W, VIEW_H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = Art.toothPattern;
  ctx.fillRect(-f * 61, -f * 37, VIEW_W, VIEW_H);
  ctx.restore();
}

function drawTextBox(ctx, x, y, text, maxW = 300) {
  ctx.save();
  ctx.font = `14px ${FONT_BODY}`;
  const lines = wrapText(ctx, text, maxW);
  const w = Math.min(maxW, Math.max(...lines.map(l => ctx.measureText(l).width))) + 28;
  const h = lines.length * 19 + 18;
  const bx = clamp(x - w / 2, 24, VIEW_W - 24 - w), by = Math.max(46, y - h);
  ctx.fillStyle = 'rgba(223,222,218,0.96)';
  roundRect(ctx, bx, by, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = WOOD;
  lines.forEach((l, i) => ctx.fillText(l, bx + 14, by + 23 + i * 19));
  ctx.restore();
}

// ---------------------------------------------------------------- karty (bazowy rozmiar 200×290, skalowane)
const CARD_W = 200, CARD_H = 290;

function cardArt(def, idx) {
  const key = 'art' + def.id;
  if (Art.cache[key]) return Art.cache[key];
  const W = 176, H = 132;
  const c = makeCanvas(W, H), x = c.getContext('2d'), r = rng(idx * 17 + 5);
  const t = THEMES[def.theme];
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, t.sky[0]);
  g.addColorStop(1, t.sky[1]);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.fillStyle = t.sun;
  x.beginPath();
  x.arc(128, 36, 22, 0, Math.PI * 2);
  x.fill();
  // wzgórza
  for (let k = 0; k < 2; k++) {
    x.globalAlpha = 0.45 + k * 0.25;
    x.fillStyle = k ? t.mid : t.far;
    x.beginPath();
    x.moveTo(0, H);
    for (let px = 0; px <= W; px += 4) x.lineTo(px, H * (0.55 + k * 0.15) - Math.sin(px * 0.04 + idx + k * 2) * 12 - Math.abs(Math.sin(px * 0.017 + k)) * 18);
    x.lineTo(W, H);
    x.fill();
  }
  x.globalAlpha = 1;
  x.strokeStyle = t.ink;
  x.fillStyle = t.near;
  if (def.id === 'l1') {
    // brama torii między bambusami
    for (const bx of [14, 30, 150, 162]) {
      x.fillRect(bx, 0, 6, H);
      for (let y = 20; y < H; y += 26) x.fillRect(bx - 1, y, 8, 2);
    }
    x.fillStyle = '#5a5a5a';
    x.fillRect(66, 62, 7, 70);
    x.fillRect(104, 62, 7, 70);
    x.fillRect(58, 70, 61, 5);
    x.fillStyle = '#1b1b1b';
    x.beginPath();
    x.moveTo(50, 58);
    x.quadraticCurveTo(88, 64, 126, 58);
    x.lineTo(122, 64);
    x.quadraticCurveTo(88, 68, 54, 64);
    x.fill();
  } else if (def.id === 'l2') {
    // olbrzymie drzewo z korzeniami
    x.fillStyle = '#303030';
    x.beginPath();
    x.moveTo(70, H);
    x.quadraticCurveTo(78, 70, 74, 30);
    x.lineTo(102, 30);
    x.quadraticCurveTo(98, 70, 108, H);
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = '#303030';
    for (const [a, b] of [[40, 128], [140, 124], [20, 132], [160, 132]]) {
      x.beginPath();
      x.moveTo(88, 110);
      x.quadraticCurveTo((88 + a) / 2, 100, a, b);
      x.stroke();
    }
    for (let i = 0; i < 9; i++) {
      x.globalAlpha = 0.7;
      x.fillStyle = i % 2 ? t.mid : t.near;
      x.beginPath();
      x.arc(88 + (r() - 0.5) * 90, 26 + (r() - 0.5) * 30, 18 + r() * 10, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
  } else if (def.id === 'l3') {
    // dachy w mgle
    for (let i = 0; i < 4; i++) {
      const hx = 10 + i * 42, hy = 78 + (i % 2) * 10;
      x.fillStyle = '#3d3d3d';
      x.fillRect(hx + 6, hy, 28, H - hy);
      x.fillStyle = '#1b1b1b';
      x.beginPath();
      x.moveTo(hx - 4, hy + 4);
      x.quadraticCurveTo(hx + 20, hy - 18, hx + 44, hy + 4);
      x.lineTo(hx + 20, hy - 12);
      x.closePath();
      x.fill();
      x.fillStyle = '#b5b5b5';
      x.fillRect(hx + 16, hy + 12, 6, 6);
    }
    const mg = x.createLinearGradient(0, 60, 0, H);
    mg.addColorStop(0, 'rgba(235,234,230,0)');
    mg.addColorStop(1, 'rgba(235,234,230,0.75)');
    x.fillStyle = mg;
    x.fillRect(0, 0, W, H);
  } else {
    // twarz strażnika
    x.fillStyle = '#303030';
    x.beginPath();
    x.moveTo(50, H);
    x.quadraticCurveTo(46, 60, 62, 30);
    x.lineTo(114, 30);
    x.quadraticCurveTo(130, 60, 126, H);
    x.fill();
    for (let i = 0; i < 8; i++) {
      x.fillStyle = ['#656565', '#838383', '#a1a1a1'][i % 3];
      x.beginPath();
      x.arc(88 + Math.cos(i) * 40, 26 + Math.sin(i) * 14, 16, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#0f0f0f';
    x.beginPath();
    x.ellipse(74, 66, 8, 11, 0, 0, Math.PI * 2);
    x.ellipse(102, 66, 8, 11, 0, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#999999';
    x.shadowColor = '#999999';
    x.shadowBlur = 10;
    x.beginPath();
    x.arc(75, 67, 4, 0, Math.PI * 2);
    x.arc(103, 67, 4, 0, Math.PI * 2);
    x.fill();
    x.shadowBlur = 0;
  }
  // kreskowanie i ziarno kredki
  hatchRect(x, 0, H * 0.55, W, H * 0.45, r, { color: t.ink, alpha: 0.25, gap: 5, len: 12, angle: -0.9, width: 1 });
  grain(x, W, H, r, 1.2);
  x.globalCompositeOperation = 'destination-over';
  x.fillStyle = PAPER;
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.35;
  x.drawImage(Art.paper, 0, 0);
  x.globalCompositeOperation = 'source-over';
  x.globalAlpha = 1;
  Art.cache[key] = c;
  return c;
}

function cardBase(ctx, opts = {}) {
  const gold = opts.trophy;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, 0, 0, CARD_W, CARD_H, 12);
  if (gold) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    g.addColorStop(0, '#6a6a6a');
    g.addColorStop(0.5, '#d1d1d1');
    g.addColorStop(1, '#6a6a6a');
    ctx.fillStyle = g;
  } else ctx.fillStyle = opts.border || WOOD;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PAPER;
  roundRect(ctx, 7, 7, CARD_W - 14, CARD_H - 14, 8);
  ctx.fill();
  ctx.strokeStyle = gold ? '#6a6a6a' : '#a1a1a1';
  ctx.lineWidth = 2;
  roundRect(ctx, 10, 10, CARD_W - 20, CARD_H - 20, 7);
  ctx.stroke();
}

function cardTitle(ctx, text, y = 16) {
  ctx.save();
  let size = 19;
  ctx.font = `bold ${size}px ${FONT_TITLE}`;
  while (ctx.measureText(text).width > 140 && size > 9) {
    size--;
    ctx.font = `bold ${size}px ${FONT_TITLE}`;
  }
  ctx.fillStyle = PAPER_DARK;
  roundRect(ctx, 14, y, CARD_W - 50, 24, 4);
  ctx.fill();
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = WOOD;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 20, y + 13);
  ctx.restore();
}

function drawLevelCard(ctx, def, idx, x, y, scale, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.scale(scale, scale);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);
  if (opts.faceDown) {
    drawCardBack(ctx, opts.locked);
    ctx.restore();
    return;
  }
  const t = THEMES[def.theme];
  cardBase(ctx, opts);
  cardTitle(ctx, def.name);
  drawGem(ctx, CARD_W - 24, 28, 14, def.diff, t.gem);
  ctx.drawImage(cardArt(def, idx), 12, 46);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 46, 176, 132);
  // pasek typu
  ctx.fillStyle = PAPER_DARK;
  roundRect(ctx, 14, 182, CARD_W - 28, 18, 3);
  ctx.fill();
  ctx.fillStyle = WOOD;
  ctx.font = `bold 11px ${FONT_TITLE}`;
  ctx.fillText(def.boss ? 'BOSS — LAS CIENI' : `PLANSZA ${idx + 1} — LAS CIENI`, 20, 195);
  drawLeaf(ctx, CARD_W - 26, 191, 0.7, t.gem);
  // opis
  ctx.font = `italic 10.5px ${FONT_BODY}`;
  ctx.fillStyle = '#303030';
  const lines = wrapText(ctx, def.flavor, 164);
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 18, 216 + i * 13));
  if (opts.info) {
    ctx.font = `bold 12px ${FONT_TITLE}`;
    ctx.fillStyle = '#404040';
    ctx.fillText(opts.info, 18, 268);
  }
  if (opts.trophy) {
    ctx.save();
    ctx.translate(CARD_W - 30, CARD_H - 32);
    ctx.fillStyle = '#a1a1a1';
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 5 : 12;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (opts.shine) {
    const s = (opts.shine % 3) / 3;
    const g = ctx.createLinearGradient(s * 400 - 150, 0, s * 400 - 50, CARD_H);
    g.addColorStop(0, 'rgba(255,254,250,0)');
    g.addColorStop(0.5, 'rgba(248,247,243,0.35)');
    g.addColorStop(1, 'rgba(255,254,250,0)');
    ctx.fillStyle = g;
    roundRect(ctx, 7, 7, CARD_W - 14, CARD_H - 14, 8);
    ctx.fill();
  }
  ctx.restore();
}

function drawCardBack(ctx, locked) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, 0, 0, CARD_W, CARD_H, 12);
  ctx.fillStyle = locked ? '#252525' : '#303030';
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#a1a1a1';
  ctx.lineWidth = 3;
  roundRect(ctx, 8, 8, CARD_W - 16, CARD_H - 16, 8);
  ctx.stroke();
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1;
  for (let i = 1; i <= 5; i++) {
    const s = i * 17;
    ctx.beginPath();
    ctx.moveTo(CARD_W / 2, CARD_H / 2 - s * 1.3);
    ctx.lineTo(CARD_W / 2 + s, CARD_H / 2);
    ctx.lineTo(CARD_W / 2, CARD_H / 2 + s * 1.3);
    ctx.lineTo(CARD_W / 2 - s, CARD_H / 2);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // shuriken
  ctx.save();
  ctx.translate(CARD_W / 2, CARD_H / 2);
  ctx.fillStyle = '#a1a1a1';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8, rr = i % 2 ? 7 : 24;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = locked ? '#252525' : '#303030';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (locked) {
    ctx.fillStyle = 'rgba(161,161,161,0.85)';
    ctx.font = `bold 16px ${FONT_TITLE}`;
    ctx.textAlign = 'center';
    ctx.fillText('ZAKRYTA', CARD_W / 2, CARD_H - 30);
  }
}

// Karta zdolności / opcji menu — kolor ramki = ścieżka.
function drawTextCard(ctx, x, y, scale, opts) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);
  cardBase(ctx, { border: opts.color });
  cardTitle(ctx, opts.title);
  if (opts.gem !== undefined) drawGem(ctx, CARD_W - 24, 28, 14, opts.gem, opts.color || '#555555');
  // ilustracja: duży symbol
  ctx.fillStyle = opts.color || WOOD;
  ctx.globalAlpha = 0.14;
  roundRect(ctx, 14, 48, CARD_W - 28, 120, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (opts.icon) opts.icon(ctx, CARD_W / 2, 108);
  if (opts.sub) {
    ctx.fillStyle = PAPER_DARK;
    roundRect(ctx, 14, 174, CARD_W - 28, 18, 3);
    ctx.fill();
    ctx.fillStyle = WOOD;
    ctx.font = `bold 12px ${FONT_TITLE}`;
    ctx.fillText(opts.sub, 20, 187);
  }
  ctx.font = `12px ${FONT_BODY}`;
  ctx.fillStyle = '#262626';
  wrapText(ctx, opts.desc || '', 164).slice(0, 6).forEach((l, i) => ctx.fillText(l, 18, 214 + i * 15));
  ctx.restore();
}

function pathIcon(key) {
  return (ctx, x, y) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    if (key === 'cien') {
      ctx.fillStyle = '#282828';
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.arc(12, -8, 30, 0, Math.PI * 2);
      ctx.fill();
      drawNinjaFigure(ctx, -6, 30, 1, { scale: 1.1 });
    } else if (key === 'ostrze') {
      ctx.rotate(-0.7);
      ctx.strokeStyle = '#dcdbd7';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-6, 20);
      ctx.lineTo(-6, -48);
      ctx.stroke();
      ctx.strokeStyle = WOOD;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#a1a1a1';
      ctx.fillRect(-16, 18, 20, 5);
      ctx.strokeStyle = '#4d4d4d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-6, 24);
      ctx.lineTo(-6, 44);
      ctx.stroke();
    } else if (key === 'wiatr') {
      ctx.strokeStyle = '#626262';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-40, -20 + i * 20);
        ctx.bezierCurveTo(-10, -34 + i * 20, 10, -6 + i * 20, 30, -22 + i * 20);
        ctx.arc(30, -14 + i * 20, 8, -Math.PI / 2, Math.PI, false);
        ctx.stroke();
      }
    }
    ctx.restore();
  };
}
