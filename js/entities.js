'use strict';
// Ninja, wrogowie i boss. Każda encja dostaje w update() scenę gry `g`.

class Player {
  constructor(x, feet) {
    this.w = 22;
    this.h = 44;
    this.reset(x, feet);
  }
  reset(x, feet) {
    this.h = 44;
    this.x = x - this.w / 2;
    this.y = feet - this.h;
    this.vx = this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyote = this.jumpBuf = 0;
    this.slideT = 0;
    this.crouch = false;
    this.dashT = this.dashCd = 0;
    this.airDash = true;
    this.airJumps = 0;
    this.atkT = this.atkCd = 0;
    this.atkDur = 0.16;
    this.hitSet = null;
    this.parryT = this.parryCd = 0;
    this.invuln = 0;
    this.flameT = 0;
    this.dropT = 0;
    this.dropping = false;
    this.anim = 0;
    this.runPh = 0;
    this.lean = 0;
    this.squash = 0;
    this.hidden = false;
    this.inBush = false;
    this.zone = 'normal';
    this.stepT = 0;
    this.trapT = 0;
    // dwie wstęgi opaski: [liczba segmentów, długość segmentu]
    this.knot = { x: this.cx - this.facing * 7, y: this.y + 6 };
    this.ribbons = [[9, 4.4], [7, 4]].map(([n]) => Array.from({ length: n }, () => ({ x: this.knot.x, y: this.knot.y, px: this.knot.x, py: this.knot.y })));
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  setH(h) {
    this.y += this.h - h;
    this.h = h;
  }
  canStand(L) {
    return !L.rectSolid(this.x, this.y + this.h - 44, this.w, 44);
  }
  attackBox() {
    if (Weapon.current) {
      const r = Weapon.reachPx() * (this.crouch ? 0.8 : 1);
      const cy = this.y + this.h - (this.crouch ? 14 : 26);
      return { x: this.facing > 0 ? this.x + this.w - 4 : this.x + 4 - (r + 6), y: cy - r * 0.7, w: r + 6, h: r * 1.3 };
    }
    const h = this.crouch ? 30 : 40;
    return { x: this.facing > 0 ? this.x + this.w - 4 : this.x - 42, y: this.y + this.h - h - 2, w: 46, h };
  }
  update(dt, g) {
    const S = g.stats, L = g.level;
    for (const k of ['coyote', 'jumpBuf', 'dashCd', 'atkCd', 'parryCd', 'invuln', 'flameT', 'parryT', 'dropT']) {
      this[k] = Math.max(0, this[k] - dt);
    }
    if (this.trapT > 0) this.trapT -= dt;
    const caught = this.trapT > 0; // w sidłach: bez biegu, skoku i dasha
    const dir = caught ? 0 : (Input.held('right') ? 1 : 0) - (Input.held('left') ? 1 : 0);
    const jumpHit = !caught && (Input.hit('jump') || Input.hit('up'));
    const jumpHeld = Input.held('jump') || Input.held('up');
    const downHeld = Input.held('down');
    if (jumpHit) this.jumpBuf = 0.12;
    if (caught) this.jumpBuf = 0;
    if (this.onGround) {
      this.coyote = 0.1;
      this.airDash = true;
      this.airJumps = S.doubleJump ? 1 : 0;
    }
    this.chi = Math.min(S.maxChi, this.chi + 5 * dt);

    // dymny dash
    if (!caught && Input.hit('dash') && this.dashCd <= 0 && this.chi >= S.dashCost && (this.onGround || this.airDash)) {
      this.chi -= S.dashCost;
      this.dashT = S.dashSpeed > 700 ? 0.19 : 0.16;
      this.dashCd = 0.4;
      if (!this.onGround) this.airDash = false;
      if (dir) this.facing = dir;
      this.slideT = 0;
      Sfx.play('dash');
      g.puff(this.cx, this.cy, 10, 'smoke');
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.facing * S.dashSpeed;
      this.vy = 0;
      if (Math.random() < 0.6) g.puff(this.cx - this.facing * 10, this.cy, 1, 'smoke');
      moveBody(this, L, dt);
      if (this.dashT <= 0) this.vx = this.facing * S.speed;
      this.animate(dt, S);
      this.updateScarf(dt);
      return;
    }

    // ślizg i kucanie
    if (this.slideT > 0) {
      this.slideT -= dt;
      this.vx *= 1 - 2.2 * dt;
      if (this.slideT <= 0 || Math.abs(this.vx) < 60 || !this.onGround) this.slideT = 0;
    } else if (Input.hit('down') && this.onGround && Math.abs(this.vx) > S.speed * 0.6) {
      this.slideT = 0.5;
      this.vx = this.facing * Math.max(Math.abs(this.vx), S.speed * 1.7);
      Sfx.play('slide');
      g.puff(this.cx, this.y + this.h, 5, 'dust');
    }
    const wantLow = this.slideT > 0 || (downHeld && this.onGround);
    if (wantLow) {
      if (this.h !== 22) this.setH(22);
      this.crouch = true;
    } else if (this.h !== 44) {
      if (this.canStand(L)) {
        this.setH(44);
        this.crouch = false;
      } else this.crouch = true;
    } else this.crouch = false;

    // ruch poziomy
    if (this.slideT <= 0) {
      const max = this.crouch ? S.speed * 0.4 : S.speed;
      if (dir) {
        this.vx = approach(this.vx, dir * max, (this.onGround ? 2600 : 1700) * dt);
        this.facing = dir;
      } else this.vx = approach(this.vx, 0, (this.onGround ? 2400 : 600) * dt);
    }

    // zeskok z kładki: ↓ + skok
    if (this.jumpBuf > 0 && downHeld && this.onGround && L.onOneWay(this)) {
      this.dropT = 0.25;
      this.jumpBuf = 0;
      this.y += 2;
    }
    this.dropping = this.dropT > 0;

    // skok (coyote time + bufor) i podwójny skok
    if (this.jumpBuf > 0 && this.coyote > 0 && (!this.crouch || this.canStand(L))) {
      if (this.h !== 44) this.setH(44);
      this.crouch = false;
      this.vy = -S.jumpV;
      this.coyote = 0;
      this.jumpBuf = 0;
      this.slideT = 0;
      this.squash = -0.16;
      Sfx.play('jump');
      g.puff(this.cx, this.y + this.h, 4, 'dust');
    } else if (this.jumpBuf > 0 && !this.onGround && this.coyote <= 0 && this.airJumps > 0) {
      this.airJumps--;
      this.vy = -S.jumpV * 0.9;
      this.jumpBuf = 0;
      Sfx.play('jump');
      g.puff(this.cx, this.y + this.h, 6, 'smoke');
    }

    // grawitacja: krótszy skok po puszczeniu, lekkie zawieszenie w szczycie
    let gmul = 1;
    if (this.vy < 0 && !jumpHeld) gmul = 2.4;
    else if (Math.abs(this.vy) < 80 && jumpHeld) gmul = 0.7;
    this.vy = Math.min(this.vy + GRAV * gmul * dt, 950);

    // walka
    if (Input.hit('attack') && this.atkCd <= 0 && this.slideT <= 0) {
      this.atkT = this.atkDur = S.swing;
      this.atkCd = S.atkCd;
      this.hitSet = new Set();
      this.scraped = false;
      Sfx.play('slash');
    }
    if (this.atkT > 0) {
      this.atkT -= dt;
      g.playerAttack(this.attackBox(), this.hitSet, S.dmg + (this.flameT > 0 ? 1 : 0));
      if (Weapon.current && !this.scraped) this.scrapeTerrain(g, L);
    }
    if (Input.hit('throw') && this.chi >= 10 && this.atkCd <= 0) {
      this.chi -= 10;
      this.atkCd = 0.22;
      g.projectiles.push({ kind: 'shuriken', owner: 'player', x: this.cx + this.facing * 12, y: this.y + (this.crouch ? 10 : 16), vx: this.facing * 640, vy: 0, r: 8, dmg: 1, life: 1.2, grav: 0 });
      Sfx.play('throw');
    }
    if (Input.hit('spirit')) {
      if (!Weapon.current) g.text(this.cx, this.y - 20, 'Najpierw narysuj broń w Kuźni (F na mapie)', '#fffefa', 13);
      else if (g.spirit) g.text(this.cx, this.y - 20, 'Broń już walczy!', '#fffefa', 13);
      else if (this.chi < 40) g.text(this.cx, this.y - 20, 'Za mało chi (40)', '#fffefa', 13);
      else {
        this.chi -= 40;
        g.spirit = new WeaponSpirit(g);
      }
    }
    if (Input.hit('parry') && this.parryCd <= 0) {
      this.parryT = S.parryWin;
      this.parryCd = 0.45;
      Sfx.play('whoosh');
    }

    const wasGround = this.onGround, impact = this.vy;
    moveBody(this, L, dt);
    if (!wasGround && this.onGround && impact > 250) {
      // lądowanie: przysiad proporcjonalny do prędkości upadku
      this.squash = clamp(impact / 1100, 0.08, 0.3);
      if (impact > 600) {
        g.puff(this.cx, this.y + this.h, 6, 'dust');
        g.noise(this.cx, this.y + this.h, 150, 'land');
      }
    }
    this.animate(dt, S);
    this.inBush = L.bushOverlap(this);
    // strefa: światło lampy / cień / zwykła. W świetle nie ukryjesz się nawet w krzakach.
    this.zone = g.lightAt(this.cx, this.y + this.h * 0.5);
    const still = Math.abs(this.vx) < 20;
    this.hidden = this.zone !== 'light' && ((this.inBush && (this.crouch || S.bushMoving)) || (this.zone === 'shadow' && this.crouch && still));
    // bieg hałasuje; kucanie i ślizg są ciche
    if (this.onGround && !this.crouch && this.slideT <= 0 && Math.abs(this.vx) > 150) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.32;
        g.noise(this.cx, this.y + this.h, 105 * (1 - 0.12 * S.stealth), 'step');
      }
    } else this.stepT = 0;
    this.anim += dt * Math.max(2, Math.abs(this.vx) / 22);
    this.updateScarf(dt);
  }
  // Ostrze narysowanej broni trafia w ścianę lub skałę (albo szoruje o ziemię w kucnięciu): kreda się kruszy.
  scrapeTerrain(g, L) {
    const r = Weapon.reachPx(), f = this.facing;
    const hy = this.y + this.h - (this.crouch ? 14 : 26);
    const x0 = f > 0 ? this.x + this.w + r * 0.45 : this.x - r;
    const tip = { x: x0, y: hy - r * 0.55, w: r * 0.55, h: r * 0.8 };
    if (!L.rectSolid(tip.x, tip.y, tip.w, tip.h)) return;
    this.scraped = true;
    const sx = f > 0 ? tip.x + tip.w * 0.4 : tip.x + tip.w * 0.6, sy = hy;
    Sfx.play('crack');
    g.puff(sx, sy, 6, 'spark');
    g.shake = Math.max(g.shake, 2);
    if (!g.scrapeTold) {
      g.scrapeTold = true;
      g.text(this.cx, this.y - 26, 'Kreda kruszy się o skałę!', '#fffefa', 13);
    }
    Weapon.wear(3, g, sx, sy);
  }
  // Stan animacji: faza kroku wg przebytej drogi, pochylenie wg prędkości, wygaszanie squash.
  animate(dt, S) {
    const sp = Math.abs(this.vx);
    this.runPh += (sp * dt) / (this.crouch ? 7 : 11);
    let lean = 0.05;
    if (this.dashT > 0) lean = 0.6;
    else if (this.onGround) lean = clamp((this.vx * this.facing) / S.speed, -0.3, 1) * 0.2 + (this.atkT > 0 ? 0.12 : 0);
    this.lean = approach(this.lean, lean, 3 * dt);
    this.squash = approach(this.squash, 0, 2.2 * dt);
  }
  // Wstęgi opaski: lina Verleta zaczepiona w węźle na głowie (pozycję węzła zwraca rysunek postaci).
  // Bezwładność + "wiatr" od ruchu: w biegu wstęgi płyną do tyłu, przy spadaniu unoszą się w górę.
  updateScarf(dt) {
    const k = this.knot, t = performance.now() / 1000;
    const speed = Math.min(1, Math.hypot(this.vx, this.vy) / 400);
    // lekki stały dryf do tyłu, żeby wstęgi nie chowały się za ciałem
    const ax = -this.vx * 2.6 - this.facing * 140, ay = 650 - this.vy * 0.8;
    this.ribbons.forEach((rb, ri) => {
      const seg = ri ? 4 : 4.4;
      rb[0].x = k.x;
      rb[0].y = k.y + ri * 1.5;
      for (let j = 1; j < rb.length; j++) {
        const p = rb[j];
        const vx = (p.x - p.px) * 0.93, vy = (p.y - p.py) * 0.93;
        p.px = p.x;
        p.py = p.y;
        // łopotanie: rośnie z prędkością i ku końcowi wstęgi
        const flap = Math.sin(t * 17 + j * 0.8 + ri * 2) * (40 + 420 * speed) * (j / rb.length);
        p.x += vx + ax * dt * dt;
        p.y += vy + (ay + flap) * dt * dt;
      }
      for (let it = 0; it < 4; it++) {
        for (let j = 1; j < rb.length; j++) {
          const a = rb[j - 1], b = rb[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - seg) / d;
          if (j === 1) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
          }
        }
      }
    });
  }
  hurt(dmg, src, g, unparryable) {
    if (g.state !== 'play' || this.dashT > 0) return 'miss';
    if (this.parryT > 0 && !unparryable) {
      g.onParry(src);
      return 'parried';
    }
    if (this.invuln > 0) return 'miss';
    this.hp -= dmg;
    this.invuln = 1;
    const sx = src.x + (src.w || 0) / 2;
    this.vx = (this.cx < sx ? -1 : 1) * 260;
    this.vy = -320;
    this.slideT = 0;
    Sfx.play('hurt');
    g.shake = 8;
    g.hitstop = 0.07;
    g.puff(this.cx, this.cy, 10, 'ink');
    if (this.hp <= 0) g.die();
    return 'hit';
  }
  draw(ctx, g) {
    const t = g.time;
    if (this.invuln > 0 && Math.floor(t * 20) % 2 === 0) return;
    ctx.save();
    if (this.hidden) ctx.globalAlpha = 0.55;
    drawScarf(ctx, this.ribbons[1], 1, 2.8);
    drawScarf(ctx, this.ribbons[0]);
    if (this.dashT > 0) ctx.globalAlpha *= 0.55;
    this.knot = drawNinjaFigure(ctx, this.cx, this.y + this.h, this.facing, {
      phase: this.runPh,
      speed: this.onGround ? clamp(Math.abs(this.vx) / g.stats.speed, 0, 1) : 0,
      lean: this.lean,
      vy: this.vy,
      air: !this.onGround,
      low: this.crouch && this.slideT <= 0,
      slide: this.slideT > 0,
      dash: this.dashT > 0,
      attack: this.atkT > 0,
      attackProg: 1 - this.atkT / this.atkDur,
      parry: this.parryT > 0,
      hurt: this.invuln > 0.75,
      squash: this.squash,
      t: g.time,
      noKatana: !!Weapon.current,
    });
    if (Weapon.current) {
      // narysowana broń w dłoni: spoczynek za plecami, cios = zamach łukiem
      const r = Weapon.reachPx();
      const prog = this.atkT > 0 ? 1 - this.atkT / this.atkDur : -1;
      const hy = this.y + this.h - (this.crouch ? 14 : 26);
      if (prog >= 0) drawSlash(ctx, this.cx + this.facing * 8, hy, this.facing, prog, this.flameT > 0, r * 0.9);
      const ang = prog >= 0 ? lerp(-1.4, 1.9, easeOut(prog)) : this.slideT > 0 ? 1.4 : -0.5;
      Weapon.drawHeld(ctx, this.cx + this.facing * 8, hy, this.facing, ang, r * (this.crouch && prog < 0 ? 0.8 : 1));
    }
    ctx.restore();
    if (this.atkT > 0 && !Weapon.current) {
      drawSlash(ctx, this.cx + this.facing * 8, this.y + this.h - (this.crouch ? 14 : 26), this.facing, 1 - this.atkT / this.atkDur, this.flameT > 0);
    }
    if (this.parryT > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(214,214,214,${this.parryT * 4})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- wrogowie
class Enemy {
  constructor(cx, feet, w, h) {
    this.w = w;
    this.h = h;
    this.sx = cx - w / 2;
    this.sy = feet - h;
    this.dead = false;
    this.baseHp = 1;
    this.coneHalf = 0.55;
    this.reset();
  }
  reset() {
    this.x = this.sx;
    this.y = this.sy;
    this.vx = this.vy = 0;
    this.facing = -1;
    this.stun = this.flash = 0;
    this.aware = false;
    this.alarmed = false;
    this.meter = 0;
    this.lostT = 0;
    this.anim = 0;
    this.windT = this.atkT = this.cd = 0;
    this.invest = null;
    this.maxHp = this.hp = this.baseHp;
  }
  say(g, key, force, text, delay) {
    g.say(this, key, force, text, delay);
  }
  canSeePoint(g, x, y) {
    const ex = this.cx, ey = this.y + 10, dx = x - ex, dy = y - ey;
    if (Math.hypot(dx, dy) > this.visionRange(g.alarm) || dx * this.facing <= 0) return false;
    if (Math.abs(dy) > Math.abs(dx) * Math.tan(this.coneHalf) + 24) return false;
    return g.level.los(ex, ey, x, y);
  }
  // Hałas: zwykły wróg obraca się w jego stronę; śpiący boss się budzi.
  hearNoise(x, y, g) {
    if (this.dormant) this.wake(g);
  }
  // Bossowie zaczynają nieświadomi. Budzą się, gdy zobaczą w pobliżu stojącego ninję albo usłyszą hałas.
  dormantWatch(g, range) {
    const p = g.player;
    if (g.state !== 'play') return;
    const d = Math.hypot(p.cx - this.cx, p.cy - this.cy);
    const sneaking = p.crouch || p.hidden;
    if ((d < range && !sneaking && g.level.los(this.cx, this.y + 10, p.cx, p.y + 8)) || d < 24) this.wake(g);
  }
  wake(g) {
    if (!this.dormant) return;
    this.dormant = false;
    this.aware = true;
    this.facing = g.player.cx > this.cx ? 1 : -1;
    g.startBossFight(this);
  }
  // Pierwszy cios w nieświadomego bossa: 40% zdrowia.
  openingStrike(g, opts) {
    if (!this.dormant || !opts.melee) return false;
    const d = Math.ceil(this.maxHp * 0.4);
    this.hp -= d;
    this.flash = 0.2;
    g.text(this.cx, this.y - 34, 'CIOS Z UKRYCIA!', '#c8323a', 20);
    g.text(this.cx + 24, this.y - 10, '-' + d, '#fffefa', 15);
    g.slow = 0.5;
    g.hitstop = 0.12;
    g.shake = 9;
    Sfx.play('kill');
    g.puff(this.cx, this.cy, 16, 'ink');
    if (this.onOpening) this.onOpening(g);
    this.wake(g);
    return true;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  onAlarm() {
    if (this.alarmed) return;
    this.alarmed = true;
    this.maxHp += 1;
    this.hp += 1;
    this.aware = true;
  }
  visionRange(alarm) {
    return this.aware ? 360 : alarm ? 300 : 230;
  }
  physics(dt, L) {
    this.vy = Math.min(this.vy + GRAV * dt, 900);
    moveBody(this, L, dt);
  }
  // Czy przed nami ściana albo krawędź (dir = kierunek ruchu).
  blocked(L, dir) {
    const fx = dir > 0 ? this.x + this.w + 2 : this.x - 2;
    const tx = Math.floor(fx / TILE);
    if (!this.aware && L.traps.has(tx + ',' + Math.floor((this.y + this.h - 4) / TILE))) return true;
    return L.solid(tx, Math.floor((this.y + this.h - 4) / TILE)) ||
      L.solid(tx, Math.floor((this.y + 4) / TILE)) ||
      !L.ground(tx, Math.floor((this.y + this.h + 2) / TILE));
  }
  canSee(g) {
    const p = g.player;
    if (g.state !== 'play') return false;
    const ex = this.cx, ey = this.y + 10;
    const dx = p.cx - ex, dy = p.cy - ey;
    const dist = Math.hypot(dx, dy);
    if (dist > this.visionRange(g.alarm)) return false;
    if (!this.aware) {
      if (p.hidden) return false;
      if (dx * this.facing <= 0) return dist < 30;
      if (Math.abs(dy) > Math.abs(dx) * Math.tan(this.coneHalf) + 20) return false;
    }
    return g.level.los(ex, ey, p.cx, p.y + 8);
  }
  // Wspólne wykrywanie: wskaźnik "?" rośnie, po zapełnieniu — alarm.
  detect(dt, g, sees) {
    if (sees) {
      const p = g.player, S = g.stats;
      const dist = Math.hypot(p.cx - this.cx, p.cy - this.cy);
      let time = 0.8 * (1 + 0.35 * S.stealth);
      if (p.inBush) time *= 2;
      if (p.zone === 'shadow') time *= 2.5;
      else if (p.zone === 'light') time *= 0.5;
      if (p.crouch) time *= 1.4;
      time *= clamp(dist / 200, 0.35, 1);
      this.meter += dt / time;
      this.facing = p.cx > this.cx ? 1 : -1;
      if (this.meter >= 1) {
        this.meter = 1;
        this.aware = true;
        g.triggerAlarm(this);
      }
    } else this.meter = Math.max(0, this.meter - dt * 0.35);
  }
  hurt(dmg, g, opts) {
    if (this.dead) return;
    if (opts.melee && !this.aware && this.stun <= 0) return g.onKill(this, 'stealth');
    if (opts.melee && this.stun > 0) return g.onKill(this, 'finisher');
    this.hp -= dmg;
    this.flash = 0.12;
    this.vx = (g.player.cx < this.cx ? 1 : -1) * 120;
    if (!this.aware) {
      this.aware = true;
      this.meter = 1;
    }
    Sfx.play('hit');
    g.puff(this.cx, this.cy, 6, 'ink');
    if (this.hp <= 0) g.onKill(this, 'normal');
  }
}

// Strażnik: patrol → podejrzenie → śledztwo (hałas, ciało, lampa) → walka → poszukiwania w ostatnim znanym miejscu.
// Strażnicy rozmawiają, ostrzegają się nawzajem, atakują po kolei (żeton ataku), a ranni wzywają pomocy.
class Guard extends Enemy {
  constructor(cx, feet) {
    super(cx, feet, 24, 44);
    this.baseHp = 3;
    this.reset();
  }
  reset() {
    super.reset();
    this.pauseT = 0;
    this.hitDone = false;
    this.lastSeen = null;
    this.searchT = 0;
    this.alertT = 0;
    this.fled = false;
    this.fleeT = 0;
    this.saidLost = false;
    this.chatT = 6 + Math.random() * 10;
  }
  visionRange(alarm) {
    // czujny po znalezieniu ciała / zgubieniu intruza: widzi dalej
    return this.aware ? 360 : (alarm ? 300 : 230) + (this.alertT > 0 ? 70 : 0);
  }
  update(dt, g) {
    if (this.dead) return;
    const L = g.level, p = g.player;
    this.flash -= dt;
    this.alertT -= dt;
    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= 0.9;
      this.windT = this.atkT = 0;
      this.physics(dt, L);
      return;
    }
    const sees = this.canSee(g);
    if (!this.aware) {
      const before = this.meter;
      this.detect(dt, g, sees);
      if (this.aware) {
        this.say(g, 'spot', true);
        this.lastSeen = { x: p.cx };
        callAllies(g, this, p.cx, 260, false);
      } else {
        if (sees && before <= 0.16 && this.meter > 0.16) this.say(g, 'suspicious');
        this.checkCorpses(g);
        if (this.meter > 0 && sees) this.vx = 0;
        else if (this.invest) this.investigate(dt, L, g);
        else this.patrol(dt, L, g);
      }
    } else if (this.fleeT > 0) {
      // ranny: chwilowy odwrót, żeby wezwać pomoc
      this.fleeT -= dt;
      const dir = p.cx > this.cx ? -1 : 1;
      this.vx = this.blocked(L, dir) ? 0 : dir * 130;
      this.facing = -dir;
    } else if (this.windT > 0) {
      this.windT -= dt;
      this.vx = 0;
      if (this.windT <= 0) {
        this.atkT = 0.15;
        this.hitDone = false;
        Sfx.play('slash');
      }
    } else if (this.atkT > 0) {
      this.atkT -= dt;
      this.vx = this.blocked(L, this.facing) ? 0 : this.facing * 110;
      const box = { x: this.facing > 0 ? this.x + this.w : this.x - 44, y: this.y + 8, w: 44, h: 30 };
      if (!this.hitDone && aabb(box, p)) {
        this.hitDone = true;
        if (p.hurt(1, this, g) === 'parried') {
          this.stun = 1.7;
          this.atkT = 0;
          this.vx = -this.facing * 200;
          if (Math.random() < 0.5) this.say(g, 'stunned', true);
        }
      }
      if (this.atkT <= 0) {
        this.cd = 0.6;
        if (g.token === this) g.token = null;
      }
    } else this.fight(dt, g, sees);
    this.anim += (dt * Math.abs(this.vx)) / 9;
    this.physics(dt, L);
  }
  patrol(dt, L, g) {
    if (this.pauseT > 0) {
      this.pauseT -= dt;
      this.vx = 0;
      if (this.pauseT <= 0) this.facing *= -1;
    } else {
      this.vx = this.facing * 55;
      if (this.blocked(L, this.facing)) {
        this.vx = 0;
        this.pauseT = 1.2;
      }
    }
    // pogawędki na warcie — słychać je tylko z bliska
    this.chatT -= dt;
    if (this.chatT <= 0) {
      this.chatT = 11 + Math.random() * 10;
      if (Math.abs(g.player.cx - this.cx) < 520) this.chatter(g);
    }
  }
  chatter(g) {
    const mate = g.enemies.find(e => e !== this && e instanceof Guard && !e.dead && !e.aware && !e.summoned && Math.abs(e.cx - this.cx) < 240);
    if (mate && Math.random() < 0.7) {
      const [a, b] = CONVOS[Math.floor(Math.random() * CONVOS.length)];
      this.facing = mate.cx > this.cx ? 1 : -1;
      mate.facing = -this.facing;
      this.say(g, null, true, a);
      g.say(mate, null, true, b, 2.4);
      mate.chatT = 12 + Math.random() * 8;
    } else this.say(g, 'idle');
  }
  fight(dt, g, sees) {
    const L = g.level, p = g.player;
    this.cd -= dt;
    if (sees) {
      this.lastSeen = { x: p.cx };
      this.lostT = 0;
      this.searchT = 0;
      this.saidLost = false;
    } else this.lostT += dt;
    if (!this.fled && this.hp === 1 && this.maxHp >= 3) {
      this.fled = true;
      this.fleeT = 1.8;
      this.say(g, 'wounded', true);
      callAllies(g, this, this.cx, 340, true);
      return;
    }
    if (!sees && !g.alarm) {
      // bez alarmu strażnik nie wie, gdzie jesteś: idzie w ostatnie znane miejsce i przeszukuje okolicę
      if (this.lostT > 0.6 && !this.saidLost) {
        this.saidLost = true;
        this.say(g, 'lost');
      }
      const tx = this.lastSeen ? this.lastSeen.x : this.cx, dx = tx - this.cx;
      if (this.searchT === 0 && Math.abs(dx) > 16 && !this.blocked(L, Math.sign(dx))) {
        this.facing = Math.sign(dx);
        this.vx = this.facing * 120;
      } else {
        const prev = Math.floor(this.searchT / 0.9);
        this.searchT += dt;
        this.vx = 0;
        if (Math.floor(this.searchT / 0.9) !== prev) this.facing *= -1;
      }
      if (this.lostT > 6) {
        this.aware = false;
        this.meter = 0;
        this.alertT = 14;
        this.lastSeen = null;
        this.searchT = 0;
        this.saidLost = false;
        this.say(g, 'giveup', true);
      }
      return;
    }
    const tx = sees || !this.lastSeen ? p.cx : this.lastSeen.x;
    const dx = tx - this.cx, dy = p.cy - this.cy;
    this.facing = dx > 0 ? 1 : -1;
    const close = Math.abs(dx) < 46 && Math.abs(dy) < 50;
    // żeton ataku: atakuje jeden strażnik naraz, reszta trzyma dystans
    const t = g.token;
    const myTurn = !t || t === this || t.dead || t.stun > 0 || !t.aware;
    if (close && this.cd <= 0 && myTurn && sees) {
      g.token = this;
      this.windT = this.alarmed ? 0.32 : 0.42;
      this.vx = 0;
    } else if (!myTurn && Math.abs(dx) < 90) {
      this.vx = Math.abs(dx) < 72 && !this.blocked(L, -this.facing) ? -this.facing * 60 : 0;
    } else if (Math.abs(dx) > 30 && !this.blocked(L, this.facing)) {
      this.vx = this.facing * (this.alarmed ? 170 : 140);
    } else this.vx = 0;
  }
  hearNoise(x, y, g, kind) {
    if (this.aware || this.dead || this.stun > 0) return;
    const fresh = !this.invest;
    this.invest = { x, look: 0 };
    this.meter = Math.max(this.meter, 0.15);
    this.facing = x > this.cx ? 1 : -1;
    if (fresh) {
      this.say(g, kind === 'lamp' ? 'lamp' : 'noise', kind === 'lamp');
      callAllies(g, this, x, 200, false);
    }
  }
  // Ciała zabitych: strażnik, który je zobaczy, idzie sprawdzić i staje się czujny.
  checkCorpses(g) {
    for (const e of g.enemies) {
      if (!e.dead || e.found || e.isBoss || e.vanished || e === this) continue;
      const cx = e.cx, cy = e.y + e.h - 6;
      if (!this.canSeePoint(g, cx, cy)) continue;
      e.found = true;
      this.alertT = 14;
      this.invest = { x: cx, look: 0 };
      this.meter = Math.max(this.meter, 0.5);
      this.say(g, 'corpse', true);
      callAllies(g, this, cx, 300, false);
      return;
    }
  }
  // Idzie sprawdzić źródło hałasu, rozgląda się i wraca do patrolu.
  investigate(dt, L, g) {
    const v = this.invest, dx = v.x - this.cx;
    if (v.look <= 0 && Math.abs(dx) > 14 && !this.blocked(L, Math.sign(dx))) {
      this.facing = Math.sign(dx);
      this.vx = this.facing * 75;
      return;
    }
    this.vx = 0;
    const prev = Math.floor(v.look / 0.8);
    v.look += dt;
    if (Math.floor(v.look / 0.8) !== prev) this.facing *= -1;
    if (v.look > 2.6) {
      this.invest = null;
      this.pauseT = 0.4;
      this.say(g, 'calm');
    }
  }
  draw(ctx, g) {
    drawGuard(ctx, this, g.time);
  }
}

// Strażnik zawiadamia sąsiadów: idą sprawdzić miejsce (albo — gdy ranny woła o pomoc — od razu ruszają do walki).
function callAllies(g, from, x, r, fight) {
  let answered = false;
  for (const e of g.enemies) {
    if (e === from || e.dead || e.isBoss || e.aware || !(e instanceof Guard || e instanceof Archer)) continue;
    if (Math.hypot(e.cx - from.cx, e.cy - from.cy) > r) continue;
    if (fight) {
      e.aware = true;
      e.lastSeen = { x };
    } else if (e instanceof Guard) {
      e.invest = { x, look: 0 };
      e.meter = Math.max(e.meter, 0.3);
    } else {
      e.facing = x > e.cx ? 1 : -1;
      e.meter = Math.max(e.meter, 0.3);
    }
    if (!answered) {
      answered = true;
      e.say(g, 'help', false, null, 1.2);
    }
  }
}

class Archer extends Enemy {
  constructor(cx, feet) {
    super(cx, feet, 22, 42);
    this.baseHp = 2;
    this.coneHalf = 0.8;
    this.reset();
  }
  reset() {
    super.reset();
    this.drawT = 0;
    this.drawMax = 0.55;
    this.shootCd = 0.8;
    this.lookT = 3;
  }
  visionRange(alarm) {
    return this.aware ? 420 : alarm ? 380 : 320;
  }
  update(dt, g) {
    if (this.dead) return;
    const L = g.level, p = g.player;
    this.flash -= dt;
    if (this.stun > 0) {
      this.stun -= dt;
      this.drawT = 0;
      this.vx *= 0.9;
      this.physics(dt, L);
      return;
    }
    const sees = this.canSee(g);
    this.vx = 0;
    if (!this.aware) {
      this.detect(dt, g, sees);
      if (this.aware) {
        this.say(g, 'archerSpot', true);
        callAllies(g, this, g.player.cx, 260, false);
      }
      // rozgląda się co kilka sekund — okno dla gracza
      if (this.meter <= 0) {
        this.lookT -= dt;
        if (this.lookT <= 0) {
          this.facing *= -1;
          this.lookT = 2.6;
        }
      }
    } else {
      const dx = p.cx - this.cx;
      this.facing = dx > 0 ? 1 : -1;
      if (Math.abs(dx) < 110 && Math.abs(p.cy - this.cy) < 60 && this.drawT <= 0) {
        // ucieka przy zbliżeniu
        if (!this.blocked(L, -this.facing)) {
          this.vx = -this.facing * 95;
          this.say(g, 'archerFlee');
        }
      }
      if (this.drawT > 0) {
        this.drawT -= dt;
        if (this.drawT <= 0) {
          const ax = p.cx - this.cx, ay = p.cy - (this.y + 16);
          const d = Math.hypot(ax, ay) || 1;
          g.projectiles.push({ kind: 'arrow', owner: 'enemy', x: this.cx + this.facing * 14, y: this.y + 16, vx: (ax / d) * 420, vy: (ay / d) * 420, r: 5, dmg: 1, life: 2.5, grav: 0, src: this });
          Sfx.play('throw');
          this.shootCd = this.alarmed ? 1.3 : 1.8;
        }
      } else if (sees) {
        this.shootCd -= dt;
        if (this.shootCd <= 0) this.drawT = this.drawMax;
        this.lostT = 0;
      } else {
        this.lostT += dt;
        if (this.lostT > 5 && !g.alarm) {
          this.aware = false;
          this.meter = 0;
        }
      }
    }
    this.anim += dt * Math.abs(this.vx) / 9;
    this.physics(dt, L);
  }
  hearNoise(x, y, g, kind) {
    if (this.aware || this.dead || this.stun > 0) return;
    this.facing = x > this.cx ? 1 : -1;
    this.meter = Math.max(this.meter, 0.3);
    this.lookT = 3;
    this.say(g, kind === 'lamp' ? 'lamp' : 'noise');
  }
  draw(ctx, g) {
    drawArcher(ctx, this, g.time);
  }
}

// ---------------------------------------------------------------- Boss 1: Strażnik Lasu
class Boss extends Enemy {
  constructor(cx, feet) {
    super(cx, feet, 84, 128);
    this.baseHp = 36;
    this.isBoss = true;
    this.title = 'Strażnik Lasu';
    this.subtitle = 'Boss — Las Cieni';
    this.lines = { wake: 'KTO... ZAKŁÓCA... CISZĘ LASU?', phase2: 'LAS... PŁONIE... GNIEWEM!', defeat: 'Las... znów... zaśnie...' };
    this.tip = 'Śpi, dopóki nie zakłócisz ciszy. Korzenie wyrastają tam, gdzie świeci ziemia. Sparuj zamach gałęzią, by go ogłuszyć.';
    this.reset();
  }
  reset() {
    super.reset();
    this.dormant = true;
    this.state = 'idle';
    this.t = 0;
    this.nextT = 1.8;
    this.phase = 1;
    this.roots = [];
    this.hitDone = false;
    this.last = '';
  }
  onAlarm() {}
  update(dt, g) {
    if (this.dead) return;
    const L = g.level, p = g.player;
    const groundY = this.sy + this.h;
    this.flash -= dt;
    const fast = this.phase === 2;
    if (this.dormant) {
      this.dormantWatch(g, 230);
      this.physics(dt, L);
      return;
    }

    // korzenie: ostrzeżenie → wybuch spod ziemi (nie da się ich sparować — trzeba uskoczyć)
    for (const r of this.roots) {
      r.t -= dt;
      if (r.state === 'warn' && r.t <= 0) {
        r.state = 'up';
        r.t = r.max = 0.5;
        Sfx.play('root');
        g.shake = Math.max(g.shake, 5);
        g.puff(r.x, groundY, 6, 'dust');
      } else if (r.state === 'up') {
        if (aabb({ x: r.x - 18, y: groundY - 108, w: 36, h: 108 }, p)) p.hurt(1, { x: r.x, w: 0 }, g, true);
      }
    }
    this.roots = this.roots.filter(r => r.state === 'warn' || r.t > 0);

    if (this.stun > 0) {
      this.stun -= dt;
      this.vx = 0;
      this.physics(dt, L);
      return;
    }
    if (this.phase === 1 && this.hp <= this.maxHp / 2) {
      this.phase = 2;
      this.state = 'roar';
      this.t = 1.2;
      Sfx.play('boss');
      g.shake = 14;
      g.text(this.cx, this.y - 20, 'FAZA WŚCIEKŁOŚCI', '#777777', 22);
      this.say(g, null, true, this.lines.phase2);
    }
    const dx = p.cx - this.cx;
    this.t -= dt;
    this.vx = 0;
    switch (this.state) {
      case 'idle': {
        this.facing = dx > 0 ? 1 : -1;
        if (Math.abs(dx) > 170) this.vx = this.facing * (fast ? 70 : 40);
        this.nextT -= dt;
        if (this.nextT <= 0) {
          const opts = ['roots', 'sweep', 'seeds'].filter(o => o !== this.last);
          const pick = Math.abs(dx) < 200 && Math.random() < 0.6 ? 'sweep' : opts[Math.floor(Math.random() * opts.length)];
          this.last = pick;
          this.start(pick, g);
        }
        break;
      }
      case 'cast':
        if (this.t <= 0) this.toIdle();
        break;
      case 'approach':
        this.facing = dx > 0 ? 1 : -1;
        this.vx = this.facing * (fast ? 150 : 110);
        if (Math.abs(dx) < 130 || this.t <= 0) {
          this.state = 'windup';
          this.t = fast ? 0.5 : 0.7;
        }
        break;
      case 'windup':
        if (this.t <= 0) {
          this.state = 'swing';
          this.t = 0.25;
          this.hitDone = false;
          Sfx.play('slash');
          g.shake = 6;
        }
        break;
      case 'swing': {
        const box = { x: this.facing > 0 ? this.cx : this.cx - 150, y: groundY - 70, w: 150, h: 70 };
        if (!this.hitDone && aabb(box, p)) {
          this.hitDone = true;
          if (p.hurt(1, this, g) === 'parried') {
            this.stun = 2.4;
            this.state = 'idle';
            this.nextT = 2.6;
            g.text(this.cx, this.y - 10, 'OGŁUSZONY!', '#d4d4d4', 20);
          }
        }
        if (this.t <= 0) {
          this.state = 'cast';
          this.t = 0.6;
        }
        break;
      }
      case 'seedWind':
        if (this.t <= 0) {
          const n = fast ? 5 : 3;
          for (let i = 0; i < n; i++) {
            const tx = p.cx + (i - (n - 1) / 2) * 70;
            const time = 0.9;
            g.projectiles.push({ kind: 'seed', owner: 'enemy', x: this.cx, y: this.y + 30, vx: (tx - this.cx) / time, vy: -560 + Math.random() * 80, r: 9, dmg: 1, life: 3, grav: 1100, src: this });
          }
          Sfx.play('throw');
          this.state = 'cast';
          this.t = 0.5;
        }
        break;
      case 'roar':
        if (this.t <= 0) this.toIdle();
        break;
    }
    // kontakt z ciałem
    if (aabb(this, p)) p.hurt(1, this, g, true);
    this.physics(dt, L);
  }
  start(kind, g) {
    const fast = this.phase === 2;
    if (kind === 'roots') {
      const n = fast ? 5 : 3, p = g.player;
      for (let i = 0; i < n; i++) {
        const x = clamp(p.cx + (i - (n - 1) / 2) * 84, 2 * TILE + 20, g.level.pw - 2 * TILE - 20);
        const w = (fast ? 0.65 : 0.9) + i * 0.08;
        this.roots.push({ x, state: 'warn', t: w, max: w });
      }
      this.state = 'cast';
      this.t = 0.9;
    } else if (kind === 'sweep') {
      this.state = 'approach';
      this.t = 1.6;
    } else {
      this.state = 'seedWind';
      this.t = 0.5;
    }
  }
  toIdle() {
    this.state = 'idle';
    this.nextT = this.phase === 2 ? 0.9 : 1.4;
  }
  hurt(dmg, g, opts) {
    if (this.dead) return;
    if (this.openingStrike(g, opts)) return;
    if (this.dormant) this.wake(g);
    let d = dmg;
    if (this.stun > 0 && opts.melee) d *= 2;
    this.hp -= d;
    this.flash = 0.1;
    Sfx.play('hit');
    g.puff(this.cx, this.cy, 6, 'leaf');
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      g.bossDefeated(this);
    }
  }
  draw(ctx, g) {
    const groundY = this.sy + this.h;
    for (const r of this.roots) drawRoot(ctx, r, groundY, g.time);
    drawBoss(ctx, this, g.time);
  }
}
