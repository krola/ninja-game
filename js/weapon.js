'use strict';
// Kuźnia Kredy: gracz rysuje broń, a kształt rysunku wyznacza jej statystyki.
// Długość → zasięg, ilość kredy → moc (i ciężar), ostre kąty → trafienia krytyczne.
// Kreda się kruszy: uderzenia we wrogów, pancerz i samą planszę (ściany, skały) zużywają wytrzymałość.
// Gruba, „tłusta” kreska wytrzymuje dłużej; długie, cienkie i kanciaste ostrza pękają szybciej.

const Weapon = {
  AREA: 360,
  HAND: { x: 180, y: 336 },
  INK_MAX: 2400,
  current: null, // broń w dłoni (null = katana)
  broken: null, // pęknięta broń czekająca na naprawę w Kuźni

  load() {
    const w = Save.data.weapon;
    this.current = this.broken = null;
    if (!(w && w.strokes && w.strokes.length)) return;
    const b = this.build(w.strokes.map(unpack), w.name);
    b.dur = clamp(w.dur ?? b.stats.maxDur, 0, b.stats.maxDur);
    if (b.dur <= 0) this.broken = b;
    else this.current = b;
  },
  // Zapis z Kuźni = świeża kreda: pełna wytrzymałość.
  save(strokes) {
    const built = this.build(strokes);
    built.dur = built.stats.maxDur;
    Save.data.weapon = { strokes: strokes.map(pack), name: built.name, dur: built.dur };
    Save.write();
    this.current = built;
    this.broken = null;
  },
  clear() {
    Save.data.weapon = null;
    Save.write();
    this.current = this.broken = null;
  },
  build(strokes, name) {
    const st = this.analyze(strokes);
    // trzy wersje do gry: cała, wyszczerbiona, pęknięta
    const gameImgs = [0, 1, 2].map(k => this.render(strokes, this.AREA, 2.4, k));
    return { strokes, stats: st, name: name || this.nameFor(st), img: this.render(strokes), gameImg: gameImgs[0], gameImgs };
  },
  // 0 = cała, 1 = wyszczerbiona (< 60%), 2 = pęknięta (< 30%)
  stage(W = this.current) {
    if (!W || W.dur === undefined) return 0;
    const k = W.dur / W.stats.maxDur;
    return k < 0.3 ? 2 : k < 0.6 ? 1 : 0;
  },
  // pęknięta broń traci czubek — krótszy zasięg
  reachPx(W = this.current) {
    return Math.round(W.stats.reachPx * (this.stage(W) === 2 ? 0.78 : 1));
  },
  persist() {
    const W = this.current || this.broken;
    if (Save.data.weapon && W) Save.data.weapon.dur = Math.max(0, Math.round(W.dur));
    Save.write();
  },
  wear(n, g, x, y) {
    const W = this.current;
    if (!W) return;
    const before = this.stage();
    W.dur = Math.max(0, W.dur - n);
    g.puff(x, y, Math.min(4, n + 1), 'shard');
    if (W.dur <= 0) return this.shatter(g, x, y);
    const after = this.stage();
    if (after !== before) {
      g.stats = Progress.stats();
      Sfx.play('crack');
      g.puff(x, y, 10, 'shard');
      g.text(g.player.cx, g.player.y - 34, after === 1 ? 'Broń z kredy się wyszczerbiła' : 'Broń pęka! Napraw ją w Kuźni', '#fffefa', 14);
    }
    this.persist();
  },
  shatter(g, x, y) {
    this.broken = this.current;
    this.current = null;
    this.persist();
    g.stats = Progress.stats();
    Sfx.play('crack');
    Sfx.play('kill');
    g.shake = 8;
    g.slow = 0.35;
    g.puff(x, y, 26, 'shard');
    g.puff(x, y, 8, 'smoke');
    g.text(g.player.cx, g.player.y - 40, 'BROŃ Z KREDY PĘKŁA!', '#c8323a', 18);
    g.text(g.player.cx, g.player.y - 18, 'Do końca planszy walczysz kataną', '#fffefa', 13);
  },

  analyze(strokes) {
    const H = this.HAND;
    let ink = 0, reach = 0, corners = 0;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of strokes) {
      for (let i = 0; i < s.length; i++) {
        const p = s[i];
        if (i) ink += Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y);
        reach = Math.max(reach, Math.hypot(p.x - H.x, p.y - H.y));
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
        x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
      }
      corners += countCorners(s);
    }
    reach = Math.max(reach, 20);
    const cd = clamp(0.2 + ink / 5000 + reach / 3000, 0.2, 0.75);
    const maxDur = Math.round(clamp(40 + ink / 20 - reach / 10 - corners * 2.5, 15, 140));
    return {
      ink, reach, corners,
      box: { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) },
      reachPx: Math.round(24 + reach * 0.16),
      power: clamp(Math.floor(ink / 650), 0, 3),
      cd,
      swing: clamp(cd * 0.6, 0.14, 0.32),
      crit: clamp(corners * 0.04, 0, 0.4),
      spiritSpeed: 560 - (cd - 0.2) * 450,
      maxDur,
      // oceny 0–10 do pasków w kuźni
      bars: {
        reach: clamp(reach / 34, 0, 10),
        power: clamp(ink / 240, 0, 10),
        speed: clamp(10 - (cd - 0.2) / 0.055, 0, 10),
        sharp: clamp(corners, 0, 10),
        dur: clamp(maxDur / 14, 0, 10),
      },
    };
  },

  nameFor(st) {
    const b = st.bars;
    const adj = [
      [b.sharp, 'Kolczasty'],
      [b.power, 'Ciężki'],
      [b.reach, 'Długi'],
      [b.speed, 'Zwinny'],
    ].sort((a, c) => c[0] - a[0])[0][1];
    const { w, h } = st.box;
    let noun = 'Miecz';
    if (st.corners >= 8) noun = 'Kieł';
    else if (w > h * 0.75) noun = 'Topór';
    else if (st.reach < 150) noun = 'Sztylet';
    else if (st.ink < 500) noun = 'Kostur';
    return `${adj} ${noun} z Kredy`;
  },

  // Rysunek kredką: kilka niedokładnych pociągnięć + ziarno. Jitter zależy od pozycji punktu,
  // więc dorysowanie kreski nie zmienia wyglądu reszty.
  // thick > 1: grubsza kreska do gry, gdzie rysunek jest mocno pomniejszony.
  // wear: 1 = szczerby w kredzie, 2 = pęknięcia i odłamany czubek.
  render(strokes, size = this.AREA, thick = 1, wear = 0) {
    const c = makeCanvas(size, size), x = c.getContext('2d');
    if (wear === 2) {
      const H = this.HAND;
      let max = 0;
      for (const s of strokes) for (const p of s) max = Math.max(max, Math.hypot(p.x - H.x, p.y - H.y));
      strokes = strokes.map(s => s.filter(p => Math.hypot(p.x - H.x, p.y - H.y) <= max * 0.78)).filter(s => s.length);
    }
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.strokeStyle = '#1b1b1b';
    for (const [w, a, j, k] of [[7, 0.9, 0.8, 1], [3.5, 0.6, 1.8, 2], [2, 0.5, 2.6, 3]]) {
      x.lineWidth = w * thick;
      x.globalAlpha = a;
      for (const s of strokes) {
        x.beginPath();
        s.forEach((p, i) => {
          const px = p.x + (hashJ(p.x, p.y, k) - 0.5) * j * 2, py = p.y + (hashJ(p.y, p.x, k + 7) - 0.5) * j * 2;
          if (i) x.lineTo(px, py);
          else x.moveTo(px, py);
        });
        if (s.length === 1) x.lineTo(s[0].x + 0.5, s[0].y);
        x.stroke();
      }
    }
    x.globalAlpha = 1;
    if (wear > 0) {
      // szczeliny w kredzie: wycięte (destination-out) poprzeczne kreski w losowych miejscach rysunku
      const pts = strokes.flat();
      const r = rng(pts.length * 7 + 3);
      x.save();
      x.globalCompositeOperation = 'destination-out';
      x.lineCap = 'round';
      for (let i = 0; i < (wear === 1 ? 4 : 9) && pts.length; i++) {
        const p = pts[Math.floor(r() * pts.length)], a = r() * Math.PI, l = 9 + r() * 10;
        x.lineWidth = (1.5 + r() * 1.5) * thick;
        x.beginPath();
        x.moveTo(p.x - Math.cos(a) * l, p.y - Math.sin(a) * l);
        x.lineTo(p.x + Math.cos(a) * l * 0.4, p.y + Math.sin(a) * l * 0.4);
        x.lineTo(p.x + Math.cos(a + 0.6) * l, p.y + Math.sin(a + 0.6) * l);
        x.stroke();
      }
      x.restore();
    }
    grain(x, size, size, rng(9), 1.4);
    return c;
  },

  // Rysuje broń trzymaną w punkcie (hx,hy); kąt 0 = ostrze w górę.
  drawHeld(ctx, hx, hy, f, ang, reachPx, alpha = 1) {
    const W = this.current;
    if (!W) return;
    const s = reachPx / W.stats.reach;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(hx, hy);
    if (f < 0) ctx.scale(-1, 1);
    ctx.rotate(ang);
    ctx.scale(s, s);
    ctx.drawImage(W.gameImgs ? W.gameImgs[this.stage(W)] : W.gameImg, -this.HAND.x, -this.HAND.y);
    ctx.restore();
  },
};

function pack(s) {
  const a = [];
  for (const p of s) a.push(Math.round(p.x), Math.round(p.y));
  return a;
}
function unpack(a) {
  const s = [];
  for (let i = 0; i + 1 < a.length; i += 2) s.push({ x: a[i], y: a[i + 1] });
  return s;
}
function hashJ(x, y, k) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
}
// Ostre kąty: próbkowanie co ~8 px i zmiana kierunku > 75°.
function countCorners(s) {
  const pts = [];
  let acc = 0;
  for (let i = 0; i < s.length; i++) {
    if (!i) { pts.push(s[0]); continue; }
    acc += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
    if (acc >= 8) { pts.push(s[i]); acc = 0; }
  }
  let n = 0;
  for (let i = 2; i < pts.length - 2; i++) {
    const ax = pts[i].x - pts[i - 2].x, ay = pts[i].y - pts[i - 2].y;
    const bx = pts[i + 2].x - pts[i].x, by = pts[i + 2].y - pts[i].y;
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la < 1 || lb < 1) continue;
    const cos = (ax * bx + ay * by) / (la * lb);
    if (cos < Math.cos((75 * Math.PI) / 180)) {
      n++;
      i += 2;
    }
  }
  return n;
}

// ---------------------------------------------------------------- ożywiona broń (Q)
class WeaponSpirit {
  constructor(g) {
    const p = g.player;
    this.x = p.cx;
    this.y = p.y + 10;
    this.vx = p.facing * 260;
    this.vy = -260;
    this.life = 6;
    this.t = 0;
    this.hitCd = 0;
    this.target = null;
    this.ang = 0;
    this.done = false;
    this.trail = [];
    Sfx.play('levelup');
    g.puff(this.x, this.y, 14, 'smoke');
    g.text(p.cx, p.y - 20, 'BROŃ OŻYWA!', '#fffefa', 16);
  }
  update(dt, g) {
    const W = Weapon.current;
    if (!W) { this.done = true; return; }
    const p = g.player, st = W.stats;
    this.life -= dt;
    this.t += dt;
    this.hitCd -= dt;
    let tx, ty;
    if (this.life > 0) {
      const alive = e => e && !e.dead && Math.hypot(e.cx - p.cx, e.cy - p.cy) < 480;
      if (!alive(this.target)) {
        let best = null, bd = 1e9;
        for (const e of g.enemies) {
          if (!alive(e)) continue;
          const d = Math.hypot(e.cx - this.x, e.cy - this.y);
          if (d < bd) { bd = d; best = e; }
        }
        this.target = best;
      }
      if (this.target) {
        tx = this.target.cx;
        ty = this.target.cy;
      } else {
        tx = p.cx + Math.cos(this.t * 3) * 60;
        ty = p.y - 30 + Math.sin(this.t * 3) * 20;
      }
    } else {
      tx = p.cx;
      ty = p.cy;
      if (Math.hypot(tx - this.x, ty - this.y) < 26) {
        this.done = true;
        g.puff(this.x, this.y, 8, 'smoke');
        return;
      }
    }
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
    const spd = st.spiritSpeed * (this.life > 0 ? 1 : 1.4);
    const k = Math.min(1, 5 * dt);
    this.vx += ((dx / d) * spd - this.vx) * k;
    this.vy += ((dy / d) * spd - this.vy) * k;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (g.level.solidAt(this.x, this.y)) {
      // ożywiona broń odbija się od skały — i kruszy przy tym
      this.x -= this.vx * dt * 2;
      this.y -= this.vy * dt * 2;
      this.vx *= -0.6;
      this.vy *= -0.6;
      if (this.hitCd <= 0) {
        this.hitCd = 0.3;
        Weapon.wear(1, g, this.x, this.y);
        if (!Weapon.current) { this.done = true; return; }
      }
    }
    this.ang = Math.atan2(this.vy, this.vx) + Math.PI / 2;
    if (this.life > 0 && this.hitCd <= 0) {
      const box = { x: this.x - 16, y: this.y - 16, w: 32, h: 32 };
      for (const e of g.enemies) {
        if (e.dead || !aabb(box, e)) continue;
        let dmg = 1 + st.power;
        const crit = Math.random() < st.crit;
        if (crit) {
          dmg *= 2;
          g.text(e.cx, e.y - 30, 'KRYTYK!', '#fffefa', 15);
        }
        e.hurt(dmg, g, { spirit: true });
        Weapon.wear(e.isBoss ? 2 : 1, g, this.x, this.y);
        if (!Weapon.current) { this.done = true; return; }
        this.hitCd = 0.4;
        this.vx = -this.vx * 0.8;
        this.vy = -Math.abs(this.vy) * 0.6 - 200;
        g.puff(this.x, this.y, 8, 'spark');
        g.shake = Math.max(g.shake, 3);
        break;
      }
    }
    this.trail.push({ x: this.x, y: this.y, a: this.ang });
    if (this.trail.length > 8) this.trail.shift();
  }
  draw(ctx) {
    const W = Weapon.current;
    if (!W) return;
    const st = W.stats, b = st.box;
    const s = 56 / Math.max(b.w, b.h, 60);
    const drawAt = (x, y, a, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.drawImage(W.gameImgs[Weapon.stage(W)], -(b.x + b.w / 2), -(b.y + b.h / 2));
      ctx.restore();
    };
    this.trail.forEach((t, i) => drawAt(t.x, t.y, t.a, 0.08 + i * 0.03));
    const fade = this.life < 0.5 && this.life > 0 ? 0.5 + Math.sin(this.t * 40) * 0.5 : 1;
    drawAt(this.x, this.y, this.ang, fade);
    ctx.save();
    ctx.strokeStyle = 'rgba(30,30,30,0.5)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 30 + Math.sin(this.t * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- scena kuźni
class ForgeScene {
  constructor(back) {
    this.back = back;
    const old = Weapon.current || Weapon.broken;
    this.strokes = old ? old.strokes.map(s => s.map(p => ({ ...p }))) : [];
    // nienaruszony rysunek uszkodzonej broni: „Gotowe” działa jak „Napraw”
    this.repair = old && (Weapon.broken || Weapon.stage() > 0) ? old : null;
    this.edited = false;
    this.drawing = false;
    this.t = 0;
    this.msg = '';
    this.msgT = 0;
    this.area = { x: 70, y: 112, s: 1 };
    this.dirty = true;
    this.buttons = [
      { label: 'Cofnij', key: 'undo', x: 470, y: 470, w: 100 },
      { label: 'Wyczyść', key: 'clear', x: 580, y: 470, w: 110 },
      { label: 'Katana', key: 'katana', x: 700, y: 470, w: 100 },
      { label: 'Gotowe', key: 'done', x: 810, y: 470, w: 110, main: true },
    ];
  }
  ink() {
    let n = 0;
    for (const s of this.strokes) for (let i = 1; i < s.length; i++) n += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
    return n;
  }
  say(m) {
    this.msg = m;
    this.msgT = 2.5;
  }
  action(k) {
    if (k === 'undo') { this.strokes.pop(); this.dirty = this.edited = true; Sfx.play('select'); }
    else if (k === 'clear') { this.strokes = []; this.dirty = this.edited = true; Sfx.play('card'); }
    else if (k === 'katana') {
      Weapon.clear();
      Sfx.play('card');
      Game.setScene(new MapScene(this.back));
    } else if (k === 'done') {
      if (this.ink() < 60) return this.say('Narysuj coś większego — to ledwie kropka.');
      Weapon.save(this.strokes);
      Sfx.play(this.repair && !this.edited ? 'checkpoint' : 'levelup');
      Game.setScene(new MapScene(this.back));
    }
  }
  update(dt) {
    this.t += dt;
    this.msgT -= dt;
    const m = Input.mouse, A = this.area, S = Weapon.AREA;
    const lx = m.x - A.x, ly = m.y - A.y;
    const inside = lx >= 0 && ly >= 0 && lx <= S && ly <= S;
    if (Input.mouse.down && (inside || this.drawing)) {
      const p = { x: clamp(lx, 0, S), y: clamp(ly, 0, S) };
      if (!this.drawing) {
        this.drawing = true;
        this.strokes.push([p]);
        this.dirty = this.edited = true;
      } else {
        const s = this.strokes[this.strokes.length - 1];
        const q = s[s.length - 1];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d > 3) {
          if (this.ink() + d > Weapon.INK_MAX) {
            if (this.msgT <= 0) this.say('Kreda się skończyła! Cofnij lub wyczyść, żeby rysować dalej.');
          } else {
            s.push(p);
            this.dirty = true;
          }
        }
      }
    } else this.drawing = false;
    if (Input.clicked) {
      for (const b of this.buttons) {
        if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + 40) this.action(b.key);
      }
    }
    if (Input.hit('undo')) this.action('undo');
    if (Input.hit('clear')) this.action('clear');
    if (Input.hit('confirm')) this.action('done');
    if (Input.hit('pause')) Game.setScene(new MapScene(this.back));
  }
  draw(ctx) {
    ctx.drawImage(Art.table, 0, 0);
    const A = this.area, S = Weapon.AREA;
    if (this.dirty) {
      this.img = Weapon.render(this.strokes);
      this.gameImg = Weapon.render(this.strokes, Weapon.AREA, 2.4);
      this.stats = this.strokes.length ? Weapon.analyze(this.strokes) : null;
      this.dirty = false;
    }
    drawBanner(ctx, 250, 22, 'Kuźnia Kredy', 22, 300);
    // kartka do rysowania
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    roundRect(ctx, A.x - 14, A.y - 14, S + 28, S + 28, 10);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;
    roundRect(ctx, A.x - 8, A.y - 8, S + 16, S + 16, 6);
    ctx.stroke();
    // delikatna kratka
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 1;
    for (let i = 30; i < S; i += 30) {
      ctx.beginPath();
      ctx.moveTo(A.x + i, A.y);
      ctx.lineTo(A.x + i, A.y + S);
      ctx.moveTo(A.x, A.y + i);
      ctx.lineTo(A.x + S, A.y + i);
      ctx.stroke();
    }
    // rękojeść — tu ninja trzyma broń
    const hx = A.x + Weapon.HAND.x, hy = A.y + Weapon.HAND.y;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(200,50,58,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(200,50,58,0.85)';
    ctx.font = `13px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('rękojeść', hx, hy + 8 + 14 > A.y + S ? hy - 18 : hy + 26);
    if (!this.strokes.length) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.font = `22px ${FONT_TITLE}`;
      ctx.fillText('Narysuj tu swoją broń', A.x + S / 2, A.y + S / 2 - 10);
      ctx.font = `14px ${FONT_BODY}`;
      ctx.fillText('zacznij od rękojeści i rysuj w górę', A.x + S / 2, A.y + S / 2 + 16);
    }
    ctx.restore();
    ctx.drawImage(this.img, A.x, A.y);

    // kreda (budżet tuszu) — kredka, która się skraca
    const used = this.ink() / Weapon.INK_MAX;
    ctx.save();
    ctx.translate(A.x - 6, A.y + S + 30);
    ctx.fillStyle = 'rgba(236,234,228,0.9)';
    ctx.font = `13px ${FONT_BODY}`;
    ctx.fillText('Kreda:', 0, 5);
    const len = 260 * (1 - used);
    ctx.fillStyle = '#e8e7e3';
    roundRect(ctx, 50, -6, Math.max(8, len), 14, 3);
    ctx.fill();
    ctx.fillStyle = '#bdbbb6';
    ctx.beginPath();
    ctx.moveTo(50 + Math.max(8, len), -6);
    ctx.lineTo(50 + Math.max(8, len) + 14, 1);
    ctx.lineTo(50 + Math.max(8, len), 8);
    ctx.fill();
    ctx.restore();

    // statystyki
    const st = this.stats;
    const bars = [
      ['Zasięg', st ? st.bars.reach : 0, 'długość broni'],
      ['Moc', st ? st.bars.power : 0, 'ilość kredy'],
      ['Szybkość', st ? st.bars.speed : 0, 'lekka = szybka'],
      ['Ostrość', st ? st.bars.sharp : 0, 'ostre kąty = krytyki'],
      ['Wytrzymałość', st ? st.bars.dur : 0, 'gruba kreska = trwała'],
    ];
    ctx.save();
    ctx.fillStyle = '#f0d27a';
    ctx.font = `bold 26px ${FONT_TITLE}`;
    ctx.fillText(st ? Weapon.nameFor(st) : '— pusta kartka —', 470, 92);
    bars.forEach(([name, v, sub], i) => {
      const y = 116 + i * 40;
      ctx.fillStyle = PAPER;
      ctx.font = `bold 19px ${FONT_TITLE}`;
      ctx.fillText(name, 470, y + 12);
      ctx.font = `12px ${FONT_BODY}`;
      ctx.fillStyle = 'rgba(236,234,228,0.6)';
      ctx.fillText(sub, 470, y + 28);
      // pasek z kreskowanych "kratek"
      for (let k = 0; k < 10; k++) {
        const bx = 620 + k * 22;
        ctx.strokeStyle = 'rgba(236,234,228,0.5)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, y, 18, 18);
        if (k < Math.round(v)) {
          ctx.fillStyle = 'rgba(236,234,228,0.85)';
          ctx.fillRect(bx + 2, y + 2, 14, 14);
        }
      }
    });
    if (st) {
      ctx.font = `14px ${FONT_BODY}`;
      ctx.fillStyle = 'rgba(236,234,228,0.85)';
      ctx.font = `13px ${FONT_BODY}`;
      ctx.fillText(`Obrażenia +${st.power}  ·  zasięg ${st.reachPx} px  ·  cios co ${st.cd.toFixed(2)} s  ·  krytyk ${Math.round(st.crit * 100)}%  ·  trwałość ${st.maxDur}`, 470, 322);
    }
    ctx.restore();

    // podgląd: ninja wymachuje bronią
    if (st && st.ink > 0) {
      // podgląd na jasnej karcie, żeby kreda była widoczna
      ctx.save();
      roundRect(ctx, 470, 336, 450, 120, 8);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.beginPath();
      ctx.rect(470, 336, 450, 120);
      ctx.clip();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(474, 446);
      ctx.lineTo(700, 446);
      ctx.stroke();
      const cycle = (this.t % 1.4) / 1.4;
      const swing = cycle < 0.25 ? cycle / 0.25 : -1;
      ctx.translate(540, 446);
      ctx.scale(1.4, 1.4);
      drawNinjaFigure(ctx, 0, 0, 1, { attack: swing >= 0, noKatana: true });
      const prev = Weapon.current;
      Weapon.current = { stats: st, img: this.img, gameImg: this.gameImg };
      if (swing >= 0) drawSlash(ctx, 8, -26, 1, swing, false, st.reachPx * 0.9);
      Weapon.drawHeld(ctx, 8, -26, 1, swing >= 0 ? lerp(-1.4, 1.9, easeOut(swing)) : -0.5, st.reachPx);
      Weapon.current = prev;
      ctx.restore();
      ctx.save();
      ctx.fillStyle = WOOD;
      ctx.font = `bold 17px ${FONT_TITLE}`;
      ctx.fillText('Tak walczy ninja', 712, 364);
      ctx.font = `13px ${FONT_BODY}`;
      ['J — cios narysowaną bronią', 'Q — ożyw broń (40 chi):', 'przez 6 s sama goni potwory'].forEach((l, i) => ctx.fillText(l, 712, 386 + i * 18));
      ctx.restore();
    }

    for (const b of this.buttons) {
      const hover = Input.mouse.x >= b.x && Input.mouse.x <= b.x + b.w && Input.mouse.y >= b.y && Input.mouse.y <= b.y + 40;
      ctx.save();
      roundRect(ctx, b.x, b.y, b.w, 40, 8);
      ctx.fillStyle = b.main ? (hover ? '#fffefa' : PAPER) : hover ? 'rgba(236,234,228,0.3)' : 'rgba(236,234,228,0.12)';
      ctx.fill();
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = b.main ? WOOD : PAPER;
      ctx.font = `bold 20px ${FONT_TITLE}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.key === 'done' && this.repair && !this.edited ? 'Napraw' : b.label, b.x + b.w / 2, b.y + 27);
      ctx.restore();
    }
    if (this.repair && !this.edited) {
      const R = this.repair;
      hint(ctx, Weapon.broken ? `${R.name} jest pęknięta. „Napraw” odnowi kredę.` : `${R.name}: wytrzymałość ${Math.round(R.dur)}/${R.stats.maxDur}. „Napraw” odnowi kredę.`, 536);
    }
    if (this.msgT > 0) hint(ctx, this.msg, 536);
    hint(ctx, 'Myszka/palec — rysuj  ·  Backspace cofnij  ·  Delete wyczyść  ·  Enter gotowe  ·  Esc powrót', VIEW_H - 14);
  }
}
