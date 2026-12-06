'use strict';
// Scena rozgrywki: jedna plansza-karta.

class PlayScene {
  constructor(idx) {
    this.idx = idx;
    this.def = LEVELS[idx];
    this.level = new Level(this.def);
    this.theme = THEMES[this.def.theme];
    this.terrain = makeTerrain(this.level, this.theme);
    this.bushes = makeBushes(this.level, this.theme);
    this.layers = makeLayers(this.theme, idx + 1);
    this.ambient = new Ambient(this.theme, this.def, this.level);
    this.stats = Progress.stats();
    const L = this.level;
    this.player = new Player(L.start.x, L.start.y);
    this.player.hp = this.stats.maxHp;
    this.player.chi = this.stats.maxChi;
    this.checkpoint = { x: L.start.x, y: L.start.y };
    this.enemies = L.spawns.map(s => {
      if (s.type === 'g') return new Guard(s.x, s.y);
      if (s.type === 'a') return new Archer(s.x, s.y);
      if (s.type === 'M') return makeMiniBoss(this.def.mini, s.x, s.y);
      return new Boss(s.x, s.y);
    });
    this.npcs = (this.def.npcs || []).map(n => {
      let feet = 15 * TILE;
      for (let ty = 14; ty > 0; ty--) if (L.tile(n.col, ty) === ' ' && L.ground(n.col, ty + 1)) { feet = (ty + 1) * TILE; break; }
      return new NPC(n.id, n.col * TILE + 16, feet);
    });
    this.bubbles = [];
    this.token = null;
    this.questKills = 0;
    this.introLine = null;
    this.shadows = makeShadows(L, this.theme);
    this.lamps = L.lamps;
    this.hazards = makeHazards(L);
    this.rings = [];
    this.fight = null;
    this.intro = null;
    this.gates = this.def.arena ? { cols: this.def.arena, closed: false, pending: false, t: 0, cells: [] } : null;
    const saved = Save.data.scrolls[this.def.id] || [];
    this.pickups = L.pickups.map(p => ({ ...p, got: p.kind === 'chest' && !!Save.data.amulet, ghost: p.kind === 'scroll' && saved.includes(p.key) }));
    this.scrollTotal = this.pickups.filter(p => p.kind === 'scroll').length;
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.camX = clamp(L.start.x - VIEW_W / 2, 0, L.pw - VIEW_W);
    this.alarm = false;
    this.detected = false;
    this.deaths = 0;
    this.time = 0;
    this.shake = 0;
    this.hitstop = 0;
    this.slow = 0;
    this.fadeIn = 0;
    this.state = 'intro';
    this.stateT = 0;
    this.overlay = null;
    this.spirit = null;
  }

  scrollCount() {
    return this.pickups.filter(p => p.kind === 'scroll' && (p.got || p.ghost)).length;
  }

  // ------------------------------------------------ zdarzenia używane przez encje
  puff(x, y, n, type) {
    for (let i = 0; i < n; i++) {
      const p = { x, y, type, t: 0 };
      if (type === 'smoke') Object.assign(p, { vx: rand(-40, 40), vy: rand(-50, 10), life: rand(0.4, 0.7), size: rand(6, 12), color: 'rgba(205,205,205,' });
      else if (type === 'dust') Object.assign(p, { vx: rand(-90, 90), vy: rand(-80, -10), life: rand(0.25, 0.45), size: rand(2, 4), color: 'rgba(103,103,103,' });
      else if (type === 'ink') Object.assign(p, { vx: rand(-220, 220), vy: rand(-260, 40), life: rand(0.4, 0.8), size: rand(2, 6), color: 'rgba(20,20,20,', grav: 900 });
      else if (type === 'blood') Object.assign(p, { vx: rand(-260, 260), vy: rand(-320, 0), life: rand(0.5, 0.9), size: rand(2, 6), color: 'rgba(130,20,24,', grav: 900 });
      else if (type === 'spark') Object.assign(p, { vx: rand(-300, 300), vy: rand(-300, 300), life: rand(0.15, 0.35), size: rand(1.5, 3), color: 'rgba(238,237,233,' });
      else if (type === 'shard') Object.assign(p, { vx: rand(-200, 200), vy: rand(-280, -40), life: rand(0.5, 0.9), size: rand(2.5, 5), color: 'rgba(40,40,40,', grav: 900, rot: rand(0, 6) });
      else if (type === 'leaf') Object.assign(p, { vx: rand(-160, 160), vy: rand(-260, -40), life: rand(0.8, 1.6), size: rand(4, 7), color: Math.random() < 0.5 ? 'rgba(128,128,128,' : 'rgba(161,161,161,', grav: 260, rot: rand(0, 6) });
      this.particles.push(p);
    }
  }
  text(x, y, str, color = '#fffefa', size = 16) {
    this.texts.push({ x, y, str, color, size, t: 0, life: 1.1 });
  }
  playerAttack(box, set, dmg) {
    for (const e of this.enemies) {
      if (e.dead || set.has(e) || !aabb(box, e)) continue;
      set.add(e);
      let d = dmg;
      if (this.stats.crit && Math.random() < this.stats.crit) {
        d *= 2;
        this.text(e.cx, e.y - 34, 'KRYTYK!', '#fffefa', 15);
      }
      e.hurt(d, this, { melee: true });
      if (Weapon.current) Weapon.wear(e.isBoss ? 2 : 1, this, e.cx, e.cy);
      this.hitstop = Math.max(this.hitstop, 0.05);
      this.shake = Math.max(this.shake, 3);
    }
    for (const p of this.projectiles) {
      if (p.owner !== 'enemy' || p.dead) continue;
      if (aabb(box, { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 })) {
        p.dead = true;
        this.puff(p.x, p.y, 8, 'spark');
        Sfx.play('parry');
      }
    }
  }
  onParry(src) {
    const p = this.player;
    Sfx.play('parry');
    this.hitstop = 0.1;
    this.slow = 0.35;
    this.shake = 5;
    p.parryT = 0;
    p.parryCd = 0;
    p.invuln = Math.max(p.invuln, 0.25);
    p.chi = Math.min(this.stats.maxChi, p.chi + this.stats.parryChi);
    if (this.stats.amulet === 'plomien') p.flameT = 3;
    this.puff(p.cx + p.facing * 16, p.cy, 14, 'spark');
    this.text(p.cx, p.y - 14, 'PAROWANIE!', '#d8d7d3', 15);
  }
  triggerAlarm(e) {
    if (this.alarm) return;
    this.alarm = true;
    this.detected = true;
    Sfx.play('alarm');
    this.text(e.cx, e.y - 30, 'ALARM!', '#e33', 20);
    for (const en of this.enemies) if (!en.dead) en.onAlarm();
  }
  // ------------------------------------------------ skradanie: hałas, światło, cień
  // Hałas rozchodzi się kręgiem; wrogowie w zasięgu sprawdzają jego źródło.
  noise(x, y, r, kind) {
    this.ring(x, y, r, kind === 'step');
    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.cx - x, e.cy - y) < r) e.hearNoise(x, y, this, kind);
    }
  }
  // Dymek z tekstem nad postacią. key = pula okrzyków z LINES albo gotowy text; delay = odpowiedź w rozmowie.
  say(who, key, force, text, delay = 0) {
    if (!who || who.dead && !force) return;
    who.sayCd = who.sayCd || 0;
    if (!force && (who.sayCd > 0 || this.bubbles.length >= 3)) return;
    const t = text || pickLine(key, who.lastLine);
    who.lastLine = t;
    who.sayCd = 4 + Math.random() * 3;
    this.bubbles = this.bubbles.filter(b => b.who !== who);
    const shout = who.isBoss || ['spot', 'wounded', 'corpse', 'lamp', 'archerSpot'].includes(key);
    this.bubbles.push({ who, text: t, t: -delay, life: 2 + t.length * 0.04, x: who.cx, y: who.y, shout, npc: !!who.isNpc });
  }
  questNote() {
    Sfx.play('pickup');
    this.text(this.player.cx, this.player.y - 40, 'Nowe zadanie!', '#fffefa', 16);
    Save.write();
  }
  updateTalk() {
    const p = this.player;
    this.talkTo = this.npcs.find(n => n.state !== 'cower' && Math.abs(n.cx - p.cx) < 56 && Math.abs(n.cy - p.cy) < 50) || null;
    if (this.talkTo && Input.hit('talk')) {
      this.talkTo.facing = p.cx > this.talkTo.cx ? 1 : -1;
      this.overlay = new DialogueOverlay(this, this.talkTo);
    }
  }
  updateQuests() {
    if (this.def.id === 'l3' && Save.data.flags.q_peace === 'active' && this.player.cx > this.def.arena[0] * TILE) {
      Save.data.flags.q_peace = 'done';
      this.text(this.player.cx, this.player.y - 40, 'Zadanie wykonane: Bez rozlewu krwi! +50', '#fffefa', 15);
      Sfx.play('levelup');
      Progress.addXp(50);
    }
  }
  // sam znak kręgu (np. kroki niewidocznej kunoichi)
  ring(x, y, r, faint) {
    this.rings.push({ x, y, r, t: 0, faint: !!faint });
  }
  // Śmierć od pułapki (dash przez nią ratuje).
  killPlayer(cause) {
    const p = this.player;
    if (this.state !== 'play' || p.dashT > 0) return;
    p.hp = 0;
    this.text(p.cx, p.y - 30, cause, '#c8323a', 16);
    this.die();
  }
  lightAt(x, y) {
    for (const l of this.lamps) if (l.lit && Math.hypot(x - l.x, y - (l.y - 46)) < 120) return 'light';
    return this.level.inShadow(x, y) ? 'shadow' : 'normal';
  }
  // ------------------------------------------------ bossowie
  startBossFight(b) {
    if (this.fight === b) return;
    this.fight = b;
    this.intro = { b, t: 0 };
    this.introLine = b.lines ? b.lines.wake : null;
    Sfx.play('boss');
    this.shake = 6;
    if (b.isMini && this.gates) this.gates.pending = true;
  }
  // Bramy zamykają się, gdy ninja jest już w środku areny.
  updateGates(dt) {
    const G = this.gates;
    if (!G) return;
    G.t = clamp(G.t + (G.closed ? dt : -dt) / 0.4, 0, 1);
    if (!G.pending) return;
    const [x1, x2] = G.cols, p = this.player;
    if (p.x > (x1 + 1) * TILE && p.x + p.w < x2 * TILE) {
      G.pending = false;
      G.closed = true;
      G.cells = [];
      for (const col of G.cols) {
        for (let ty = 7; ty <= 14; ty++) {
          if (this.level.grid[ty][col] === ' ') {
            this.level.grid[ty][col] = '#';
            G.cells.push([col, ty]);
          }
        }
      }
      Sfx.play('root');
      this.shake = 5;
    }
  }
  openGates() {
    const G = this.gates;
    if (!G) return;
    for (const [col, ty] of G.cells) this.level.grid[ty][col] = ' ';
    G.cells = [];
    G.closed = false;
    G.pending = false;
  }
  midBossDefeated(b) {
    this.fight = null;
    this.openGates();
    Save.data.minis[this.def.id] = true;
    this.slow = 0.8;
    this.shake = 12;
    Sfx.play('win');
    this.puff(b.cx, b.cy, 24, 'ink');
    this.puff(b.cx, b.cy, 20, 'leaf');
    this.text(b.cx, b.y - 30, b.title.toUpperCase() + ' POKONANY', '#fffefa', 20);
    this.text(b.cx, b.y - 6, '+40', '#d4d4d4', 15);
    // posiłki znikają w dymie razem z dowódcą
    this.say(b, null, true, b.lines.defeat);
    for (const e of this.enemies) {
      if (e.summoned && !e.dead) {
        e.dead = true;
        e.vanished = true;
        this.puff(e.cx, e.cy, 10, 'smoke');
      }
    }
    Progress.addXp(40);
    Save.write();
  }
  onKill(e, how) {
    e.dead = true;
    let xp = 5;
    const witness = this.enemies.find(o => !o.dead && o.aware && !o.isBoss && o !== e && Math.hypot(o.cx - e.cx, o.cy - e.cy) < 260);
    if (witness) {
      witness.say(this, 'allyDown', true);
      e.found = true;
    }
    if (this.def.id === 'l3' && Save.data.flags.q_peace === 'active') {
      Save.data.flags.q_peace = 'failed';
      this.text(e.cx, e.y - 44, 'Zadanie nieudane: polała się krew', '#c8323a', 15);
      Save.write();
    }
    this.noise(e.cx, e.cy, how === 'stealth' ? 60 : 150, 'combat');
    const p = this.player;
    if (how === 'stealth' && !p.onGround && p.vy > 50 && p.y + p.h < e.y + 24) {
      // zabójstwo z powietrza — skok na nieświadomego wroga
      xp = 15;
      this.text(e.cx, e.y - 20, 'Z POWIETRZA!', '#fffefa', 18);
      if (this.stats.shadowKillChi) p.chi = Math.min(this.stats.maxChi, p.chi + 25);
    } else if (how === 'stealth') {
      xp = 10;
      this.text(e.cx, e.y - 20, 'Z UKRYCIA!', '#c0c0c0', 17);
      if (this.stats.shadowKillChi) {
        xp += 5;
        this.player.chi = Math.min(this.stats.maxChi, this.player.chi + 25);
      }
    } else if (how === 'finisher') {
      xp = 10;
      this.text(e.cx, e.y - 20, 'FINISHER!', '#d0d0d0', 19);
      this.slow = 0.45;
    }
    this.hitstop = 0.09;
    this.shake = 7;
    Sfx.play('kill');
    this.puff(e.cx, e.cy, 18, 'blood');
    this.puff(e.cx, e.cy, 10, 'ink');
    this.text(e.cx + 18, e.y, `+${xp}`, '#d4d4d4', 13);
    Progress.addXp(xp);
  }
  bossDefeated(b) {
    this.fight = null;
    this.say(b, null, true, b.lines.defeat);
    this.state = 'won';
    this.stateT = 0;
    this.slow = 1.2;
    this.shake = 16;
    this.projectiles = [];
    b.roots = [];
    Sfx.play('win');
    this.puff(b.cx, b.cy, 60, 'leaf');
    this.puff(b.cx, b.cy, 20, 'ink');
    this.text(b.cx, b.y - 10, 'STRAŻNIK LASU POKONANY', '#d4d4d4', 22);
    if (!Save.data.cleared[this.def.id]) {
      Save.data.maxHp += 1;
      this.text(b.cx, b.y + 20, '+1 Zdrowie max', '#adadad', 16);
    }
    Progress.addXp(60);
    Save.write();
  }
  die() {
    if (this.state !== 'play') return;
    this.state = 'dying';
    this.stateT = 0;
    this.deaths++;
    Sfx.play('death');
    const near = this.enemies.find(e => !e.dead && e.aware && !e.isBoss && Math.abs(e.cx - this.player.cx) < 300);
    if (near) near.say(this, 'playerDown', true);
    this.shake = 10;
    this.puff(this.player.cx, this.player.cy, 30, 'ink');
  }
  respawn() {
    const p = this.player, cp = this.checkpoint;
    p.reset(cp.x, cp.y);
    p.hp = this.stats.maxHp;
    p.chi = this.stats.maxChi;
    this.alarm = false;
    // walka z bossem zaczyna się od nowa — znów śpi, więc można spróbować go zaskoczyć
    this.openGates();
    this.fight = null;
    this.intro = null;
    this.enemies = this.enemies.filter(e => !e.summoned);
    for (const e of this.enemies) if (!e.dead) e.reset();
    this.projectiles = [];
    for (const h of this.hazards) h.reset(this);
    this.rings = [];
    this.bubbles = [];
    this.token = null;
    this.spirit = null;
    this.state = 'play';
    this.fadeIn = 0.35;
  }
  finish() {
    const d = Save.data, id = this.def.id;
    const got = this.scrollCount(), total = this.scrollTotal;
    const first = !d.cleared[id];
    d.cleared[id] = true;
    if (!d.best[id] || this.time < d.best[id]) d.best[id] = this.time;
    const full = this.def.boss ? this.deaths === 0 : got >= total;
    if (full) d.trophies[id] = true;
    if (!this.detected && !this.def.boss) d.ghost[id] = true;
    Save.write();
    Game.setScene(new ResultScene(this.idx, { time: this.time, got, total, deaths: this.deaths, detected: this.detected, full, first }));
  }

  // ------------------------------------------------ aktualizacja
  update(rdt) {
    if (this.overlay) {
      this.overlay.update(rdt);
      return;
    }
    if ((this.state === 'play' || this.state === 'won') && Progress.pendingLevelUps > 0) {
      this.overlay = new LevelUpOverlay(this);
      return;
    }
    if (Input.hit('pause') && this.state === 'play') {
      this.overlay = new PauseOverlay(this);
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= rdt;
      return;
    }
    this.ambient.update(rdt);
    if (this.intro) {
      // karta bossa: świat stoi, karta wysuwa się na stół
      this.intro.t += rdt;
      if (this.intro.t > 2.4 || (this.intro.t > 0.6 && (Input.hit('confirm') || Input.hit('attack') || Input.hit('jump')))) {
        const b = this.intro.b;
        this.intro = null;
        if (this.introLine) this.say(b, null, true, this.introLine);
      }
      return;
    }
    this.updateGates(rdt);
    for (const b of this.bubbles) {
      b.t += rdt;
      if (!b.who.dead || b.who.isNpc) {
        b.x = b.who.cx;
        b.y = b.who.y - (b.who.isBoss ? 12 : 4);
      }
    }
    this.bubbles = this.bubbles.filter(b => b.t < b.life);
    for (const w of this.enemies.concat(this.npcs)) if (w.sayCd > 0) w.sayCd -= rdt;
    if (this.token && (this.token.dead || !this.token.aware)) this.token = null;
    for (const r of this.rings) r.t += rdt;
    this.rings = this.rings.filter(r => r.t < 0.6);
    let dt = rdt;
    if (this.slow > 0) {
      this.slow -= rdt;
      dt *= 0.35;
    }
    this.stateT += rdt;
    this.fadeIn = Math.max(0, this.fadeIn - rdt);
    this.shake = Math.max(0, this.shake - rdt * 30);

    if (this.state === 'intro') {
      if (this.stateT > 1.1 || (this.stateT > 0.3 && (Input.hit('confirm') || Input.hit('jump')))) {
        this.state = 'play';
        this.stateT = 0;
      }
    } else if (this.state === 'play' || this.state === 'won') {
      this.time += this.state === 'play' ? dt : 0;
      if (this.state === 'play') this.player.update(dt, this);
      for (const e of this.enemies) e.update(dt, this);
      for (const n of this.npcs) n.update(dt, this);
      for (const h of this.hazards) h.update(dt, this);
      if (this.state === 'play') {
        this.updateTalk();
        this.updateQuests();
      }
      this.updateProjectiles(dt);
      if (this.spirit) {
        this.spirit.update(dt, this);
        if (this.spirit.done) this.spirit = null;
      }
      if (this.state === 'play') this.updateWorld();
      if (this.state === 'won' && this.stateT > 3.2) this.finish();
    } else if (this.state === 'dying') {
      if (this.stateT > 0.8) this.respawn();
    } else if (this.state === 'exit') {
      if (this.stateT > 0.7) this.finish();
    }
    this.updateParticles(dt);

    const p = this.player;
    const target = clamp(p.cx + p.facing * 70 - VIEW_W / 2, 0, this.level.pw - VIEW_W);
    this.camX = lerp(this.camX, target, Math.min(1, 5 * rdt));
  }

  updateWorld() {
    const p = this.player, L = this.level;
    if (p.inBush && Math.abs(p.vx) > 40 && Math.random() < 0.12) this.puff(p.cx + rand(-10, 10), p.y + p.h - 18, 1, 'leaf');
    if (p.y > L.ph + 40 || L.touchesSpikes(p)) {
      p.hp = 0;
      this.die();
      return;
    }
    for (const c of L.checkpoints) {
      if (!c.lit && p.cx > c.x - 8 && Math.abs(p.y + p.h - c.y) < 90) {
        c.lit = true;
        this.checkpoint = c;
        Sfx.play('checkpoint');
        this.text(c.x, c.y - 70, 'Latarnia zapalona', '#d5d5d5', 14);
      }
    }
    for (const it of this.pickups) {
      if (it.got) continue;
      if (it.kind === 'scroll' && aabb(p, { x: it.x - 12, y: it.y - 12, w: 24, h: 24 })) {
        it.got = true;
        Sfx.play('pickup');
        this.puff(it.x, it.y, 8, 'spark');
        if (!it.ghost) {
          const list = Save.data.scrolls[this.def.id] || (Save.data.scrolls[this.def.id] = []);
          list.push(it.key);
          this.text(it.x, it.y - 16, 'Zwój mądrości +10', '#d4d4d4', 13);
          Progress.addXp(10);
        }
      } else if (it.kind === 'herb' && p.hp < this.stats.maxHp && aabb(p, { x: it.x - 12, y: it.y - 14, w: 24, h: 24 })) {
        it.got = true;
        p.hp++;
        Sfx.play('pickup');
        this.text(it.x, it.y - 16, 'Zielony Balsam +1', '#bebebe', 13);
      } else if (it.kind === 'chest' && aabb(p, { x: it.x - 18, y: it.y - 28, w: 36, h: 28 })) {
        it.got = true;
        Sfx.play('levelup');
        this.puff(it.x, it.y - 16, 20, 'spark');
        if (this.def.chest && !Save.data.amulet) {
          Save.data.amulet = this.def.chest;
          Save.write();
          this.stats = Progress.stats();
          this.text(it.x, it.y - 50, AMULETS[this.def.chest].name, '#bfbfbf', 16);
          this.text(it.x, it.y - 30, 'Amulet założony', '#d4d4d4', 12);
        }
      }
    }
    if (L.exit && aabb(p, L.exit)) {
      this.state = 'exit';
      this.stateT = 0;
      Sfx.play('card');
    }
  }

  updateProjectiles(dt) {
    const L = this.level, pl = this.player;
    for (const p of this.projectiles) {
      p.life -= dt;
      p.vy += (p.grav || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0 || p.y > L.ph || L.solidAt(p.x, p.y)) {
        if (p.owner === 'player' && p.kind === 'shuriken' && L.solidAt(p.x, p.y)) this.noise(p.x, p.y, 170, 'impact');
        p.dead = true;
        this.puff(p.x, p.y, 4, p.kind === 'seed' ? 'dust' : 'spark');
        continue;
      }
      const box = { x: p.x - p.r, y: p.y - p.r, w: p.r * 2, h: p.r * 2 };
      if (p.owner === 'enemy') {
        if (!aabb(box, pl)) continue;
        const r = pl.hurt(p.dmg, { x: p.x, w: 0 }, this, p.unparryable);
        if (r === 'parried') {
          // odbicie: strzała leci z powrotem w strzelca
          p.owner = 'player';
          p.dmg = 2;
          p.life = 2;
          const s = p.src && !p.src.dead ? p.src : null;
          if (s && p.kind === 'arrow') {
            const dx = s.cx - p.x, dy = s.cy - p.y, d = Math.hypot(dx, dy) || 1;
            p.vx = (dx / d) * 620;
            p.vy = (dy / d) * 620;
          } else if (s && p.kind === 'seed') {
            p.vx = (s.cx - p.x) / 0.6;
            p.vy = (s.cy - p.y) / 0.6 - 0.5 * p.grav * 0.6;
          } else {
            p.vx = -p.vx * 1.3;
            p.vy = -Math.abs(p.vy) * 0.3;
          }
        } else if (r === 'hit') p.dead = true;
      } else {
        if (this.hazards.some(h => h.cut && h.cut(box, this))) {
          p.dead = true;
          continue;
        }
        const lamp = this.lamps.find(l => l.lit && aabb(box, { x: l.x - 11, y: l.y - 66, w: 22, h: 66 }));
        if (lamp) {
          lamp.lit = false;
          p.dead = true;
          Sfx.play('whoosh');
          this.puff(lamp.x, lamp.y - 50, 10, 'smoke');
          this.text(lamp.x, lamp.y - 74, 'Lampa zgaszona', '#fffefa', 13);
          this.noise(lamp.x, lamp.y - 46, 220, 'lamp');
          continue;
        }
        for (const e of this.enemies) {
          if (e.dead || !aabb(box, e)) continue;
          e.hurt(p.dmg, this, { ranged: true });
          p.dead = true;
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.t += dt;
      p.vy += (p.grav || 0) * dt;
      if (p.type === 'leaf') p.vx *= 1 - dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter(p => p.t < p.life);
    for (const t of this.texts) {
      t.t += dt;
      t.y -= 30 * dt;
    }
    this.texts = this.texts.filter(t => t.t < t.life);
  }

  // ------------------------------------------------ rysowanie
  draw(ctx) {
    const camX = Math.round(this.camX);
    const sx = this.shake > 0 ? rand(-this.shake, this.shake) : 0;
    const sy = this.shake > 0 ? rand(-this.shake, this.shake) : 0;
    drawBackground(ctx, this.theme, camX, this.layers, this.ambient.t, this.ambient);
    ctx.save();
    ctx.translate(-camX + sx, sy);
    ctx.drawImage(this.terrain, camX, 0, VIEW_W, VIEW_H, camX, 0, VIEW_W, VIEW_H);
    for (const h of this.hazards) if (h.layer === 'low') h.draw(ctx, this);
    this.ambient.drawWorld(ctx, camX, this.player);
    const L = this.level;
    for (const l of this.lamps) drawLampLight(ctx, l, this.time);
    for (const c of L.checkpoints) drawLantern(ctx, c, this.time);
    for (const l of this.lamps) drawLamp(ctx, l, this.time);
    if (this.gates) drawGates(ctx, this.gates, this.time);
    for (const s of L.signs) drawSignPost(ctx, s);
    if (L.exit) drawTorii(ctx, L.exit, this.time);
    for (const p of this.pickups) drawPickup(ctx, p, this.time);
    for (const h of this.hazards) if (h.layer === 'high') h.draw(ctx, this);
    for (const e of this.enemies) if (e.dead && !e.isBoss && !e.vanished) drawCorpse(ctx, e);
    for (const n of this.npcs) n.draw(ctx, this);
    for (const e of this.enemies) if (!e.isBoss) drawVisionCone(ctx, e, L, this.alarm);
    for (const e of this.enemies) if (!e.dead) e.draw(ctx, this);
    if (this.state !== 'dying') this.player.draw(ctx, this);
    for (const p of this.projectiles) drawProjectile(ctx, p, this.time);
    if (this.spirit) this.spirit.draw(ctx);
    ctx.drawImage(this.bushes, camX, 0, VIEW_W, VIEW_H, camX, 0, VIEW_W, VIEW_H);
    ctx.drawImage(this.shadows, camX, 0, VIEW_W, VIEW_H, camX, 0, VIEW_W, VIEW_H);
    for (const r of this.rings) drawNoiseRing(ctx, r);
    if (this.player.inBush && this.state !== 'dying') {
      ctx.globalAlpha = 0.35;
      this.player.draw(ctx, this);
      ctx.globalAlpha = 1;
    }
    this.drawParticles(ctx);
    ctx.restore();
    this.ambient.drawFront(ctx, camX);

    for (const b of this.bubbles) if (b.t >= 0 && Math.abs(b.x - (camX + VIEW_W / 2)) < VIEW_W / 2 + 60) drawBubble(ctx, b, camX);
    if (this.talkTo && this.state === 'play' && !this.overlay) {
      const n = this.talkTo;
      ctx.save();
      ctx.font = `bold 15px ${FONT_TITLE}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(239,237,231,0.95)';
      roundRect(ctx, n.cx - camX - 62, n.y - 34, 124, 24, 12);
      ctx.fill();
      ctx.strokeStyle = WOOD;
      ctx.stroke();
      ctx.fillStyle = WOOD;
      ctx.fillText('E — rozmawiaj', n.cx - camX, n.y - 17);
      ctx.restore();
    }
    // tekst tablicy
    if (this.state === 'play') {
      const p = this.player;
      for (const s of L.signs) {
        if (Math.abs(p.cx - s.x) < 70 && Math.abs(p.y + p.h - s.y) < 100) drawTextBox(ctx, s.x - camX, s.y - 50, s.text, 320);
      }
      if (p.hidden) {
        ctx.save();
        ctx.font = `bold 15px ${FONT_TITLE}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(195,195,195,0.9)';
        ctx.fillText('UKRYTY', p.cx - camX, p.y - 12);
        ctx.restore();
      }
    }
    if (this.alarm) {
      const a = 0.18 + Math.sin(this.time * 6) * 0.08;
      const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 260, VIEW_W / 2, VIEW_H / 2, 620);
      g.addColorStop(0, 'rgba(180,20,20,0)');
      g.addColorStop(1, `rgba(180,20,20,${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    drawFrame(ctx, this.def.name, this.def.diff, this.theme);
    drawHud(ctx, this);
    drawQuest(ctx, this);
    if (this.fight && !this.fight.dead) drawBossBar(ctx, this.fight);
    this.drawTransitions(ctx);
    if (this.intro) drawBossIntro(ctx, this.intro, this);
    if (this.overlay) this.overlay.draw(ctx);
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const k = 1 - p.t / p.life;
      if (p.type === 'smoke') {
        ctx.fillStyle = p.color + (0.5 * k) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - k), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'shard') {
        // odłamek kredy: krótka kreska koziołkująca w locie
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot + p.t * 12);
        ctx.strokeStyle = p.color + k + ')';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.type === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot + p.t * 5);
        ctx.fillStyle = p.color + k + ')';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = p.color + k + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const t of this.texts) {
      const k = 1 - t.t / t.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = `bold ${Math.round(t.size * 1.2)}px ${FONT_TITLE}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15,15,15,0.85)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
      ctx.restore();
    }
  }

  drawTransitions(ctx) {
    if (this.state === 'intro') {
      const k = this.stateT < 0.8 ? 1 : 1 - (this.stateT - 0.8) / 0.3;
      ctx.save();
      ctx.globalAlpha = clamp(k, 0, 1);
      ctx.fillStyle = 'rgba(15,15,15,0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawLevelCard(ctx, this.def, this.idx, VIEW_W / 2, VIEW_H / 2, 1.25 + this.stateT * 0.1, {});
      ctx.restore();
    } else if (this.state === 'dying') {
      const k = clamp(this.stateT / 0.6, 0, 1);
      ctx.save();
      ctx.fillStyle = `rgba(13,13,13,${k})`;
      const p = this.player;
      ctx.beginPath();
      ctx.arc(p.cx - this.camX, p.cy, 30 + k * 1100, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (this.state === 'exit') {
      ctx.fillStyle = `rgba(223,222,218,${clamp(this.stateT / 0.6, 0, 1)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (this.fadeIn > 0) {
      ctx.fillStyle = `rgba(13,13,13,${this.fadeIn / 0.35})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }
}

// ---------------------------------------------------------------- nakładki
function cardHit(cx, cy, s) {
  const m = Input.mouse;
  return Input.clicked && Math.abs(m.x - cx) < (CARD_W * s) / 2 && Math.abs(m.y - cy) < (CARD_H * s) / 2;
}

class PauseOverlay {
  constructor(scene) {
    this.scene = scene;
    this.sel = 0;
    this.t = 0;
    this.items = [
      { title: 'Wznów', desc: 'Podnieś talię i graj dalej.', icon: pathIcon('wiatr') },
      { title: 'Od latarni', desc: 'Wróć do ostatniego checkpointu.', icon: pathIcon('cien') },
      { title: 'Do mapy', desc: 'Odłóż kartę na stół. Zebrane zwoje zostają.', icon: pathIcon('ostrze') },
    ];
  }
  pos(i) {
    return { x: VIEW_W / 2 + (i - 1) * 230, y: 320 };
  }
  update(dt) {
    this.t += dt;
    if (Input.hit('left')) { this.sel = (this.sel + 2) % 3; Sfx.play('select'); }
    if (Input.hit('right')) { this.sel = (this.sel + 1) % 3; Sfx.play('select'); }
    let choose = Input.hit('confirm') || Input.hit('jump');
    this.items.forEach((_, i) => {
      const p = this.pos(i);
      if (cardHit(p.x, p.y, 0.95)) { this.sel = i; choose = true; }
    });
    if (Input.hit('pause')) { this.scene.overlay = null; return; }
    if (!choose) return;
    Sfx.play('card');
    this.scene.overlay = null;
    if (this.sel === 1) { this.scene.state = 'play'; this.scene.respawn(); }
    else if (this.sel === 2) Game.setScene(new MapScene(this.scene.idx));
  }
  draw(ctx) {
    ctx.fillStyle = 'rgba(15,15,15,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawBanner(ctx, VIEW_W / 2, 50, 'Talia odłożona', 22, 340);
    this.items.forEach((it, i) => {
      const p = this.pos(i), s = i === this.sel;
      drawTextCard(ctx, p.x, p.y - (s ? 16 : 0), s ? 1.0 : 0.9, { title: it.title, desc: it.desc, icon: it.icon, color: s ? '#6a6a6a' : WOOD });
    });
    ctx.fillStyle = PAPER;
    ctx.font = `13px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('← → wybór  ·  Enter zagraj  ·  Esc wznów', VIEW_W / 2, VIEW_H - 30);
    ctx.textAlign = 'left';
  }
}

class LevelUpOverlay {
  constructor(scene) {
    this.scene = scene;
    this.offers = Progress.offers();
    this.sel = 0;
    this.t = 0;
    Sfx.play('levelup');
    if (!this.offers.length) Progress.pendingLevelUps = 0;
  }
  pos(i) {
    const n = this.offers.length;
    return { x: VIEW_W / 2 + (i - (n - 1) / 2) * 230, y: 330 };
  }
  update(dt) {
    this.t += dt;
    const n = this.offers.length;
    if (!n) { this.scene.overlay = null; return; }
    if (this.t < 0.4) return;
    if (Input.hit('left')) { this.sel = (this.sel + n - 1) % n; Sfx.play('select'); }
    if (Input.hit('right')) { this.sel = (this.sel + 1) % n; Sfx.play('select'); }
    let choose = Input.hit('confirm') || Input.hit('jump');
    this.offers.forEach((_, i) => {
      const p = this.pos(i);
      if (cardHit(p.x, p.y, 0.95)) { this.sel = i; choose = true; }
    });
    if (!choose) return;
    Save.data.perks.push(this.offers[this.sel].perk.id);
    Save.write();
    Progress.pendingLevelUps--;
    Sfx.play('card');
    const sc = this.scene;
    sc.stats = Progress.stats();
    sc.player.chi = sc.stats.maxChi;
    sc.overlay = null;
  }
  draw(ctx) {
    ctx.fillStyle = 'rgba(15,15,15,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawBanner(ctx, VIEW_W / 2, 40, `Awans! Poziom ninja ${Save.data.lvl}`, 22, 380);
    ctx.fillStyle = PAPER;
    ctx.font = `14px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('+10 max chi. Wybierz nową zdolność z jednej ze ścieżek.', VIEW_W / 2, 108);
    ctx.textAlign = 'left';
    const k = easeOut(clamp(this.t / 0.4, 0, 1));
    this.offers.forEach((o, i) => {
      const p = this.pos(i), s = i === this.sel;
      const tier = PERKS[o.path.key].indexOf(o.perk) + 1;
      drawTextCard(ctx, p.x, p.y + (1 - k) * 300 - (s ? 16 : 0), s ? 1.0 : 0.9, {
        title: o.perk.name, desc: o.perk.desc, sub: `${o.path.name.toUpperCase()} · ${o.path.sub}`, color: o.path.color, gem: tier, icon: pathIcon(o.path.key),
      });
    });
    ctx.fillStyle = PAPER;
    ctx.font = `13px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('← → wybór  ·  Enter wybierz', VIEW_W / 2, VIEW_H - 22);
    ctx.textAlign = 'left';
  }
}
