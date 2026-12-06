'use strict';
// Bossowie pośredni — po jednym na planszę. Każdy zaczyna nieświadomy (drzemie / czuwa / medytuje):
// cichy cios z ukrycia zabiera mu 40% zdrowia. Walka zamyka bramy areny.

class MiniBoss extends Enemy {
  constructor(cx, feet, w, h, hp) {
    super(cx, feet, w, h);
    this.baseHp = hp;
    this.isBoss = true;
    this.isMini = true;
    this.reset();
  }
  reset() {
    super.reset();
    this.dormant = true;
    this.aware = false;
    this.state = 'idle';
    this.t = 0;
    this.nextT = 1.2;
    this.phase = 1;
    this.hitDone = false;
  }
  onAlarm() {}
  face(p) {
    this.facing = p.cx > this.cx ? 1 : -1;
  }
  toIdle(t) {
    this.state = 'idle';
    this.nextT = t;
    this.windT = this.atkT = 0;
  }
  hurt(dmg, g, opts) {
    if (this.dead) return;
    if (this.openingStrike(g, opts)) return this.checkDeath(g);
    if (this.dormant) this.wake(g);
    let d = dmg;
    if (this.stun > 0 && opts.melee) {
      d = Math.max(d * 2, 4);
      g.text(this.cx, this.y - 30, 'FINISHER!', '#fffefa', 18);
      g.slow = 0.3;
      this.stun = Math.min(this.stun, 0.25);
    }
    if (this.modifyDamage) d = this.modifyDamage(d, g, opts);
    if (d <= 0) return;
    this.hp -= d;
    this.flash = 0.12;
    Sfx.play('hit');
    g.puff(this.cx, this.cy, 6, 'ink');
    if (this.phase === 1 && this.hp <= this.maxHp / 2 && this.hp > 0) {
      this.phase = 2;
      if (this.onPhase2) this.onPhase2(g);
    }
    this.checkDeath(g);
  }
  checkDeath(g) {
    if (this.hp <= 0 && !this.dead) {
      this.hp = 0;
      this.dead = true;
      g.midBossDefeated(this);
    }
  }
}

function makeMiniBoss(type, cx, feet) {
  if (type === 'kunoichi') return new Kunoichi(cx, feet);
  if (type === 'samuraj') return new Samurai(cx, feet);
  return new Kapitan(cx, feet);
}

// ---------------------------------------------------------------- 1. Kapitan Straży
class Kapitan extends MiniBoss {
  constructor(cx, feet) {
    super(cx, feet, 30, 54, 14);
    this.title = 'Kapitan Straży';
    this.subtitle = 'Boss pośredni — Brama Bambusów';
    this.lines = { wake: 'Hę?! Kto śmie budzić kapitana?!', phase2: 'Straż! Do mnie!', defeat: 'Brama... padła...' };
    this.tip = 'Sparuj trzeci cios jego serii, by go ogłuszyć. Szarżę przeskocz — uderzenie w bramę go zamroczy.';
  }
  reset() {
    super.reset();
    this.combo = 0;
  }
  update(dt, g) {
    if (this.dead) return;
    const L = g.level, p = g.player;
    this.flash -= dt;
    if (this.dormant) {
      this.dormantWatch(g, 150);
      this.vx = 0;
      this.physics(dt, L);
      return;
    }
    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= 0.9;
      this.windT = this.atkT = 0;
      this.physics(dt, L);
      return;
    }
    const fast = this.phase === 2, dx = p.cx - this.cx;
    this.t -= dt;
    switch (this.state) {
      case 'idle':
        this.face(p);
        this.vx = Math.abs(dx) > 70 && !this.blocked(L, this.facing) ? this.facing * (fast ? 110 : 80) : 0;
        this.nextT -= dt;
        if (this.nextT <= 0) {
          if (Math.abs(dx) > 170 || Math.random() < 0.3) {
            this.state = 'stomp';
            this.t = fast ? 0.45 : 0.65;
            this.windT = this.t;
            Sfx.play('root');
            g.puff(this.cx, this.y + this.h, 8, 'dust');
          } else if (Math.abs(dx) < 110) {
            this.state = 'combo';
            this.combo = 0;
            this.windT = fast ? 0.32 : 0.45;
          } else this.nextT = 0.25;
        }
        break;
      case 'combo':
        this.vx = 0;
        if (this.windT > 0) {
          this.windT -= dt;
          if (this.windT <= 0) {
            this.atkT = 0.14;
            this.hitDone = false;
            Sfx.play('slash');
          }
        } else if (this.atkT > 0) {
          this.atkT -= dt;
          this.vx = this.blocked(L, this.facing) ? 0 : this.facing * 90;
          const box = { x: this.facing > 0 ? this.x + this.w : this.x - 56, y: this.y + 14, w: 56, h: 30 };
          if (!this.hitDone && aabb(box, p)) {
            this.hitDone = true;
            if (p.hurt(1, this, g) === 'parried') {
              if (this.combo === 2) {
                this.stun = 2;
                g.text(this.cx, this.y - 20, 'OGŁUSZONY!', '#fffefa', 18);
                this.toIdle(1.4);
                break;
              }
              this.vx = -this.facing * 120;
            }
          }
          if (this.atkT <= 0) {
            this.combo++;
            if (this.combo < 3) this.windT = fast ? 0.16 : 0.22;
            else this.toIdle(fast ? 0.7 : 1);
          }
        }
        break;
      case 'stomp':
        // zapowiedź szarży: tupnięcie, potem bieg na oślep
        this.vx = 0;
        this.windT = this.t;
        if (this.t <= 0) {
          this.state = 'charge';
          this.t = 2.2;
          this.windT = 0;
          Sfx.play('dash');
        }
        break;
      case 'charge':
        this.vx = this.facing * (fast ? 420 : 360);
        if (Math.random() < 0.5) g.puff(this.cx - this.facing * 14, this.y + this.h, 1, 'dust');
        if (aabb(this, p) && p.hurt(1, this, g) === 'parried') {
          this.stun = 1.6;
          this.vx = 0;
          this.toIdle(1.2);
          break;
        }
        if (this.hitWall || this.t <= 0) {
          if (this.hitWall) {
            this.stun = 1.5;
            g.shake = 10;
            Sfx.play('hit');
            g.text(this.cx, this.y - 20, 'ZAMROCZONY!', '#fffefa', 17);
            g.puff(this.cx + this.facing * 16, this.cy, 10, 'dust');
          }
          this.toIdle(1);
        }
        break;
    }
    this.anim += (dt * Math.abs(this.vx)) / 9;
    this.physics(dt, L);
  }
  onPhase2(g) {
    g.text(this.cx, this.y - 34, 'WZYWA POSIŁKI!', '#c8323a', 18);
    this.say(g, null, true, this.lines.phase2);
    Sfx.play('alarm');
    const [x1, x2] = g.def.arena;
    for (const col of [x1 + 2, x2 - 2]) {
      const e = new Guard(col * TILE + 16, this.sy + this.h);
      e.summoned = true;
      e.aware = true;
      e.alarmed = true;
      g.enemies.push(e);
      g.puff(e.cx, e.cy, 12, 'smoke');
    }
  }
  draw(ctx, g) {
    drawCaptain(ctx, this, g.time);
  }
}

// ---------------------------------------------------------------- 2. Kunoichi Cienia
class Kunoichi extends MiniBoss {
  constructor(cx, feet) {
    super(cx, feet, 22, 42, 12);
    this.title = 'Kunoichi Cienia';
    this.subtitle = 'Boss pośredni — Szepczące Korzenie';
    this.lines = { wake: 'Długo kazałeś na siebie czekać, cieniu.', vanish: ['Złap mnie, jeśli potrafisz.', 'Tu jestem... a może nie?'], phase2: 'Dość zabawy.', defeat: 'Twój cień... jest głębszy niż mój...' };
    this.tip = 'Znika w dymie, ale jej kroki słychać — idź za kręgami. Trafiona, gdy jest niewidoczna, obrywa podwójnie. Sparuj jej pchnięcie.';
  }
  reset() {
    super.reset();
    this.invis = false;
    this.glide = null;
    this.stepT = 0;
    this.spots = null;
  }
  findSpots(g) {
    const L = g.level, [x1, x2] = g.def.arena, s = [];
    for (let tx = x1 + 2; tx <= x2 - 2; tx++) {
      for (let ty = 4; ty <= 14; ty++) {
        if (L.tile(tx, ty) === ' ' && L.tile(tx, ty - 1) === ' ' && L.ground(tx, ty + 1)) s.push({ x: tx * TILE + 16, feet: (ty + 1) * TILE });
      }
    }
    return s;
  }
  update(dt, g) {
    if (this.dead) return;
    const L = g.level, p = g.player;
    this.flash -= dt;
    if (this.dormant) {
      this.dormantWatch(g, 210);
      this.physics(dt, L);
      return;
    }
    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= 0.9;
      this.invis = false;
      this.glide = null;
      this.physics(dt, L);
      return;
    }
    if (!this.spots) this.spots = this.findSpots(g);
    const fast = this.phase === 2, dx = p.cx - this.cx;
    this.t -= dt;
    this.vx = 0;
    switch (this.state) {
      case 'idle': {
        this.face(p);
        this.nextT -= dt;
        if (this.nextT <= 0) {
          const r = Math.random();
          if (r < 0.38) { this.state = 'kunai'; this.t = 0.4; this.atkT = 0.4; }
          else if (r < 0.75 || Math.abs(dx) > 320) this.startVanish(g);
          else { this.state = 'dashwind'; this.t = fast ? 0.38 : 0.5; }
        }
        break;
      }
      case 'kunai':
        this.atkT = this.t;
        if (this.t <= 0) {
          const n = fast ? 5 : 3;
          const base = Math.atan2(p.cy - (this.y + 16), p.cx - this.cx);
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.22;
            g.projectiles.push({ kind: 'arrow', owner: 'enemy', x: this.cx, y: this.y + 16, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, r: 5, dmg: 1, life: 2, grav: 0, src: this });
          }
          Sfx.play('throw');
          this.atkT = 0;
          this.toIdle(fast ? 0.55 : 0.85);
        }
        break;
      case 'vanish': {
        // niewidoczna sunie do nowej kryjówki; zdradzają ją tylko kręgi kroków
        const gl = this.glide;
        gl.k = Math.min(1, gl.k + dt / gl.dur);
        this.x = lerp(gl.x0, gl.x1, gl.k) - this.w / 2;
        this.y = lerp(gl.y0, gl.y1, gl.k) - this.h;
        this.facing = gl.x1 > gl.x0 ? 1 : -1;
        this.stepT -= dt;
        if (this.stepT <= 0) {
          this.stepT = 0.28;
          g.ring(this.cx, this.y + this.h, 48);
        }
        if (gl.k >= 1) {
          this.glide = null;
          this.state = 'reappear';
          this.t = 0.35;
        }
        this.anim += dt * 12;
        return;
      }
      case 'reappear':
        if (this.t <= 0) {
          this.invis = false;
          g.puff(this.cx, this.cy, 10, 'smoke');
          this.state = 'dashwind';
          this.t = fast ? 0.38 : 0.5;
        }
        break;
      case 'dashwind':
        this.face(p);
        if (this.t <= 0) {
          this.state = 'dash';
          this.t = 0.45;
          this.hitDone = false;
          Sfx.play('dash');
        }
        break;
      case 'dash':
        this.vx = this.facing * 560;
        if (!this.hitDone && aabb(this, p)) {
          this.hitDone = true;
          if (p.hurt(1, this, g) === 'parried') {
            this.stun = 1.8;
            this.vx = -this.facing * 150;
            g.text(this.cx, this.y - 20, 'OGŁUSZONA!', '#fffefa', 17);
            this.toIdle(1.2);
            break;
          }
        }
        if (this.hitWall || this.t <= 0) this.toIdle(fast ? 0.5 : 0.8);
        break;
    }
    this.anim += (dt * Math.abs(this.vx)) / 11;
    this.physics(dt, L);
  }
  startVanish(g) {
    const p = g.player;
    const far = this.spots.filter(s => Math.abs(s.x - this.cx) > 90);
    const pool = far.length ? far : this.spots;
    // woli miejsca z dala od ninji
    pool.sort((a, b) => Math.abs(b.x - p.cx) - Math.abs(a.x - p.cx));
    const s = pool[Math.floor(Math.random() * Math.min(4, pool.length))];
    if (Math.random() < 0.4) this.say(g, null, false, this.lines.vanish[Math.floor(Math.random() * 2)]);
    this.state = 'vanish';
    this.invis = true;
    this.glide = { x0: this.cx, y0: this.y + this.h, x1: s.x, y1: s.feet, k: 0, dur: 1.4 };
    this.vy = 0;
    Sfx.play('dash');
    g.puff(this.cx, this.cy, 16, 'smoke');
  }
  onPhase2(g) {
    this.say(g, null, true, this.lines.phase2);
  }
  modifyDamage(d, g) {
    if (this.invis) {
      g.text(this.cx, this.y - 24, 'WYKRYTA!', '#fffefa', 17);
      this.invis = false;
      this.glide = null;
      this.toIdle(0.6);
      return d * 2;
    }
    return d;
  }
  draw(ctx, g) {
    const t = g.time;
    ctx.save();
    if (this.invis) ctx.globalAlpha = 0.06;
    if (this.flash > 0) ctx.globalAlpha *= 0.5;
    const sitting = this.dormant;
    drawNinjaFigure(ctx, this.cx, this.y + this.h, this.facing, {
      body: '#5a5a5a', back: '#6e6e6e', band: '#efede7', noKatana: true, t,
      phase: this.anim, speed: this.invis ? 1 : 0, low: sitting,
      dash: this.state === 'dash', attack: this.state === 'kunai', attackProg: 1 - this.atkT / 0.4,
      hurt: this.stun > 0, lean: this.state === 'dashwind' ? 0.4 : 0,
    });
    ctx.restore();
    if (!this.invis) {
      // kucyk włosów
      const hx = this.cx - this.facing * 6, hy = this.y + this.h - (sitting ? 34 : 44);
      ctx.save();
      ctx.strokeStyle = '#2a2a2a';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(hx - this.facing * 8, hy + 2 + Math.sin(t * 6) * 2, hx - this.facing * 12, hy + 10);
      ctx.stroke();
      ctx.restore();
    }
    if (this.state === 'dashwind') {
      // zapowiedź pchnięcia: przerywana linia toru
      ctx.save();
      ctx.strokeStyle = 'rgba(200,50,58,0.75)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.cx, this.cy);
      ctx.lineTo(this.cx + this.facing * 250, this.cy);
      ctx.stroke();
      ctx.restore();
    }
    if (this.state === 'reappear' || this.state === 'kunai') {
      ctx.save();
      ctx.fillStyle = '#fffefa';
      ctx.globalAlpha = 0.6 + Math.sin(t * 40) * 0.4;
      ctx.beginPath();
      ctx.arc(this.cx + this.facing * 8, this.y + 14, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawMarker(ctx, this, this.cx, this.y - 16, t);
  }
}

// ---------------------------------------------------------------- 3. Pancerny Samuraj
class Samurai extends MiniBoss {
  constructor(cx, feet) {
    super(cx, feet, 32, 56, 18);
    this.title = 'Pancerny Samuraj';
    this.subtitle = 'Boss pośredni — Mglista Wioska';
    this.lines = { wake: 'Przerwałeś moją medytację. Zapłacisz krwią.', armor: 'Mój pancerz...!', naked: 'Bez pancerza jestem szybszy!', defeat: 'Godna... śmierć...' };
    this.tip = 'Pancerz odbija ciosy i shurikeny. Każde sparowane cięcie z góry kruszy jedną płytę. Niskie cięcie przeskocz, fale po ziemi też.';
  }
  reset() {
    super.reset();
    this.armor = 3;
    this.count = 0;
    this.clankT = 0;
    this.airborne = false;
  }
  update(dt, g) {
    if (this.dead) return;
    const L = g.level, p = g.player;
    this.flash -= dt;
    this.clankT -= dt;
    if (this.dormant) {
      this.dormantWatch(g, 130);
      this.physics(dt, L);
      return;
    }
    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= 0.85;
      this.windT = this.atkT = 0;
      this.physics(dt, L);
      return;
    }
    const naked = this.armor === 0, dx = p.cx - this.cx;
    const k = naked ? 0.7 : 1;
    switch (this.state) {
      case 'idle':
        this.face(p);
        this.vx = Math.abs(dx) > 80 && !this.blocked(L, this.facing) ? this.facing * (naked ? 105 : 55) : 0;
        this.nextT -= dt;
        if (this.nextT <= 0) {
          this.count++;
          this.vx = 0;
          if (this.count % 3 === 0 || Math.abs(dx) > 220) {
            this.state = 'leap';
            this.vy = -720;
            this.vx = this.facing * Math.min(380, Math.abs(dx) * 1.6);
            this.airborne = false;
            Sfx.play('jump');
          } else if (Math.abs(dx) < 140) {
            this.state = Math.random() < 0.55 ? 'overhead' : 'sweep';
            this.windT = (this.state === 'overhead' ? 0.8 : 0.55) * k;
          } else this.nextT = 0.2;
        }
        break;
      case 'overhead':
      case 'sweep': {
        if (this.windT > 0) {
          this.vx = 0;
          this.windT -= dt;
          if (this.windT <= 0) {
            this.atkT = this.state === 'overhead' ? 0.18 : 0.2;
            this.hitDone = false;
            Sfx.play('slash');
            g.shake = Math.max(g.shake, 4);
          }
        } else if (this.atkT > 0) {
          this.atkT -= dt;
          const fy = this.y + this.h;
          const box = this.state === 'overhead'
            ? { x: this.facing > 0 ? this.cx : this.cx - 74, y: this.y - 10, w: 74, h: 62 }
            : { x: this.facing > 0 ? this.cx : this.cx - 94, y: fy - 24, w: 94, h: 24 };
          if (!this.hitDone && aabb(box, p)) {
            this.hitDone = true;
            if (p.hurt(1, this, g) === 'parried') {
              if (this.state === 'overhead' && this.armor > 0) {
                this.armor--;
                g.text(this.cx, this.y - 30, this.armor ? 'PANCERZ PĘKA!' : 'BEZ PANCERZA — SZAŁ!', '#c8323a', 18);
                this.say(g, null, true, this.armor ? this.lines.armor : this.lines.naked);
                g.puff(this.cx, this.cy, 16, 'spark');
                this.stun = 2.2;
              } else this.stun = 1.2;
              this.toIdle(1);
              break;
            }
          }
          if (this.atkT <= 0) this.toIdle((this.state === 'overhead' ? 1.1 : 0.9) * k);
        }
        break;
      }
      case 'leap':
        if (!this.onGround) this.airborne = true;
        if (this.airborne && this.onGround) {
          // uderzenie o ziemię: dwie fale biegnące po podłodze (trzeba je przeskoczyć)
          this.vx = 0;
          g.shake = 12;
          Sfx.play('root');
          g.puff(this.cx, this.y + this.h, 14, 'dust');
          for (const d of [-1, 1]) {
            g.projectiles.push({ kind: 'wave', owner: 'enemy', x: this.cx + d * 20, y: this.y + this.h - 12, vx: d * 300, vy: 0, r: 12, dmg: 1, life: 1.8, grav: 0, unparryable: true, src: this });
          }
          this.toIdle(1.1 * k);
        }
        break;
    }
    this.anim += (dt * Math.abs(this.vx)) / 10;
    this.physics(dt, L);
  }
  modifyDamage(d, g, opts) {
    if (this.armor > 0 && this.stun <= 0) {
      if (opts && opts.melee && Weapon.current) Weapon.wear(2, g, this.cx, this.cy);
      if (this.clankT <= 0) {
        g.text(this.cx, this.y - 20, 'PANCERZ', '#bdbbb6', 13);
        this.clankT = 0.5;
      }
      Sfx.play('parry');
      g.puff(this.cx - this.facing * 8, this.cy, 5, 'spark');
      return 0;
    }
    return d;
  }
  onOpening(g) {
    if (this.armor > 0) this.armor--;
    g.text(this.cx, this.y - 54, 'Płyta pancerza pęka', '#fffefa', 13);
  }
  draw(ctx, g) {
    drawSamurai(ctx, this, g.time);
  }
}

// ---------------------------------------------------------------- rysunki bossów
function drawCaptain(ctx, e, time) {
  const cx = e.cx, fy = e.y + e.h;
  ctx.save();
  ctx.translate(cx, fy);
  if (e.dormant) ctx.rotate(-e.facing * 0.08);
  ctx.scale(1.25, 1.25);
  ctx.translate(-cx, -fy);
  drawGuard(ctx, e, time);
  // hełm z rogami (kuwagata) — znak kapitana
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#9a9893';
  ctx.lineWidth = 1.5;
  const hx = cx + e.facing * 2, hy = fy - 54;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + s * 3, hy);
    ctx.quadraticCurveTo(hx + s * 12, hy - 6, hx + s * 10, hy - 16);
    ctx.lineTo(hx + s * 7, hy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  if (e.dormant) drawZzz(ctx, cx + 16, e.y - 14, time);
}

function drawSamurai(ctx, e, time) {
  const cx = e.cx, fy = e.y + e.h, f = e.facing, fl = e.flash > 0;
  const metal = fl ? '#fffefa' : '#3a3a38', plate = fl ? '#fffefa' : '#5c5a56';
  ctx.save();
  ctx.translate(cx, fy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  let hipY = -24;
  if (e.dormant) {
    // medytacja: siad ze skrzyżowanymi nogami, miecz na kolanach
    hipY = -12;
    ctx.fillStyle = metal;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(0, -16, 18, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    drawWalkLegs(ctx, hipY, e.anim, Math.abs(e.vx) > 5, f, metal, 7);
  }
  const sy = hipY - 24;
  // tułów + płyty pancerza (ich liczba = pozostały pancerz)
  ctx.fillStyle = metal;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-13, hipY + 2);
  ctx.lineTo(13, hipY + 2);
  ctx.lineTo(15, sy);
  ctx.lineTo(-15, sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const y = sy + 4 + i * 7;
    ctx.fillStyle = i < e.armor ? plate : 'rgba(0,0,0,0)';
    ctx.strokeStyle = i < e.armor ? INK : 'rgba(239,237,231,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.rect(-12, y, 24, 6);
    if (i < e.armor) ctx.fill();
    ctx.stroke();
    if (i >= e.armor) {
      // pęknięta płyta
      ctx.beginPath();
      ctx.moveTo(-8, y);
      ctx.lineTo(-2, y + 6);
      ctx.lineTo(4, y + 1);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = INK;
  // naramienniki (sode)
  if (e.armor > 0) {
    ctx.fillStyle = plate;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.rect(s > 0 ? 12 : -22, sy - 2, 10, 14);
      ctx.fill();
      ctx.stroke();
    }
  }
  // hełm (kabuto) z półksiężycem i maską
  const hy = sy - 10;
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.arc(f * 2, hy, 10, Math.PI, 0);
  ctx.lineTo(f * 2 + 13, hy + 3);
  ctx.lineTo(f * 2 - 13, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d2d0ca';
  ctx.beginPath();
  ctx.arc(f * 2, hy - 12, 9, Math.PI * 1.15, Math.PI * 1.85);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#d2d0ca';
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#2a2a28';
  ctx.fillRect(f * 2 - 7, hy + 3, 14, 8);
  ctx.fillStyle = e.dormant ? '#5c5a56' : '#efede7';
  ctx.fillRect(f > 0 ? f * 2 : f * 2 - 6, hy + 5, 6, e.dormant ? 1 : 2);
  // katana: pozycja zależna od ataku
  let a0 = [f * 10, sy + 14], a1 = [f * 40, sy - 10];
  if (e.dormant) { a0 = [-16, -8]; a1 = [18, -8]; }
  else if (e.state === 'overhead' && e.windT > 0) { a0 = [f * 4, sy - 4]; a1 = [-f * 10, sy - 42]; }
  else if (e.state === 'overhead' && e.atkT > 0) { a0 = [f * 12, sy + 10]; a1 = [f * 64, sy + 30]; }
  else if (e.state === 'sweep' && e.windT > 0) { a0 = [-f * 6, hipY]; a1 = [-f * 40, hipY + 14]; }
  else if (e.state === 'sweep' && e.atkT > 0) { a0 = [f * 10, hipY + 4]; a1 = [f * 80, hipY + 16]; }
  ctx.strokeStyle = e.windT > 0 ? '#c8323a' : '#d8d6d0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a0[0], a0[1]);
  ctx.lineTo(a1[0], a1[1]);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  if (e.atkT > 0) drawSlash(ctx, cx + f * 14, e.state === 'sweep' ? fy - 10 : e.y + 20, f, 1 - e.atkT / 0.2, false, e.state === 'sweep' ? 70 : 56);
  drawMarker(ctx, e, cx, e.y - (e.dormant ? -10 : 22), time);
}
