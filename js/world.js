'use strict';
// Plansza (siatka kafli), kolizje oraz progresja RPG.

class Level {
  constructor(def) {
    this.def = def;
    const rows = def.rows;
    this.h = rows.length;
    this.w = Math.max(...rows.map(r => r.length));
    this.pw = this.w * TILE;
    this.ph = this.h * TILE;
    this.grid = [];
    this.bush = new Set();
    this.shadow = new Set();
    this.lamps = [];
    this.hazards = [];
    this.crumble = new Set();
    this.traps = new Set(); // pola pułapek, które omijają nieświadomi strażnicy
    this.spawns = [];
    this.pickups = [];
    this.checkpoints = [];
    this.signs = [];
    this.start = { x: 64, y: 480 };
    this.exit = null;
    let signIdx = 0;
    for (let ty = 0; ty < this.h; ty++) {
      const row = [];
      for (let tx = 0; tx < this.w; tx++) {
        const ch = rows[ty][tx] || ' ';
        const cx = tx * TILE + TILE / 2;
        const feet = (ty + 1) * TILE;
        // pułapki: R to mur z maską, % to kładka (krusząca), reszta stoi na pustym polu
        row.push(ch === '#' || ch === '=' || ch === '^' ? ch : ch === 'R' ? '#' : ch === '%' ? '=' : ' ');
        switch (ch) {
          case '~': this.bush.add(tx + ',' + ty); break;
          case ':': this.shadow.add(tx + ',' + ty); break;
          case '%': this.crumble.add(tx + ',' + ty); break;
          case 'V': case 'I': case 'P': case 'X': case 'R':
            this.hazards.push({ type: ch, tx, ty });
            if (ch === 'I' || ch === 'X') this.traps.add(tx + ',' + ty);
            // pułapka w cieniu (np. głaz w jaskini) — pole zostaje zacienione
            if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (rows[ty + dy] || '')[tx + dx] === ':')) this.shadow.add(tx + ',' + ty);
            break;
          case 'L': this.lamps.push({ x: cx, y: feet, lit: true }); break;
          case 'S': this.start = { x: cx, y: feet }; break;
          case 'C': this.checkpoints.push({ x: cx, y: feet, lit: false }); break;
          case 'E': this.exit = { x: cx - 30, y: feet - 96, w: 60, h: 96 }; break;
          case 'g': case 'a': case 'B': case 'M': this.spawns.push({ type: ch, x: cx, y: feet }); break;
          case 'o': this.pickups.push({ kind: 'scroll', key: tx + ',' + ty, x: cx, y: ty * TILE + 16 }); break;
          case 'h': this.pickups.push({ kind: 'herb', key: tx + ',' + ty, x: cx, y: ty * TILE + 18 }); break;
          case 'T': this.pickups.push({ kind: 'chest', key: tx + ',' + ty, x: cx, y: feet }); break;
          case '?': this.signs.push({ x: cx, y: feet, text: def.signs[signIdx++] || '' }); break;
        }
      }
      this.grid.push(row);
    }
  }
  tile(tx, ty) {
    if (tx < 0 || tx >= this.w) return '#';
    if (ty < 0 || ty >= this.h) return ' ';
    return this.grid[ty][tx];
  }
  solid(tx, ty) {
    return this.tile(tx, ty) === '#';
  }
  ground(tx, ty) {
    const t = this.tile(tx, ty);
    return t === '#' || t === '=';
  }
  solidAt(px, py) {
    return this.solid(Math.floor(px / TILE), Math.floor(py / TILE));
  }
  rectSolid(x, y, w, h) {
    const x0 = Math.floor(x / TILE), x1 = Math.floor((x + w - 0.01) / TILE);
    const y0 = Math.floor(y / TILE), y1 = Math.floor((y + h - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solid(tx, ty)) return true;
    return false;
  }
  inShadow(px, py) {
    return this.shadow.has(Math.floor(px / TILE) + ',' + Math.floor(py / TILE));
  }
  bushOverlap(b) {
    const x0 = Math.floor((b.x + 4) / TILE), x1 = Math.floor((b.x + b.w - 4) / TILE);
    const ty = Math.floor((b.y + b.h - 4) / TILE);
    for (let tx = x0; tx <= x1; tx++) if (this.bush.has(tx + ',' + ty)) return true;
    return false;
  }
  onOneWay(b) {
    const ty = Math.floor((b.y + b.h + 1) / TILE);
    const x0 = Math.floor(b.x / TILE), x1 = Math.floor((b.x + b.w - 0.01) / TILE);
    let any = false;
    for (let tx = x0; tx <= x1; tx++) {
      const t = this.tile(tx, ty);
      if (t === '#') return false;
      if (t === '=') any = true;
    }
    return any;
  }
  touchesSpikes(b) {
    const x0 = Math.floor(b.x / TILE), x1 = Math.floor((b.x + b.w - 0.01) / TILE);
    const y0 = Math.floor(b.y / TILE), y1 = Math.floor((b.y + b.h - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (this.tile(tx, ty) !== '^') continue;
        if (aabb(b, { x: tx * TILE + 4, y: ty * TILE + 12, w: TILE - 8, h: TILE - 12 })) return true;
      }
    }
    return false;
  }
  // Linia wzroku: próbkowanie co 8 px.
  los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 8);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.solidAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }
  rayLen(x, y, ang, max) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let d = 0; d < max; d += 8) if (this.solidAt(x + dx * d, y + dy * d)) return d;
    return max;
  }
}

// Ruch z rozdzieleniem osi. Ciało: {x,y,w,h,vx,vy}; ustawia onGround i hitWall.
function moveBody(b, L, dt) {
  b.onGround = false;
  b.hitWall = 0;
  b.x += b.vx * dt;
  if (b.vx !== 0) {
    const dir = Math.sign(b.vx);
    const edge = dir > 0 ? b.x + b.w - 0.01 : b.x;
    const tx = Math.floor(edge / TILE);
    const y0 = Math.floor(b.y / TILE), y1 = Math.floor((b.y + b.h - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      if (L.solid(tx, ty)) {
        b.x = dir > 0 ? tx * TILE - b.w : (tx + 1) * TILE;
        b.vx = 0;
        b.hitWall = dir;
        break;
      }
    }
  }
  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  const x0 = Math.floor(b.x / TILE), x1 = Math.floor((b.x + b.w - 0.01) / TILE);
  if (b.vy > 0) {
    const ty = Math.floor((b.y + b.h - 0.01) / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      const t = L.tile(tx, ty);
      if (t === '#' || (t === '=' && !b.dropping && prevBottom <= ty * TILE + 0.5)) {
        b.y = ty * TILE - b.h;
        b.vy = 0;
        b.onGround = true;
        break;
      }
    }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (L.solid(tx, ty)) {
        b.y = (ty + 1) * TILE;
        b.vy = 0;
        break;
      }
    }
  }
}

// ---------------------------------------------------------------- progresja RPG
const PATHS = [
  { key: 'cien', name: 'Cień', sub: 'skrytość', color: '#454545' },
  { key: 'ostrze', name: 'Ostrze', sub: 'walka wręcz', color: '#4d4d4d' },
  { key: 'wiatr', name: 'Wiatr', sub: 'mobilność', color: '#626262' },
];

const PERKS = {
  cien: [
    { id: 'cien1', name: 'Krok w Mroku', desc: 'Skrytość +1. Strażnicy wykrywają cię wolniej.' },
    { id: 'cien2', name: 'Cichy Zabójca', desc: 'Zabójstwo z ukrycia przywraca 25 chi i daje dodatkowe doświadczenie.' },
    { id: 'cien3', name: 'Jedność z Cieniem', desc: 'Skrytość +2. W krzakach jesteś niewidoczny nawet w ruchu.' },
  ],
  ostrze: [
    { id: 'ostrze1', name: 'Ostra Klinga', desc: 'Katana zadaje +1 obrażeń.' },
    { id: 'ostrze2', name: 'Lustrzane Ostrze', desc: 'Dłuższe okno parowania. Udane parowanie przywraca 15 chi.' },
    { id: 'ostrze3', name: 'Taniec Ostrzy', desc: 'Ciosy kataną są o 35% szybsze.' },
  ],
  wiatr: [
    { id: 'wiatr1', name: 'Lekkie Stopy', desc: 'Zręczność +1. Szybszy bieg i wyższy skok.' },
    { id: 'wiatr2', name: 'Skok Żurawia', desc: 'Podwójny skok w powietrzu.' },
    { id: 'wiatr3', name: 'Wichura', desc: 'Dash kosztuje 20 chi zamiast 30 i sięga dalej.' },
  ],
};

const AMULETS = {
  plomien: { name: 'Amulet Żarliwego Płomienia', rarity: 'Rzadki', desc: 'Po udanym parowaniu katana przez 3 s zadaje +1 obrażeń.' },
};

const Progress = {
  pendingLevelUps: 0,
  has(id) {
    return Save.data.perks.includes(id);
  },
  stats() {
    const d = Save.data;
    const h = id => this.has(id);
    const dex = h('wiatr1') ? 1 : 0;
    const stealth = (h('cien1') ? 1 : 0) + (h('cien3') ? 2 : 0);
    return {
      maxHp: d.maxHp,
      maxChi: d.maxChi,
      dex,
      stealth,
      speed: 230 * (1 + 0.12 * dex),
      jumpV: 700 * (1 + 0.05 * dex),
      dmg: h('ostrze1') ? 2 : 1,
      atkCd: h('ostrze3') ? 0.2 : 0.32,
      parryWin: h('ostrze2') ? 0.3 : 0.18,
      parryChi: h('ostrze2') ? 15 : 0,
      dashCost: h('wiatr3') ? 20 : 30,
      dashSpeed: h('wiatr3') ? 820 : 700,
      doubleJump: h('wiatr2'),
      shadowKillChi: h('cien2'),
      bushMoving: h('cien3'),
      amulet: d.amulet,
      ...this.weaponStats(h('ostrze1') ? 2 : 1, h('ostrze3')),
    };
  },
  // Narysowana broń zastępuje katanę: własny zasięg, moc, tempo i szansa na krytyk.
  weaponStats(baseDmg, fast) {
    const W = Weapon.current;
    if (!W) return { weapon: null, crit: 0, swing: 0.16 };
    const w = W.stats, worn = Weapon.stage(W);
    // wyszczerbiona: -1 do mocy; pęknięta: bez mocy i krytyków, krótszy zasięg
    const power = worn === 2 ? 0 : Math.max(0, w.power - worn);
    return { weapon: W, dmg: baseDmg + power, atkCd: w.cd * (fast ? 0.65 : 1), swing: w.swing, crit: worn === 2 ? 0 : w.crit, reachPx: Weapon.reachPx(W) };
  },
  xpNeeded(lvl) {
    return 30 + lvl * 20;
  },
  addXp(n) {
    const d = Save.data;
    if (d.lvl >= 10) return;
    d.xp += n;
    while (d.lvl < 10 && d.xp >= this.xpNeeded(d.lvl)) {
      d.xp -= this.xpNeeded(d.lvl);
      d.lvl++;
      d.maxChi += 10;
      this.pendingLevelUps++;
    }
    if (d.lvl >= 10) d.xp = 0;
    Save.write();
  },
  // Kolejna nieposiadana zdolność z każdej ścieżki drzewka.
  offers() {
    const list = [];
    for (const p of PATHS) {
      const next = PERKS[p.key].find(k => !this.has(k.id));
      if (next) list.push({ path: p, perk: next });
    }
    return list;
  },
  unlocked(idx) {
    return idx === 0 || !!Save.data.cleared[LEVELS[idx - 1].id];
  },
};
