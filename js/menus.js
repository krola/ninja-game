'use strict';
// Ekrany poza rozgrywką: tytuł, mapa-talia, karta ninja, kolekcja, wynik planszy.

function hint(ctx, text, y = VIEW_H - 22) {
  ctx.save();
  ctx.fillStyle = 'rgba(223,222,218,0.85)';
  ctx.font = `13px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y);
  ctx.restore();
}

function levelInfo(id, idx) {
  const d = Save.data;
  if (!d.cleared[id]) return '';
  const def = LEVELS[idx];
  if (def.boss) return `Najlepszy czas ${fmtTime(d.best[id])}`;
  const total = def.rows.join('').split('o').length - 1;
  return `Zwoje ${(d.scrolls[id] || []).length}/${total} · ${fmtTime(d.best[id])}${d.minis[id] ? ' · boss ✓' : ''}`;
}

class TitleScene {
  constructor() {
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    if (Input.hit('confirm') || Input.hit('jump') || Input.clicked) {
      Sfx.play('card');
      Game.setScene(new MapScene(0));
    }
  }
  draw(ctx) {
    ctx.drawImage(Art.table, 0, 0);
    // rozsypane karty w tle
    const r = rng(3);
    for (let i = 0; i < 4; i++) {
      drawLevelCard(ctx, null, 0, 120 + i * 240 + r() * 40, 470 + r() * 30, 0.55, { faceDown: true, rot: (r() - 0.5) * 0.8 });
    }
    // karta tytułowa
    ctx.save();
    ctx.translate(VIEW_W / 2, 250 + Math.sin(this.t * 1.5) * 4);
    ctx.rotate(-0.02);
    ctx.translate(-170, -200);
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    roundRect(ctx, 0, 0, 340, 400, 16);
    ctx.fillStyle = WOOD;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = PAPER;
    roundRect(ctx, 9, 9, 322, 382, 10);
    ctx.fill();
    ctx.strokeStyle = '#a1a1a1';
    ctx.lineWidth = 2.5;
    roundRect(ctx, 14, 14, 312, 372, 9);
    ctx.stroke();
    // ilustracja: księżyc, ninja, bambusy
    ctx.save();
    roundRect(ctx, 26, 76, 288, 220, 6);
    ctx.clip();
    const g = ctx.createLinearGradient(0, 76, 0, 296);
    g.addColorStop(0, '#dbdad6');
    g.addColorStop(1, '#afafaf');
    ctx.fillStyle = g;
    ctx.fillRect(26, 76, 288, 220);
    ctx.fillStyle = 'rgba(200,50,58,0.85)';
    ctx.beginPath();
    ctx.arc(200, 150, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#444444';
    for (const bx of [40, 58, 270, 290]) ctx.fillRect(bx, 76, 8, 220);
    ctx.fillStyle = '#303030';
    ctx.beginPath();
    ctx.moveTo(26, 296);
    ctx.quadraticCurveTo(170, 230, 314, 296);
    ctx.fill();
    const sc = [];
    for (let i = 0; i < 7; i++) sc.push({ x: 150 - i * 6, y: 186 + Math.sin(this.t * 6 + i) * 3 + i });
    ctx.translate(0, 0);
    drawScarf(ctx, sc);
    drawNinjaFigure(ctx, 160, 252, 1, { scale: 1.6, attack: true });
    drawSlash(ctx, 190, 205, 1, (this.t * 0.6) % 1, false);
    ctx.restore();
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(26, 76, 288, 220);
    ctx.fillStyle = WOOD;
    ctx.textAlign = 'center';
    ctx.font = `bold 34px ${FONT_TITLE}`;
    ctx.fillText('TALIA CIENIA', 170, 56);
    ctx.font = `italic 14px ${FONT_BODY}`;
    ctx.fillText('Ninja-platformówka w świecie kart', 170, 324);
    ctx.font = `bold 16px ${FONT_TITLE}`;
    ctx.globalAlpha = 0.6 + Math.sin(this.t * 4) * 0.4;
    ctx.fillText(Input.touchDevice ? 'DOTKNIJ EKRANU' : 'NACIŚNIJ ENTER', 170, 362);
    ctx.restore();
    if (!Input.touchDevice) hint(ctx, '← → bieg · Spacja skok · ↓ ślizg/kucnięcie · Shift dash · J cios · K shuriken · L parowanie · Q ożyw broń · E rozmowa · Esc pauza', VIEW_H - 14);
  }
}

class MapScene {
  constructor(sel = 0) {
    this.sel = clamp(sel, 0, LEVELS.length - 1);
    while (this.sel > 0 && !Progress.unlocked(this.sel)) this.sel--;
    this.t = 0;
    this.playing = -1;
    this.playT = 0;
    this.msg = '';
    this.msgT = 0;
  }
  pos(i) {
    const n = LEVELS.length;
    const off = i - (n - 1) / 2;
    return { x: VIEW_W / 2 + off * 200, y: 290 + Math.abs(off) * 14, rot: off * 0.06 };
  }
  update(dt) {
    this.t += dt;
    this.msgT -= dt;
    if (this.playing >= 0) {
      this.playT += dt;
      if (this.playT > 0.65) Game.setScene(new PlayScene(this.playing));
      return;
    }
    const n = LEVELS.length;
    if (Input.hit('left')) { this.sel = (this.sel + n - 1) % n; Sfx.play('select'); }
    if (Input.hit('right')) { this.sel = (this.sel + 1) % n; Sfx.play('select'); }
    let play = Input.hit('confirm') || Input.hit('jump');
    for (let i = 0; i < n; i++) {
      const p = this.pos(i);
      if (cardHit(p.x, p.y, 0.82)) {
        if (this.sel === i) play = true;
        this.sel = i;
      }
    }
    if (Input.hit('character')) return Game.setScene(new CharacterScene(this.sel));
    if (Input.hit('collection')) return Game.setScene(new CollectionScene(this.sel));
    if (Input.hit('forge')) return Game.setScene(new ForgeScene(this.sel));
    if (Input.hit('pause')) return Game.setScene(new TitleScene());
    if (play) {
      if (!Progress.unlocked(this.sel)) {
        this.msg = 'Ta karta jest zakryta — najpierw pokonaj poprzednią planszę.';
        this.msgT = 2.5;
        Sfx.play('hurt');
      } else {
        this.playing = this.sel;
        Sfx.play('card');
      }
    }
  }
  draw(ctx) {
    ctx.drawImage(Art.table, 0, 0);
    drawBanner(ctx, VIEW_W / 2, 24, 'Talia I — Las Cieni', 22, 380);
    // pozostałe talie (zamknięte)
    const decks = [['Talia II', 'Świątynia Ognia', 80], ['Talia III', 'Lodowa Forteca', VIEW_W - 80]];
    for (const [a, b, x] of decks) {
      for (let k = 2; k >= 0; k--) drawLevelCard(ctx, null, 0, x + k * 3, 500 - k * 3, 0.3, { faceDown: true, locked: true });
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a1a1a1';
      ctx.font = `bold 14px ${FONT_TITLE}`;
      ctx.fillText(a, x, 432);
      ctx.fillStyle = 'rgba(223,222,218,0.7)';
      ctx.font = `italic 11px ${FONT_BODY}`;
      ctx.fillText(b, x, 566);
      ctx.restore();
    }
    const order = LEVELS.map((_, i) => i).filter(i => i !== this.sel).concat([this.sel]);
    for (const i of order) {
      const def = LEVELS[i], p = this.pos(i);
      const open = Progress.unlocked(i);
      const sel = i === this.sel;
      let x = p.x, y = p.y - (sel ? 22 : 0), s = sel ? 0.9 : 0.8, rot = sel ? 0 : p.rot;
      if (this.playing === i) {
        const k = easeOut(clamp(this.playT / 0.6, 0, 1));
        x = lerp(x, VIEW_W / 2, k);
        y = lerp(y, VIEW_H / 2, k);
        s = lerp(s, 2.4, k);
      }
      if (sel && this.playing < 0) {
        ctx.save();
        ctx.shadowColor = 'rgba(216,215,211,0.8)';
        ctx.shadowBlur = 30;
        ctx.fillStyle = 'rgba(216,215,211,0.25)';
        ctx.beginPath();
        ctx.ellipse(x, y, 90 * s, 130 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawLevelCard(ctx, def, i, x, y, s, {
        faceDown: !open, locked: !open, rot, trophy: !!Save.data.trophies[def.id], info: levelInfo(def.id, i), shine: Save.data.trophies[def.id] ? this.t : 0,
      });
      if (open && Save.data.cleared[def.id] && this.playing !== i) {
        // pieczęć "pokonana"
        ctx.save();
        ctx.translate(x - 66 * s, y + 20 * s);
        ctx.rotate(-0.3);
        ctx.strokeStyle = 'rgba(180,40,40,0.85)';
        ctx.fillStyle = 'rgba(180,40,40,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = `bold 11px ${FONT_TITLE}`;
        ctx.textAlign = 'center';
        ctx.fillText('ZDOBYTA', 0, 3);
        ctx.restore();
      }
    }
    if (this.playing >= 0) {
      ctx.fillStyle = `rgba(15,15,15,${clamp((this.playT - 0.35) / 0.3, 0, 1)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      return;
    }
    const d = Save.data;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 18px ${FONT_TITLE}`;
    ctx.fillStyle = '#d1d1d1';
    ctx.fillText(`Ninja · poziom ${d.lvl}   ·   Zdrowie ${d.maxHp}   ·   Chi ${d.maxChi}`, VIEW_W / 2, 486);
    ctx.restore();
    if (this.msgT > 0) hint(ctx, this.msg, 516);
    else if (Weapon.broken || Weapon.stage() > 0) hint(ctx, Weapon.broken ? 'Twoja broń z kredy pękła — napraw ją w Kuźni (F).' : 'Twoja broń z kredy jest uszkodzona — napraw ją w Kuźni (F).', 516);
    hint(ctx, Input.touchDevice ? 'Dotknij karty, aby rozpocząć · Sterowanie i kolekcja poniżej' : '← → karta  ·  Enter zagraj  ·  F Kuźnia Kredy  ·  I karta ninja  ·  G kolekcja  ·  M dźwięk', VIEW_H - 22);
  }
}

class CharacterScene {
  constructor(back) {
    this.back = back;
    this.t = 0;
    this.resetT = 0;
  }
  update(dt) {
    this.t += dt;
    if (Input.held('reset')) {
      this.resetT += dt;
      if (this.resetT > 1.5) {
        Save.reset();
        Weapon.load();
        Progress.pendingLevelUps = 0;
        Sfx.play('death');
        Game.setScene(new MapScene(0));
      }
    } else this.resetT = 0;
    if (Input.hit('pause') || Input.hit('character') || Input.hit('confirm') || Input.clicked) {
      Game.setScene(new MapScene(this.back));
    }
  }
  draw(ctx) {
    ctx.drawImage(Art.table, 0, 0);
    const d = Save.data, S = Progress.stats();
    // karta ninja
    ctx.save();
    ctx.translate(40, 28);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 16;
    roundRect(ctx, 0, 0, 340, 500, 14);
    ctx.fillStyle = WOOD;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = PAPER;
    roundRect(ctx, 8, 8, 324, 484, 9);
    ctx.fill();
    ctx.strokeStyle = '#a1a1a1';
    ctx.lineWidth = 2;
    roundRect(ctx, 12, 12, 316, 476, 8);
    ctx.stroke();
    ctx.fillStyle = WOOD;
    ctx.font = `bold 25px ${FONT_TITLE}`;
    ctx.fillText('Karta Ninja', 24, 42);
    drawGem(ctx, 304, 36, 18, d.lvl, '#4d4d4d');
    // portret
    const g = ctx.createLinearGradient(0, 56, 0, 206);
    g.addColorStop(0, '#d8d7d3');
    g.addColorStop(1, '#a8a8a8');
    ctx.fillStyle = g;
    ctx.fillRect(22, 56, 296, 150);
    ctx.fillStyle = 'rgba(200,50,58,0.8)';
    ctx.beginPath();
    ctx.arc(230, 110, 34, 0, Math.PI * 2);
    ctx.fill();
    const sc = [];
    for (let i = 0; i < 7; i++) sc.push({ x: 160 - i * 7, y: 106 + Math.sin(this.t * 5 + i) * 3 + i });
    drawScarf(ctx, sc);
    drawNinjaFigure(ctx, 170, 196, 1, { scale: 2 });
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(22, 56, 296, 150);
    // doświadczenie
    ctx.font = `bold 15px ${FONT_TITLE}`;
    ctx.fillStyle = WOOD;
    const need = Progress.xpNeeded(d.lvl);
    ctx.fillText(d.lvl >= 10 ? 'Poziom maksymalny' : `Zwoje mądrości: ${d.xp}/${need}`, 24, 228);
    ctx.fillStyle = 'rgba(32,32,32,0.2)';
    ctx.fillRect(24, 234, 292, 7);
    ctx.fillStyle = '#a1a1a1';
    ctx.fillRect(24, 234, d.lvl >= 10 ? 292 : (292 * d.xp) / need, 7);
    // statystyki
    const rows = [
      ['Chi', S.maxChi, 'zasila dash i shuriken'],
      ['Zdrowie', S.maxHp, 'trafienia do porażki'],
      ['Zręczność', S.dex, 'szybkość biegu i skoku'],
      ['Skrytość', S.stealth, 'czas do wykrycia'],
    ];
    rows.forEach(([a, b, c], i) => {
      const y = 268 + i * 26;
      ctx.font = `bold 18px ${FONT_TITLE}`;
      ctx.fillStyle = WOOD;
      ctx.fillText(a, 24, y);
      ctx.fillText(String(b), 130, y);
      ctx.font = `italic 11px ${FONT_BODY}`;
      ctx.fillStyle = '#4d4d4d';
      ctx.fillText(c, 160, y);
    });
    // ekwipunek
    ctx.font = `bold 15px ${FONT_TITLE}`;
    ctx.fillStyle = WOOD;
    ctx.fillText('Ekwipunek', 24, 384);
    const am = d.amulet ? AMULETS[d.amulet] : null;
    const slots = [
      ['Broń', Weapon.current ? `${Weapon.current.name} (${Math.round(Weapon.current.dur)}/${Weapon.current.stats.maxDur})` : Weapon.broken ? 'Katana — broń z kredy pękła' : 'Katana'],
      ['Amulet', am ? am.name : '— pusty —'],
      ['Zwój I', 'Shuriken'],
      ['Zwój II', 'Dymny dash'],
    ];
    slots.forEach(([a, b], i) => {
      const y = 404 + i * 20;
      ctx.font = `11px ${FONT_BODY}`;
      ctx.fillStyle = '#4d4d4d';
      ctx.fillText(a, 24, y);
      ctx.fillStyle = WOOD;
      ctx.font = `bold 11px ${FONT_BODY}`;
      ctx.fillText(b, 90, y);
    });
    if (am) {
      ctx.font = `italic 10px ${FONT_BODY}`;
      ctx.fillStyle = '#535353';
      ctx.fillText(am.desc, 24, 482);
    }
    ctx.restore();

    // drzewko umiejętności
    drawBanner(ctx, 660, 24, 'Drzewko umiejętności', 18, 300);
    PATHS.forEach((p, ci) => {
      const x = 418 + ci * 176;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = PAPER;
      ctx.font = `bold 20px ${FONT_TITLE}`;
      ctx.fillText(p.name, x + 75, 96);
      ctx.font = `italic 11px ${FONT_BODY}`;
      ctx.fillStyle = 'rgba(223,222,218,0.7)';
      ctx.fillText(p.sub, x + 75, 112);
      ctx.restore();
      PERKS[p.key].forEach((k, i) => {
        const y = 128 + i * 118;
        const own = Progress.has(k.id);
        if (i > 0) {
          ctx.strokeStyle = own ? '#a1a1a1' : 'rgba(161,161,161,0.3)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + 75, y - 22);
          ctx.lineTo(x + 75, y);
          ctx.stroke();
        }
        ctx.save();
        roundRect(ctx, x, y, 150, 96, 8);
        ctx.fillStyle = own ? PAPER : 'rgba(223,222,218,0.18)';
        ctx.fill();
        ctx.strokeStyle = own ? p.color : 'rgba(161,161,161,0.4)';
        ctx.lineWidth = own ? 3 : 1.5;
        ctx.stroke();
        ctx.fillStyle = own ? WOOD : 'rgba(223,222,218,0.75)';
        ctx.font = `bold 15px ${FONT_TITLE}`;
        ctx.fillText(k.name, x + 10, y + 20);
        ctx.font = `10.5px ${FONT_BODY}`;
        wrapText(ctx, k.desc, 130).slice(0, 4).forEach((l, j) => ctx.fillText(l, x + 10, y + 38 + j * 13));
        ctx.restore();
      });
    });
    hint(ctx, `Esc powrót  ·  Przytrzymaj R, by zacząć nową grę${this.resetT > 0 ? '  (' + Math.ceil((1.5 - this.resetT) * 10) / 10 + ' s)' : ''}`, VIEW_H - 18);
  }
}

class CollectionScene {
  constructor(back) {
    this.back = back;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    if (Input.hit('pause') || Input.hit('collection') || Input.hit('confirm') || Input.clicked) Game.setScene(new MapScene(this.back));
  }
  draw(ctx) {
    ctx.drawImage(Art.table, 0, 0);
    const d = Save.data;
    const got = LEVELS.filter(l => d.cleared[l.id]).length;
    const tro = LEVELS.filter(l => d.trophies[l.id]).length;
    drawBanner(ctx, VIEW_W / 2, 18, 'Kolekcja kart', 22, 320);
    hint(ctx, `Karty: ${got}/12   ·   Karty-trofea: ${tro}/12`, 82);
    for (let i = 0; i < 12; i++) {
      const col = i % 6, row = Math.floor(i / 6);
      const x = 110 + col * 148, y = 210 + row * 222;
      if (i < LEVELS.length) {
        const def = LEVELS[i];
        const has = !!d.cleared[def.id];
        drawLevelCard(ctx, def, i, x, y, 0.66, { faceDown: !has, locked: !has, trophy: !!d.trophies[def.id], shine: d.trophies[def.id] ? this.t + i : 0 });
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = `10px ${FONT_BODY}`;
        ctx.fillStyle = 'rgba(223,222,218,0.8)';
        let note = 'nieodkryta';
        if (has) note = d.trophies[def.id] ? 'TROFEUM ★' : def.boss ? 'trofeum: pokonaj bez śmierci' : 'trofeum: zbierz wszystkie zwoje';
        ctx.fillText(note, x, y + 108);
        if (d.ghost[def.id]) {
          ctx.fillStyle = '#c0c0c0';
          ctx.fillText('Duch — bez wykrycia', x, y + 121);
        }
        ctx.restore();
      } else {
        drawLevelCard(ctx, null, 0, x, y, 0.66, { faceDown: true, locked: true });
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = `10px ${FONT_BODY}`;
        ctx.fillStyle = 'rgba(223,222,218,0.55)';
        ctx.fillText(i < 8 ? 'Talia II — Świątynia Ognia' : 'Talia III — Lodowa Forteca', x, y + 108);
        ctx.restore();
      }
    }
    hint(ctx, 'Esc powrót', VIEW_H - 14);
  }
}

class ResultScene {
  constructor(idx, r) {
    this.idx = idx;
    this.def = LEVELS[idx];
    this.r = r;
    this.t = 0;
    Sfx.play(r.full ? 'win' : 'pickup');
  }
  update(dt) {
    this.t += dt;
    if (this.t > 0.8 && (Input.hit('confirm') || Input.hit('jump') || Input.clicked)) {
      Sfx.play('card');
      const next = Math.min(this.idx + 1, LEVELS.length - 1);
      Game.setScene(new MapScene(next));
    }
  }
  draw(ctx) {
    ctx.drawImage(Art.table, 0, 0);
    const k = easeOut(clamp(this.t / 0.7, 0, 1));
    // odwrócenie karty: skala X 0 → 1
    ctx.save();
    ctx.translate(270, 300);
    ctx.scale(Math.max(0.02, Math.abs(Math.cos((1 - k) * Math.PI / 2))), 1);
    drawLevelCard(ctx, this.def, this.idx, 0, 0, 1.45, { trophy: this.r.full, shine: this.r.full ? this.t : 0 });
    ctx.restore();
    drawBanner(ctx, 680, 50, this.r.first ? 'Karta zdobyta!' : 'Karta zagrana', 22, 340);
    const r = this.r;
    const lines = [
      ['Czas', fmtTime(r.time)],
      this.def.boss ? ['Boss', 'pokonany'] : ['Zwoje mądrości', `${r.got}/${r.total}`],
      ['Śmierci', String(r.deaths)],
    ];
    if (!this.def.boss) lines.push(['Wykrycie', r.detected ? 'tak — podniesiono alarm' : 'nie — Duch Lasu']);
    ctx.save();
    lines.forEach(([a, b], i) => {
      const show = clamp((this.t - 0.6 - i * 0.25) / 0.25, 0, 1);
      ctx.globalAlpha = show;
      ctx.font = `bold 22px ${FONT_TITLE}`;
      ctx.fillStyle = 'rgba(223,222,218,0.75)';
      ctx.fillText(a, 520, 160 + i * 44);
      ctx.fillStyle = PAPER;
      ctx.fillText(b, 720, 160 + i * 44);
    });
    ctx.globalAlpha = clamp((this.t - 1.8) / 0.3, 0, 1);
    ctx.font = `bold 25px ${FONT_TITLE}`;
    const y = 160 + lines.length * 44 + 20;
    if (r.full) {
      ctx.fillStyle = '#d1d1d1';
      ctx.fillText('★ Karta-trofeum dodana do kolekcji!', 520, y);
    } else {
      ctx.fillStyle = 'rgba(223,222,218,0.8)';
      ctx.font = `italic 15px ${FONT_BODY}`;
      ctx.fillText(this.def.boss ? 'Pokonaj bossa bez śmierci, by zdobyć trofeum.' : 'Zbierz wszystkie zwoje, by zdobyć kartę-trofeum.', 520, y);
    }
    if (this.def.boss) {
      ctx.font = `italic 15px ${FONT_BODY}`;
      ctx.fillStyle = PAPER;
      ctx.fillText('Las Cieni ukończony. Talia II — Świątynia Ognia —', 520, y + 40);
      ctx.fillText('czeka na kolejną wersję gry.', 520, y + 62);
    }
    ctx.restore();
    if (this.t > 0.8) hint(ctx, 'Enter — wróć do talii');
  }
}
