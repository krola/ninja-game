'use strict';
// Ruchome tło planszy: chmury, ptaki, pasma mgły, spadające liście i trawa kołysząca się na wietrze.
// Wszystko w stylu kredki; nie wpływa na rozgrywkę.

class Ambient {
  constructor(theme, def, level) {
    const r = rng(level.w * 7 + def.diff * 131);
    this.t = 0;
    this.theme = theme;
    this.wind = 0;
    const W = VIEW_W, H = VIEW_H;
    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      this.clouds.push({ x: r() * (W + 300), y: 34 + r() * 150, v: 5 + r() * 9, img: makeCloud(theme, r) });
    }
    // liście: z = głębokość (mniejsze i wolniejsze w tle, duże i rozmyte z przodu)
    const nBack = def.boss ? 34 : def.id === 'l3' ? 10 : 20;
    this.leaves = [];
    for (let i = 0; i < nBack; i++) this.leaves.push(newLeaf(r, 0.35 + r() * 0.5, true));
    this.front = [];
    for (let i = 0; i < (def.boss ? 5 : 3); i++) this.front.push(newLeaf(r, 1.35 + r() * 0.3, true));
    this.mist = [
      { y: 300, h: 110, v: 9, f: 0.2, img: makeMistBand(theme, r, 110) },
      { y: 400, h: 90, v: -14, f: 0.42, img: makeMistBand(theme, r, 90) },
    ];
    if (def.id === 'l3') this.mist.push({ y: 220, h: 130, v: 6, f: 0.12, img: makeMistBand(theme, r, 130) });
    this.birds = [];
    this.birdT = 2 + r() * 4;
    this.r = r;
    // kępki trawy na górnych krawędziach skał
    this.grass = [];
    for (let ty = 1; ty < level.h; ty++) {
      for (let tx = 0; tx < level.w; tx++) {
        if (!level.solid(tx, ty) || level.tile(tx, ty - 1) !== ' ') continue;
        for (let k = 0; k < 2; k++) {
          this.grass.push({ x: tx * TILE + 3 + r() * 26, y: ty * TILE + 1, h: 6 + r() * 8, n: 2 + Math.floor(r() * 2), ph: r() * 6 });
        }
      }
    }
  }

  update(dt) {
    this.t += dt;
    const r = this.r;
    // podmuchy wiatru: wolna fala + krótkie porywy
    this.wind = Math.sin(this.t * 0.4) * 0.6 + Math.max(0, Math.sin(this.t * 1.3)) * 0.5;
    for (const c of this.clouds) c.x += c.v * dt * (1 + this.wind * 0.3);
    for (const l of this.leaves.concat(this.front)) {
      l.y += l.v * dt;
      l.x += (Math.sin(this.t * 1.4 + l.ph) * 22 + 18 * (0.6 + this.wind)) * dt * l.z;
      l.rot += l.spin * dt;
      if (l.y > VIEW_H + 30) {
        l.y = -20 - r() * 60;
        l.x = r() * (VIEW_W + 60);
      }
    }
    this.birdT -= dt;
    if (this.birdT <= 0) {
      this.birdT = 7 + r() * 9;
      const dir = r() < 0.5 ? 1 : -1, n = 3 + Math.floor(r() * 4), y = 50 + r() * 130, v = 55 + r() * 35;
      for (let i = 0; i < n; i++) {
        this.birds.push({ x: dir > 0 ? -30 - i * 22 : VIEW_W + 30 + i * 22, y: y + Math.abs(i - n / 2) * 9 + r() * 6, v: v * dir, ph: r() * 6, s: 0.7 + r() * 0.5 });
      }
    }
    for (const b of this.birds) {
      b.x += b.v * dt;
      b.y += Math.sin(this.t * 0.9 + b.ph) * 6 * dt;
    }
    this.birds = this.birds.filter(b => b.x > -200 && b.x < VIEW_W + 200);
  }

  // za górami
  drawSky(ctx, camX) {
    const span = VIEW_W + 300;
    ctx.save();
    for (const c of this.clouds) {
      const x = ((((c.x - camX * 0.05) % span) + span) % span) - 150;
      ctx.drawImage(c.img, x - c.img.width / 2, c.y);
    }
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      const flap = Math.sin(this.t * 11 + b.ph) * 4 * b.s;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(b.x - 8 * b.s, b.y - flap);
      ctx.quadraticCurveTo(b.x - 3 * b.s, b.y - flap * 0.4 - 2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 3 * b.s, b.y - flap * 0.4 - 2, b.x + 8 * b.s, b.y - flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  // między drzewami a bambusami
  drawMid(ctx, camX) {
    for (const m of this.mist) {
      const w = m.img.width;
      const off = -((((this.t * m.v + camX * m.f) % w) + w) % w);
      ctx.drawImage(m.img, off, m.y);
      ctx.drawImage(m.img, off + w, m.y);
    }
    for (const l of this.leaves) drawFallingLeaf(ctx, l, camX, this.theme, this.t);
  }

  // trawa w świecie gry (po terenie); ugina się pod ninją
  drawWorld(ctx, camX, player) {
    ctx.save();
    ctx.strokeStyle = this.theme.top;
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.3;
    const px = player.cx, pf = player.y + player.h;
    for (const g of this.grass) {
      if (g.x < camX - 20 || g.x > camX + VIEW_W + 20) continue;
      let bend = Math.sin(this.t * 2.2 + g.x * 0.045 + g.ph) * 2 + this.wind * 3;
      const d = g.x - px;
      if (Math.abs(d) < 20 && Math.abs(pf - g.y) < 12) bend += Math.sign(d || 1) * (20 - Math.abs(d)) * 0.45;
      for (let i = 0; i < g.n; i++) {
        const bx = g.x + i * 3 - g.n, h = g.h * (0.75 + i * 0.2);
        ctx.beginPath();
        ctx.moveTo(bx, g.y);
        ctx.quadraticCurveTo(bx + bend * 0.3, g.y - h * 0.6, bx + bend + (i - 1) * 1.5, g.y - h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // duże, przejrzyste liście przed wszystkim (głębia)
  drawFront(ctx, camX) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    for (const l of this.front) drawFallingLeaf(ctx, l, camX, this.theme, this.t);
    ctx.restore();
  }
}

function newLeaf(r, z, anywhere) {
  return {
    x: r() * (VIEW_W + 60), y: anywhere ? r() * VIEW_H : -20,
    z, v: (22 + r() * 26) * z, rot: r() * 6, spin: (r() - 0.5) * 4, ph: r() * 6, size: 3 + r() * 2.5,
  };
}

function drawFallingLeaf(ctx, l, camX, t, time) {
  const span = VIEW_W + 60;
  const x = ((((l.x - camX * l.z * 0.6) % span) + span) % span) - 30;
  const s = l.size * l.z * 1.4;
  ctx.save();
  ctx.translate(x, l.y);
  ctx.rotate(l.rot);
  // przewracanie się liścia w powietrzu
  ctx.scale(1, 0.25 + Math.abs(Math.cos(time * 2.2 + l.ph)) * 0.75);
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * 0.7, s, 0);
  ctx.quadraticCurveTo(0, s * 0.7, -s, 0);
  ctx.fillStyle = l.z > 1 ? t.near : t.mid;
  ctx.globalAlpha *= 0.55;
  ctx.fill();
  ctx.globalAlpha /= 0.55;
  ctx.strokeStyle = t.ink;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.lineTo(s * 0.8, 0);
  ctx.stroke();
  ctx.restore();
}

function makeCloud(t, r) {
  const w = 150 + Math.floor(r() * 90), h = 56;
  const c = makeCanvas(w, h), x = c.getContext('2d');
  const bumps = [];
  for (let i = 0; i < 4; i++) bumps.push([18 + (i * (w - 36)) / 3 + (r() - 0.5) * 10, 34 - r() * 8, 13 + r() * 9]);
  x.beginPath();
  for (const [bx, by, br] of bumps) {
    x.moveTo(bx + br, by);
    x.arc(bx, by, br, 0, Math.PI * 2);
  }
  x.rect(14, 30, w - 28, 16);
  x.fillStyle = t.sky[0];
  x.globalAlpha = 0.85;
  x.fill();
  x.globalAlpha = 1;
  x.strokeStyle = t.far;
  x.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    x.lineWidth = pass ? 0.8 : 1.5;
    for (const [bx, by, br] of bumps) {
      x.beginPath();
      x.arc(bx + (r() - 0.5) * 2, by + (r() - 0.5) * 2, br, Math.PI * 1.05, Math.PI * 1.95);
      x.stroke();
    }
    x.beginPath();
    x.moveTo(10, 46 + (r() - 0.5) * 2);
    x.lineTo(w - 10, 46 + (r() - 0.5) * 2);
    x.stroke();
  }
  x.save();
  x.beginPath();
  x.rect(0, 36, w, 12);
  x.clip();
  hatchRect(x, 0, 36, w, 12, r, { color: t.far, alpha: 0.35, gap: 4, len: 10, angle: -0.8, width: 1 });
  x.restore();
  grain(x, w, h, r, 0.8);
  return c;
}

// Poziome pasmo mgły, zapętlone w poziomie.
function makeMistBand(t, r, h) {
  const W = VIEW_W;
  const c = makeCanvas(W, h), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(243,241,236,0)');
  g.addColorStop(0.5, 'rgba(243,241,236,0.5)');
  g.addColorStop(1, 'rgba(243,241,236,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, h);
  x.strokeStyle = t.far;
  x.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const sx = r() * W, sy = h * (0.3 + r() * 0.4), l = 30 + r() * 80;
    x.globalAlpha = 0.15 + r() * 0.2;
    x.lineWidth = 1 + r();
    for (const ox of [0, -W, W]) {
      x.beginPath();
      x.moveTo(sx + ox, sy);
      x.quadraticCurveTo(sx + ox + l / 2, sy - 3, sx + ox + l, sy);
      x.stroke();
    }
  }
  return c;
}
