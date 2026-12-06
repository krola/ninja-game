'use strict';
// Pułapki i niebezpieczeństwa otoczenia (nie wrogowie). Część zabija od razu, część rani i odrzuca.
//   V głaz na linie     — spada, gdy przejdziesz pod spodem; zgniata (także strażników). Shuriken przecina linę.
//   I bambusowe kolce   — wyskakują z ziemi w rytmie; zabijają.
//   P wahadło           — kolczasta kłoda na linie; rani i mocno odrzuca (np. w kolce).
//   % krusząca kładka   — rozpada się chwilę po wejściu, potem odrasta.
//   X sidła             — ranią, unieruchamiają i hałasują; złapią też goniącego strażnika.
//   R maska strzałowa   — strzela z muru w rytmie; strzały można sparować.

function makeHazards(L) {
  const list = [];
  for (const h of L.hazards) {
    if (h.type === 'V') list.push(new Boulder(L, h.tx, h.ty));
    else if (h.type === 'I') list.push(new SpikeTrap(h.tx, h.ty));
    else if (h.type === 'P') list.push(new Pendulum(h.tx, h.ty));
    else if (h.type === 'X') list.push(new BearTrap(h.tx, h.ty));
    else if (h.type === 'R') list.push(new ArrowTrap(L, h.tx, h.ty));
  }
  // kruszące się kładki: jedna pułapka na każdy ciągły odcinek
  const seen = new Set();
  for (const k of L.crumble) {
    if (seen.has(k)) continue;
    const [tx0, ty] = k.split(',').map(Number);
    let a = tx0, b = tx0;
    while (L.crumble.has(a - 1 + ',' + ty)) a--;
    while (L.crumble.has(b + 1 + ',' + ty)) b++;
    for (let x = a; x <= b; x++) seen.add(x + ',' + ty);
    list.push(new Crumble(a, b, ty));
  }
  return list;
}

// Najbliższe podłoże pod punktem (do cienia ostrzegawczego głazu).
function groundBelow(L, x, y) {
  for (let ty = Math.floor(y / TILE); ty < L.h; ty++) if (L.ground(Math.floor(x / TILE), ty)) return ty * TILE;
  return L.ph;
}

function inkRock(ctx, x, y, r, seed) {
  const g = rng(seed);
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, rr = r * (0.82 + g() * 0.3);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------- V: głaz na linie
class Boulder {
  constructor(L, tx, ty) {
    this.layer = 'high';
    this.ax = tx * TILE + 16;
    this.ay = ty * TILE;
    this.r = 15;
    this.seed = tx * 13 + ty;
    this.groundY = groundBelow(L, this.ax, this.ay + 60);
    this.reset();
  }
  reset() {
    this.state = 'hang';
    this.x = this.ax;
    this.y = this.ay + 44;
    this.vy = 0;
    this.t = 0;
    this.fade = 1;
  }
  drop(g) {
    if (this.state !== 'hang') return false;
    this.state = 'shake';
    this.t = 0.32;
    Sfx.play('root');
    return true;
  }
  // shuriken przecina linę — głaz spada od razu (przydatne na strażników)
  cut(box, g) {
    if (this.state !== 'hang') return false;
    const rope = { x: this.ax - 5, y: this.ay, w: 10, h: this.y - this.ay };
    if (!aabb(box, rope) && !aabb(box, { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 })) return false;
    this.state = 'fall';
    g.text(this.x, this.ay + 10, 'Lina przecięta', '#fffefa', 13);
    return true;
  }
  update(dt, g) {
    const p = g.player;
    this.fade = Math.min(1, this.fade + dt * 2);
    if (this.state === 'hang') {
      // spada na stojącego pod spodem i na nadbiegającego (przy biegu trzeba się zatrzymać albo użyć dasha)
      const dx = p.cx - this.x, approaching = Math.abs(dx) < 130 && Math.sign(p.vx) === -Math.sign(dx) && Math.abs(p.vx) > 60;
      if ((Math.abs(dx) < 36 || approaching) && p.y > this.y && p.y < this.groundY && g.level.los(this.x, this.y + this.r + 2, p.cx, p.y + 4)) this.drop(g);
    } else if (this.state === 'shake') {
      this.t -= dt;
      if (Math.random() < 0.4) g.puff(this.x + rand(-10, 10), this.ay + 4, 1, 'dust');
      if (this.t <= 0) this.state = 'fall';
    } else if (this.state === 'fall') {
      this.vy = Math.min(this.vy + GRAV * dt, 1100);
      this.y += this.vy * dt;
      const box = { x: this.x - this.r + 3, y: this.y - this.r + 3, w: this.r * 2 - 6, h: this.r * 2 - 6 };
      if (aabb(box, p)) g.killPlayer('Zmiażdżony przez głaz!');
      for (const e of g.enemies) {
        if (!e.dead && !e.isBoss && aabb(box, e)) {
          g.text(e.cx, e.y - 24, 'ZMIAŻDŻONY!', '#fffefa', 15);
          g.onKill(e, 'normal');
        }
      }
      if (this.y + this.r >= this.groundY) {
        this.state = 'gone';
        this.t = 5;
        g.shake = Math.max(g.shake, 8);
        Sfx.play('kill');
        g.puff(this.x, this.groundY - 4, 12, 'dust');
        g.puff(this.x, this.groundY - 8, 10, 'shard');
        g.noise(this.x, this.groundY - 10, 230, 'crash');
      }
    } else if (this.state === 'gone') {
      this.t -= dt;
      if (this.t <= 0 && Math.abs(p.cx - this.ax) > 70) {
        this.reset();
        this.fade = 0;
      }
    }
  }
  draw(ctx, g) {
    if (this.state === 'gone') return;
    ctx.save();
    ctx.globalAlpha = this.fade;
    const jx = this.state === 'shake' ? Math.sin(g.time * 70) * 2 : 0;
    if (this.state !== 'fall') {
      ctx.strokeStyle = '#5a4a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.ax, this.ay);
      ctx.lineTo(this.x + jx, this.y - this.r);
      ctx.stroke();
    }
    if (this.state === 'shake') {
      // ostrzeżenie: przerywany cień na ziemi pod głazem
      ctx.strokeStyle = 'rgba(200,50,58,0.8)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(this.x, this.groundY - 2, 20, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#6b6964';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    inkRock(ctx, this.x + jx, this.y, this.r, this.seed);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,20,20,0.45)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(this.x + jx + i * 5 - 4, this.y - 6);
      ctx.lineTo(this.x + jx + i * 5 + 3, this.y + 8);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- I: bambusowe kolce z ziemi
class SpikeTrap {
  constructor(tx, ty) {
    this.layer = 'low';
    this.x = tx * TILE;
    this.y = ty * TILE;
    this.cycle = 3.2;
    this.off = ((tx * 0.37) % 1) * this.cycle;
    this.t = 0;
    this.wasOut = false;
  }
  reset() {
    this.t = 0;
  }
  phase() {
    const k = (this.t + this.off) % this.cycle;
    return k > 2.4 ? 'out' : k > 1.9 ? 'warn' : 'hidden';
  }
  update(dt, g) {
    this.t += dt;
    const ph = this.phase(), p = g.player;
    if (ph === 'out' && !this.wasOut && Math.abs(p.cx - this.x) < 420) Sfx.play('whoosh');
    this.wasOut = ph === 'out';
    if (ph !== 'out') return;
    const box = { x: this.x + 4, y: this.y + 6, w: TILE - 8, h: TILE - 6 };
    if (aabb(box, p)) g.killPlayer('Nadziany na bambusowe kolce!');
    for (const e of g.enemies) if (!e.dead && !e.isBoss && aabb(box, e)) g.onKill(e, 'normal');
  }
  draw(ctx, g) {
    const ph = this.phase(), x = this.x, fy = this.y + TILE;
    ctx.save();
    // deska z otworami
    ctx.fillStyle = '#5c5a56';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.fillRect(x + 1, fy - 4, TILE - 2, 4);
    ctx.strokeRect(x + 1, fy - 4, TILE - 2, 4);
    const k = (this.t + this.off) % this.cycle;
    const h = ph === 'out' ? 28 * Math.min(1, (k - 2.4) / 0.06) : ph === 'warn' ? 4 + Math.sin(g.time * 50) * 1.5 : 0;
    if (h > 0) {
      for (let i = 0; i < 4; i++) {
        const sx = x + 3 + i * 7;
        ctx.fillStyle = '#9a9893';
        ctx.beginPath();
        ctx.moveTo(sx, fy - 3);
        ctx.lineTo(sx + 3.5, fy - 3 - h);
        ctx.lineTo(sx + 7, fy - 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (ph === 'warn') {
        ctx.fillStyle = 'rgba(200,50,58,0.7)';
        ctx.fillRect(x + 2, fy - 6, TILE - 4, 2);
      }
    } else {
      ctx.fillStyle = INK;
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 5 + i * 7, fy - 3, 2, 1.5);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- P: wahadło z kolczastą kłodą
class Pendulum {
  constructor(tx, ty) {
    this.layer = 'high';
    this.ax = tx * TILE + 16;
    this.ay = ty * TILE + 4;
    this.len = 128;
    this.amp = 1.05;
    this.period = 2.6;
    this.off = tx * 0.9;
    this.t = 0;
    this.hitCd = 0;
    this.update(0, null);
  }
  reset() {
    this.hitCd = 0;
  }
  update(dt, g) {
    this.t += dt;
    this.hitCd -= dt;
    const w = (Math.PI * 2) / this.period;
    this.ang = this.amp * Math.sin(w * this.t + this.off);
    this.dir = Math.sign(Math.cos(w * this.t + this.off)) || 1;
    this.bx = this.ax + Math.sin(this.ang) * this.len;
    this.by = this.ay + Math.cos(this.ang) * this.len;
    if (!g) return;
    const p = g.player;
    if (Math.abs(this.ang) < 0.1 && Math.abs(p.cx - this.bx) < 240 && this.hitCd < -0.5) {
      Sfx.play('whoosh');
      this.hitCd = 0;
    }
    const nx = clamp(this.bx, p.x, p.x + p.w), ny = clamp(this.by, p.y, p.y + p.h);
    if (Math.hypot(this.bx - nx, this.by - ny) < 17 && this.hitCd <= 0) {
      // kierunek odrzutu = kierunek ruchu wahadła
      const r = p.hurt(1, { x: this.bx - this.dir * 30, w: 0 }, g, true);
      if (r === 'hit') {
        this.hitCd = 0.6;
        p.vx = this.dir * 470;
        p.vy = -340;
        g.text(p.cx, p.y - 24, 'ŁUP!', '#fffefa', 16);
      }
    }
  }
  draw(ctx, g) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#5c5a56';
    ctx.lineWidth = 1.5;
    ctx.fillRect(this.ax - 22, this.ay - 6, 44, 6);
    ctx.strokeRect(this.ax - 22, this.ay - 6, 44, 6);
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.ax, this.ay);
    ctx.lineTo(this.bx, this.by);
    ctx.stroke();
    ctx.translate(this.bx, this.by);
    ctx.rotate(-this.ang);
    ctx.fillStyle = '#6b6964';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d2d0ca';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, ex = Math.cos(a) * 18, ey = Math.sin(a) * 10;
      ctx.beginPath();
      ctx.moveTo(ex - Math.sin(a) * 3, ey + Math.cos(a) * 2);
      ctx.lineTo(ex * 1.45, ey * 1.6);
      ctx.lineTo(ex + Math.sin(a) * 3, ey - Math.cos(a) * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- %: krusząca się kładka
class Crumble {
  constructor(a, b, ty) {
    this.layer = 'low';
    this.a = a;
    this.b = b;
    this.ty = ty;
    this.state = 'solid';
    this.t = 0;
  }
  reset(g) {
    this.state = 'solid';
    this.set(g.level, '=');
  }
  set(L, ch) {
    for (let x = this.a; x <= this.b; x++) L.grid[this.ty][x] = ch;
  }
  update(dt, g) {
    const p = g.player, L = g.level;
    const x0 = this.a * TILE, x1 = (this.b + 1) * TILE, top = this.ty * TILE;
    if (this.state === 'solid') {
      if (p.onGround && Math.abs(p.y + p.h - top) < 2 && p.x + p.w > x0 && p.x < x1) {
        this.state = 'shake';
        this.t = 0.55;
        Sfx.play('crack');
      }
    } else if (this.state === 'shake') {
      this.t -= dt;
      if (Math.random() < 0.3) g.puff(rand(x0, x1), top + 8, 1, 'dust');
      if (this.t <= 0) {
        this.state = 'gone';
        this.t = 3.5;
        this.set(L, ' ');
        Sfx.play('crack');
        for (let x = this.a; x <= this.b; x++) g.puff(x * TILE + 16, top + 4, 4, 'shard');
      }
    } else if (this.state === 'gone') {
      this.t -= dt;
      if (this.t <= 0 && !aabb(p, { x: x0, y: top - 4, w: x1 - x0, h: 16 })) {
        this.state = 'solid';
        this.set(L, '=');
        g.puff((x0 + x1) / 2, top + 4, 6, 'dust');
      }
    }
  }
  draw(ctx, g) {
    if (this.state === 'gone') return;
    const jx = this.state === 'shake' ? Math.sin(g.time * 60) * 1.5 : 0;
    ctx.save();
    for (let x = this.a; x <= this.b; x++) {
      const px = x * TILE + jx, py = this.ty * TILE;
      ctx.fillStyle = '#8a7a66';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(px, py, TILE, 9);
      ctx.strokeRect(px, py, TILE, 9);
      // pęknięcia — wygląda na spróchniałą
      ctx.beginPath();
      ctx.moveTo(px + 6, py);
      ctx.lineTo(px + 10, py + 5);
      ctx.lineTo(px + 8, py + 9);
      ctx.moveTo(px + 22, py + 9);
      ctx.lineTo(px + 19, py + 4);
      ctx.lineTo(px + 24, py + 1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- X: sidła
class BearTrap {
  constructor(tx, ty) {
    this.layer = 'low';
    this.x = tx * TILE + 16;
    this.y = (ty + 1) * TILE;
    this.reset();
  }
  reset() {
    this.armed = true;
    this.t = 0;
  }
  snap(g, x, y) {
    this.armed = false;
    this.t = 6;
    Sfx.play('crack');
    Sfx.play('hit');
    g.puff(this.x, this.y - 6, 6, 'spark');
    g.noise(this.x, this.y - 10, 240, 'trap');
  }
  update(dt, g) {
    const p = g.player;
    const on = b => Math.abs(b.cx - this.x) < 13 && Math.abs(b.y + b.h - this.y) < 4;
    if (this.armed) {
      if (p.onGround && p.dashT <= 0 && on(p)) {
        this.snap(g);
        p.hurt(1, { x: this.x, w: 0 }, g, true);
        p.vx = 0;
        p.vy = 0;
        p.trapT = 1.1;
        g.text(p.cx, p.y - 26, 'SIDŁA!', '#c8323a', 16);
        return;
      }
      for (const e of g.enemies) {
        if (e.dead || e.isBoss || !e.aware || !on(e)) continue;
        this.snap(g);
        e.stun = 2;
        e.hp -= 1;
        g.text(e.cx, e.y - 26, 'WPADŁ W SIDŁA!', '#fffefa', 14);
        if (e.hp <= 0) g.onKill(e, 'normal');
        return;
      }
    } else {
      this.t -= dt;
      if (this.t <= 0 && !on(p)) this.armed = true;
    }
  }
  draw(ctx, g) {
    const x = this.x, y = this.y;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#5c5a56';
    ctx.lineWidth = 1.3;
    if (this.armed) {
      // rozwarte szczęki leżące płasko w trawie
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 13, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d2d0ca';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 3.6 - 1.5, y - 3);
        ctx.lineTo(x + i * 3.6, y - 7);
        ctx.lineTo(x + i * 3.6 + 1.5, y - 3);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // zatrzaśnięte, sterczące szczęki
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x - 12, y - 1);
        ctx.quadraticCurveTo(x, y - 14 - s * 2, x + 12, y - 1);
        ctx.stroke();
      }
      ctx.fillStyle = '#d2d0ca';
      for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 4 - 1, y - 11, 2, 5);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- R: kamienna maska strzelająca z muru
class ArrowTrap {
  constructor(L, tx, ty) {
    this.layer = 'high';
    this.dir = L.solid(tx + 1, ty) ? -1 : 1;
    this.x = this.dir > 0 ? (tx + 1) * TILE : tx * TILE;
    this.y = ty * TILE + 16;
    this.period = 2.4;
    this.off = (tx % 3) * 0.6;
    this.t = 0;
  }
  reset() {
    this.t = 0;
  }
  update(dt, g) {
    const p = g.player;
    if (Math.abs(p.cx - this.x) > 480 || Math.abs(p.cy - this.y) > 220) return;
    const prev = (this.t + this.off) % this.period;
    this.t += dt;
    const k = (this.t + this.off) % this.period;
    if (k < prev) {
      g.projectiles.push({ kind: 'arrow', owner: 'enemy', x: this.x + this.dir * 6, y: this.y, vx: this.dir * 430, vy: 0, r: 5, dmg: 1, life: 2.5, grav: 0, src: null });
      Sfx.play('throw');
    }
  }
  draw(ctx, g) {
    const k = (this.t + this.off) % this.period, warn = k > this.period - 0.45;
    const x = this.x - this.dir * 9, y = this.y;
    ctx.save();
    ctx.fillStyle = '#9a9893';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(x - 5, y - 6, 3, 2);
    ctx.fillRect(x + 2, y - 6, 3, 2);
    ctx.fillStyle = warn ? '#c8323a' : '#1b1b1b';
    ctx.beginPath();
    ctx.arc(x + this.dir * 2, y + 3, warn ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
