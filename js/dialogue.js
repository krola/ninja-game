'use strict';
// Dialogi: okrzyki wrogów w dymkach, rozmowy strażników, przyjazne NPC z drzewkami dialogów i zadaniami.

// ---------------------------------------------------------------- okrzyki wrogów (wybierane wg sytuacji)
const LINES = {
  idle: ['Nudna ta warta...', 'Ciekawe, co dziś na kolację.', 'Kapitan znowu drzemie.', 'Ten las ma oczy...', 'Zimno tu jak w grobie.', 'Jeszcze dwie godziny do zmiany.'],
  suspicious: ['Hm? Co to było?', 'Kto tam?', 'Coś się tam rusza...', 'Pokaż się!'],
  noise: ['Słyszałeś to?', 'Sprawdzę to.', 'Co to za hałas?', 'Kto tam łazi?'],
  calm: ['Pewnie wiatr.', 'Tylko szczury.', 'Zdawało mi się...', 'Nic tu nie ma.'],
  spot: ['Intruz!', 'Ninja! Do broni!', 'Mam cię!', 'Tam jest!'],
  lost: ['Gdzie się podział?', 'Szukajcie go!', 'Nie mógł uciec daleko.', 'Wyłaź, tchórzu!'],
  giveup: ['Uciekł... Wracam na posterunek.', 'Przepadł jak kamień w wodę.', 'Nikogo. Ale miej oczy otwarte.'],
  lamp: ['Kto zgasił lampę?!', 'Wiatr zgasił lampę? Dziwne...', 'Ciemno jak w worku...'],
  corpse: ['Ktoś zabił strażnika!', 'Kenji?! Kto to zrobił?', 'Morderca jest wśród nas!'],
  wounded: ['Pomocy!', 'Potrzebuję wsparcia!', 'Jestem ranny!'],
  help: ['Idę!', 'Trzymaj się!', 'Już biegnę!'],
  stunned: ['Co... jak?!', 'Moja włócznia!'],
  allyDown: ['Zapłacisz za to!', 'Nie! Brat!'],
  playerDown: ['Ha! Tyle było z ninja.', 'Następny proszę.'],
  archerSpot: ['Mam cię na celowniku!', 'Nie uciekniesz strzałom!'],
  archerFlee: ['Za blisko!', 'Odsuń się!'],
};

// Rozmowy dwóch strażników na patrolu: [pierwszy, drugi]
const CONVOS = [
  ['Słyszałeś o ninja w lesie?', 'Bajki dla dzieci. Pilnuj swojego.'],
  ['Kapitan mówi, że dziś spokojnie.', 'Kapitan śpi od rana.'],
  ['Znowu ryż na kolację?', 'Ciesz się, że nie korzonki.'],
  ['Te lampy przyciągają ćmy.', 'Lepsze ćmy niż ninja.'],
  ['Moja matka mówi, że to przeklęty las.', 'Twoja matka mówi wiele rzeczy.'],
];

function pickLine(key, last) {
  const pool = LINES[key] || [key];
  let l = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && l === last) l = pool[(pool.indexOf(l) + 1) % pool.length];
  return l;
}

// ---------------------------------------------------------------- przyjazne NPC
const NPC_DEFS = {
  hiro: {
    name: 'Mistrz Hiro', look: 'mentor', wander: 28,
    greet: 'Hej, młody cieniu! Podejdź (E).',
    idle: ['Las dziś niespokojny...', 'Ech, moje kolana...', 'Za moich czasów ninja nie biegali tak głośno.'],
    panic: ['Na duchy przodków!', 'Uważaj, młody!'],
  },
  yuki: {
    name: 'Zielarka Yuki', look: 'herbalist', wander: 40,
    greet: 'Cii... Podejdź bliżej (E).',
    idle: ['Korzeń mandragory... nie, to zwykła rzepa.', 'Duchy jaskini nie mogą zasnąć...'],
    panic: ['Ratunku!', 'Zostawcie mnie!'],
  },
  taro: {
    name: 'Rolnik Taro', look: 'villager', wander: 20,
    greet: 'Psst! Ninja! Tutaj (E)!',
    idle: ['Oby nikt nie zauważył, że tu stoję...', 'Moje rzepy zmarzną...'],
    panic: ['Nie róbcie mi krzywdy!', 'Ja tylko sadzę rzepy!'],
  },
};

const flag = (k, v) => (v === undefined ? Save.data.flags[k] : (Save.data.flags[k] = v));
const lampsLeft = s => s.lamps.filter(l => l.lit).length;

// Drzewka dialogów. Węzeł: text (string lub tablica stron), choices [{t, go, if}], next, do(scene).
const DIALOGUES = {
  hiro: {
    start: () => (flag('hiroMet') ? 'again' : 'intro'),
    nodes: {
      intro: { text: ['Ach, w końcu jesteś. Las Cieni czekał na ciebie, młody cieniu.', 'Ten świat to talia kart. Każda plansza to karta — przejdź ją, a stanie się twoja.'], do: () => flag('hiroMet', true), next: 'menu' },
      again: { text: 'Wróciłeś? Pytaj śmiało, póki jeszcze pamiętam odpowiedzi.', next: 'menu' },
      menu: {
        text: 'O co chcesz zapytać?',
        choices: [
          { t: 'Kim jesteś?', go: 'who' },
          { t: 'Jak się skradać?', go: 'stealth' },
          { t: 'Kto czeka za bramą?', go: 'captain', if: () => !Save.data.minis.l1 },
          { t: 'Pokonałem Kapitana.', go: 'captainDone', if: () => Save.data.minis.l1 },
          { t: 'Czym jest Kuźnia Kredy?', go: 'forge', if: () => !Weapon.current },
          { t: 'Spójrz na moją broń z kredy.', go: 'weapon', if: () => Weapon.current },
          { t: 'Moja broń z kredy pękła.', go: 'broken', if: () => Weapon.broken },
          { t: 'Ruszam w drogę.', go: 'bye' },
        ],
      },
      who: { text: 'Byłem ninją, zanim kolana odmówiły posłuszeństwa. Teraz uczę takich jak ty. I narzekam na pogodę.', next: 'menu' },
      stealth: {
        text: [
          'Kucaj (↓). Kucający ninja nie wydaje dźwięku — a bieg słychać z daleka. Widzisz te kręgi wokół stóp?',
          'Cień i krzaki to twoi przyjaciele. Lampy — wrogowie. Shuriken zgasi każdą, ale hałas zwabi straż.',
          'Strażnik, który cię zgubi, pójdzie tam, gdzie widział cię ostatnio. Nie stój w miejscu.',
          'I pamiętaj: martwi też mówią. Strażnik, który znajdzie ciało, będzie czujny jak sowa.',
        ],
        next: 'menu',
      },
      captain: { text: 'Kapitan Straży. Silny jak wół, ale drzemie na posterunku. Podkradnij się i uderz pierwszy — a w walce sparuj trzeci cios jego serii.', next: 'menu' },
      captainDone: { text: 'Słyszałem huk aż tutaj. Dobra robota. Ale Strażnik Lasu na końcu talii nie będzie tak łaskawy.', next: 'menu' },
      forge: { text: 'Na mapie (F) narysujesz własną broń. Długa sięga daleko, ciężka bije mocno, ostre kąty dają trafienia krytyczne. Kreda nie kłamie.', next: 'menu' },
      weapon: { text: () => `${Weapon.current.name}? Kreska pewna, choć trochę krzywa. Wciśnij Q, a broń ożyje i sama ruszy na wrogów.`, next: 'menu' },
      broken: { text: ['Kreda to nie stal, młody. Kruszy się na wrogach, a najbardziej — na skałach. Nie wal ostrzem w ściany.', 'Wróć do Kuźni (F) i ją napraw. Gruba, mocna kreska wytrzyma dłużej; długie, cienkie i kanciaste ostrza pękają najszybciej.'], next: 'menu' },
      bye: { text: 'Idź. I nie daj się zauważyć.' },
    },
  },
  yuki: {
    start: () => (flag('yukiMet') ? 'again' : 'intro'),
    nodes: {
      intro: { text: ['Cii... Nie strasz duchów. Jestem Yuki, zbieram zioła przy wejściu do jaskini.', 'Strażnicy zapalili w jaskini lampy. Duchy korzeni nie mogą przez nie zasnąć.'], do: () => flag('yukiMet', true), next: 'menu' },
      again: { text: 'To znowu ty. Korzenie cię pamiętają.', next: 'menu' },
      menu: {
        text: 'Czego potrzebujesz?',
        choices: [
          { t: 'Mogę jakoś pomóc?', go: 'offer', if: () => !flag('q_lamps') },
          { t: 'Lampy są zgaszone.', go: 'reward', if: s => flag('q_lamps') === 'active' && lampsLeft(s) === 0 },
          { t: 'Jak idzie z duchami?', go: 'progress', if: s => flag('q_lamps') === 'active' && lampsLeft(s) > 0 },
          { t: 'Co wiesz o kunoichi?', go: 'kunoichi' },
          { t: 'Kim właściwie jesteś?', go: 'who' },
          { t: 'Do zobaczenia.', go: 'bye' },
        ],
      },
      offer: {
        text: 'Zgaś obie lampy w jaskini. Shuriken wystarczy — ale ostrożnie, strażnik przyjdzie sprawdzić, co się stało.',
        choices: [
          { t: 'Zrobię to.', go: 'accept' },
          { t: 'Może później.', go: 'menu' },
        ],
      },
      accept: { text: 'Dziękuję. Duchy ci tego nie zapomną. Ja też nie.', do: s => { flag('q_lamps', 'active'); s.questNote(); } },
      progress: { text: s => `Wciąż widzę światło w jaskini. Lamp zostało: ${lampsLeft(s)}.`, next: 'menu' },
      reward: {
        text: ['Słyszysz? Korzenie szepczą spokojnie.', 'Weź ten balsam — i moją wdzięczność.'],
        do: s => {
          flag('q_lamps', 'done');
          s.player.hp = s.stats.maxHp;
          s.player.chi = s.stats.maxChi;
          s.text(s.player.cx, s.player.y - 30, 'Zadanie wykonane! +30, pełne zdrowie', '#fffefa', 15);
          Progress.addXp(30);
          Sfx.play('levelup');
        },
        next: 'menu',
      },
      kunoichi: { text: 'Kunoichi Cienia czuwa na przełęczy. Znika w dymie, ale korzenie słyszą jej kroki — ty też je zobaczysz.', next: 'menu' },
      who: { text: 'Zielarką. Leczę rannych strażników i rannych ninja. Las nie wybiera stron, ja też nie.', next: 'menu' },
      bye: { text: 'Niech korzenie prowadzą twoje stopy.' },
    },
  },
  taro: {
    start: () => (flag('taroMet') ? 'again' : 'intro'),
    nodes: {
      intro: { text: ['Ninja?! Proszę, nie rób mi krzywdy! Jestem tylko Taro, rolnik.', 'Strażnicy w wiosce to nasi synowie. Samuraj zmusił ich do służby.'], do: () => flag('taroMet', true), next: 'menu' },
      again: {
        text: () => (flag('q_peace') === 'done' ? 'Dziękuję ci, ninja. Matki w wiosce płaczą ze szczęścia.' : flag('q_peace') === 'failed' ? 'Obiecałeś... Ech. Może to nie twoja wina.' : 'Znowu ty? Mów szybko, zanim nas zobaczą.'),
        next: 'menu',
      },
      menu: {
        text: 'Co chcesz wiedzieć?',
        choices: [
          { t: 'Co ze strażnikami?', go: 'offer', if: () => !flag('q_peace') || flag('q_peace') === 'failed' },
          { t: 'Pamiętam o obietnicy.', go: 'promise', if: () => flag('q_peace') === 'active' },
          { t: 'Co wiesz o samuraju?', go: 'samurai' },
          { t: 'Słyszałem o skrzyni.', go: 'chest' },
          { t: 'Muszę iść.', go: 'bye' },
        ],
      },
      offer: {
        text: 'Proszę... Przejdź przez wioskę, nikogo nie zabijając. Dojdź do bramy samuraja bez rozlewu krwi.',
        choices: [
          { t: 'Obiecuję.', go: 'accept' },
          { t: 'Nie mogę tego obiecać.', go: 'refuse' },
        ],
      },
      accept: { text: 'Dziękuję! Omijaj ich, ogłuszaj, chowaj się — byle nikt nie zginął.', do: s => { flag('q_peace', 'active'); s.questKills = 0; s.questNote(); } },
      refuse: { text: 'Rozumiem... Bądź chociaż ostrożny.', next: 'menu' },
      promise: { text: 'Dziękuję. Brama samuraja jest na końcu wioski, za ostatnią latarnią.', next: 'menu' },
      samurai: { text: 'Siedzi przed bramą i medytuje całymi dniami. Mówią, że jego pancerza nie przebije żaden miecz. Ale każdy pancerz ma szwy... a każdy cios można sparować.', next: 'menu' },
      chest: { text: 'Skrzynia? W domu za tymi dachami jest niska szczelina. Ślizgiem się zmieścisz. Ja jestem na to za gruby.', next: 'menu' },
      bye: { text: 'Idź z bogami. I cicho!' },
    },
  },
};

// ---------------------------------------------------------------- NPC: proste AI (spacer, zwracanie się do gracza, panika)
class NPC {
  constructor(id, cx, feet) {
    this.id = id;
    this.def = NPC_DEFS[id];
    this.w = 22;
    this.h = 42;
    this.x = cx - this.w / 2;
    this.y = feet - this.h;
    this.homeX = cx;
    this.vx = this.vy = 0;
    this.facing = -1;
    this.state = 'idle';
    this.t = 1;
    this.anim = 0;
    this.targetX = cx;
    this.idleT = 6 + Math.random() * 6;
    this.greeted = false;
    this.cowered = false;
    this.isNpc = true;
  }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  update(dt, g) {
    const p = g.player, L = g.level;
    const d = Math.hypot(p.cx - this.cx, p.cy - this.cy);
    this.vx = 0;
    const danger = g.alarm || g.enemies.some(e => !e.dead && e.aware && !e.dormant && Math.abs(e.cx - this.cx) < 260);
    if (danger) {
      // panika: kuli się i drży
      this.state = 'cower';
      if (!this.cowered) {
        this.cowered = true;
        g.say(this, null, true, this.def.panic[Math.floor(Math.random() * this.def.panic.length)]);
      }
    } else {
      this.cowered = false;
      if (d < 130) {
        this.state = 'attend';
        this.facing = p.cx > this.cx ? 1 : -1;
        if (!this.greeted) {
          this.greeted = true;
          g.say(this, null, true, this.def.greet);
        }
      } else {
        this.state = 'wander';
        this.t -= dt;
        if (this.t <= 0) {
          this.targetX = this.homeX + (Math.random() * 2 - 1) * this.def.wander;
          this.t = 3 + Math.random() * 4;
        }
        const dx = this.targetX - this.cx;
        if (Math.abs(dx) > 4) {
          const dir = Math.sign(dx);
          const tx = Math.floor((dir > 0 ? this.x + this.w + 2 : this.x - 2) / TILE);
          if (L.ground(tx, Math.floor((this.y + this.h + 2) / TILE)) && !L.solid(tx, Math.floor((this.y + this.h - 4) / TILE))) {
            this.vx = dir * 38;
            this.facing = dir;
          }
        }
        if (d < 420) {
          this.idleT -= dt;
          if (this.idleT <= 0) {
            this.idleT = 9 + Math.random() * 8;
            g.say(this, null, false, this.def.idle[Math.floor(Math.random() * this.def.idle.length)]);
          }
        }
      }
    }
    this.anim += (dt * Math.abs(this.vx)) / 7;
    this.vy = Math.min(this.vy + GRAV * dt, 900);
    moveBody(this, L, dt);
  }
  draw(ctx, g) {
    drawVillager(ctx, this, g.time);
  }
}

// Postać cywila: szata zamiast stroju ninja; wygląd zależy od roli.
function drawVillager(ctx, n, time) {
  const look = n.def.look, f = n.facing;
  const cower = n.state === 'cower';
  const cx = n.cx + (cower ? Math.sin(time * 40) * 0.8 : 0), fy = n.y + n.h;
  ctx.save();
  ctx.translate(cx, fy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const robe = look === 'mentor' ? '#8f8d88' : look === 'herbalist' ? '#bdbbb6' : '#6b6964';
  const hipY = cower ? -10 : -16;
  drawWalkLegs(ctx, hipY, n.anim, Math.abs(n.vx) > 2, f, '#3a3a38', 4.5);
  // szata
  const bend = look === 'herbalist' && n.state === 'wander' && n.vx === 0 ? 0.35 : cower ? 0.5 : 0;
  ctx.rotate(f * bend * 0.4);
  ctx.fillStyle = robe;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-7, hipY - 18);
  ctx.lineTo(7, hipY - 18);
  ctx.lineTo(11, hipY + 6);
  ctx.lineTo(-11, hipY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2, hipY - 18);
  ctx.lineTo(3, hipY - 6);
  ctx.stroke();
  // głowa
  const hy = hipY - 25;
  ctx.fillStyle = '#e2e0da';
  ctx.beginPath();
  ctx.arc(f * 1.5, hy, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(f * 1.5 + (f > 0 ? 2 : -4), hy - 1, 2, cower ? 1 : 2);
  if (look === 'mentor') {
    // broda, słomkowy kapelusz i laska
    ctx.fillStyle = '#efede7';
    ctx.beginPath();
    ctx.moveTo(f * 1.5 - 4, hy + 3);
    ctx.quadraticCurveTo(f * 4, hy + 14 + Math.sin(time * 2) * 0.8, f * 1.5 + 5, hy + 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bdbbb6';
    ctx.beginPath();
    ctx.moveTo(-16, hy - 4);
    ctx.lineTo(16, hy - 4);
    ctx.lineTo(0, hy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(f * 12, hipY - 14);
    ctx.lineTo(f * 14, 0);
    ctx.stroke();
  } else if (look === 'herbalist') {
    // chusta i koszyk z ziołami
    ctx.fillStyle = '#5c5a56';
    ctx.beginPath();
    ctx.arc(f * 1.5, hy - 1, 7.5, Math.PI, 0);
    ctx.lineTo(-f * 9, hy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8f8d88';
    ctx.fillRect(-f * 14 - 5, hipY - 6, 10, 8);
    ctx.strokeRect(-f * 14 - 5, hipY - 6, 10, 8);
    ctx.strokeStyle = '#3a5a3a';
    for (const dx of [-3, 0, 3]) {
      ctx.beginPath();
      ctx.moveTo(-f * 14 + dx, hipY - 6);
      ctx.lineTo(-f * 14 + dx * 1.6, hipY - 12);
      ctx.stroke();
    }
  } else {
    // opaska na czoło i motyka
    ctx.strokeStyle = '#efede7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(f * 1.5 - 6.5, hy - 3);
    ctx.lineTo(f * 1.5 + 6.5, hy - 3);
    ctx.stroke();
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-f * 8, hipY + 4);
    ctx.lineTo(-f * 14, hipY - 26);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-f * 14, hipY - 26);
    ctx.lineTo(-f * 8, hipY - 28);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- dymki z tekstem
function drawBubble(ctx, b, camX) {
  const k = Math.min(1, b.t / 0.12) * (1 - clamp((b.t - b.life + 0.25) / 0.25, 0, 1));
  if (k <= 0) return;
  ctx.save();
  ctx.font = `14px ${FONT_BODY}`;
  const lines = wrapText(ctx, b.text, 190);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 18, h = lines.length * 17 + 12;
  const sx = b.x - camX;
  const bx = clamp(sx - w / 2, 20, VIEW_W - 20 - w), by = Math.max(44, b.y - h - 14);
  ctx.globalAlpha = k;
  ctx.fillStyle = b.npc ? '#fffefa' : 'rgba(239,237,231,0.97)';
  ctx.strokeStyle = b.shout ? '#c8323a' : WOOD;
  ctx.lineWidth = b.shout ? 2 : 1.4;
  roundRect(ctx, bx, by, w, h, 8);
  ctx.fill();
  ctx.stroke();
  // ogonek do mówiącego
  const tx = clamp(sx, bx + 10, bx + w - 10);
  ctx.beginPath();
  ctx.moveTo(tx - 6, by + h - 1);
  ctx.lineTo(clamp(sx, bx + 4, bx + w - 4), by + h + 9);
  ctx.lineTo(tx + 6, by + h - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = WOOD;
  lines.forEach((l, i) => ctx.fillText(l, bx + 9, by + 19 + i * 17));
  ctx.restore();
}

// ---------------------------------------------------------------- rozmowa z NPC (nakładka)
class DialogueOverlay {
  constructor(scene, npc) {
    this.scene = scene;
    this.npc = npc;
    this.tree = DIALOGUES[npc.id];
    this.sel = 0;
    this.go(this.tree.start(scene));
  }
  go(id) {
    if (!id) return this.close();
    const node = this.tree.nodes[id];
    this.node = node;
    const raw = typeof node.text === 'function' ? node.text(this.scene) : node.text;
    this.pages = Array.isArray(raw) ? raw : [raw];
    this.page = 0;
    this.chars = 0;
    this.sel = 0;
    if (node.do) {
      node.do(this.scene);
      Save.write();
    }
    Sfx.play('select');
  }
  close() {
    this.scene.overlay = null;
  }
  choices() {
    return (this.node.choices || []).filter(c => !c.if || c.if(this.scene));
  }
  get full() {
    return this.pages[this.page];
  }
  update(dt) {
    this.chars = Math.min(this.full.length, this.chars + dt * 55);
    const done = this.chars >= this.full.length;
    const lastPage = this.page === this.pages.length - 1;
    const ch = lastPage ? this.choices() : [];
    if (Input.hit('pause')) return this.close();
    if (done && ch.length) {
      if (Input.hit('up')) { this.sel = (this.sel + ch.length - 1) % ch.length; Sfx.play('select'); }
      if (Input.hit('down')) { this.sel = (this.sel + 1) % ch.length; Sfx.play('select'); }
      if (Input.clicked) {
        ch.forEach((c, i) => {
          const r = this.choiceRect(i);
          if (Input.mouse.x > r.x && Input.mouse.x < r.x + r.w && Input.mouse.y > r.y && Input.mouse.y < r.y + r.h) {
            this.sel = i;
            this.go(c.go);
          }
        });
        if (this.scene.overlay !== this) return;
      }
    }
    if (Input.hit('confirm') || Input.hit('jump') || Input.hit('attack') || Input.hit('talk') || (Input.clicked && !ch.length)) {
      if (!done) this.chars = this.full.length;
      else if (!lastPage) { this.page++; this.chars = 0; }
      else if (ch.length) this.go(ch[this.sel].go);
      else this.go(this.node.next);
    }
  }
  // wybory w prawej części okna tekstu; przy wielu opcjach wiersze się zagęszczają
  choiceRect(i) {
    const n = this.choices().length, rh = Math.min(28, 128 / Math.max(1, n));
    return { x: 520, y: 412 + i * rh, w: 410, h: rh - 2 };
  }
  draw(ctx) {
    const n = this.npc;
    ctx.save();
    ctx.fillStyle = 'rgba(16,16,16,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // karta z portretem
    ctx.save();
    ctx.translate(96, 470);
    ctx.scale(0.62, 0.62);
    ctx.translate(-CARD_W / 2, -CARD_H / 2);
    cardBase(ctx, {});
    cardTitle(ctx, n.def.name);
    ctx.fillStyle = '#e2e0da';
    roundRect(ctx, 14, 48, CARD_W - 28, 150, 6);
    ctx.fill();
    ctx.save();
    ctx.translate(CARD_W / 2, 186);
    ctx.scale(2.6, 2.6);
    drawVillager(ctx, { ...n, cx: 0, x: -n.w / 2, y: -n.h, vx: 0, state: 'attend', facing: 1 }, this.scene.time);
    ctx.restore();
    ctx.restore();
    // okno tekstu
    const bx = 180, by = 400, bw = 760, bh = 152;
    ctx.fillStyle = 'rgba(239,237,231,0.97)';
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#c8323a';
    ctx.font = `bold 20px ${FONT_TITLE}`;
    ctx.fillText(n.def.name, bx + 18, by + 28);
    ctx.fillStyle = WOOD;
    ctx.font = `17px ${FONT_BODY}`;
    const ch = this.page === this.pages.length - 1 ? this.choices() : [];
    const textW = ch.length && this.chars >= this.full.length ? 310 : bw - 40;
    wrapText(ctx, this.full.slice(0, Math.floor(this.chars)), textW).forEach((l, i) => ctx.fillText(l, bx + 18, by + 54 + i * 22));
    if (this.chars >= this.full.length) {
      if (ch.length) {
        ch.forEach((c, i) => {
          const r = this.choiceRect(i);
          const s = i === this.sel;
          ctx.fillStyle = s ? 'rgba(200,50,58,0.12)' : 'rgba(0,0,0,0)';
          roundRect(ctx, r.x, r.y, r.w, r.h, 6);
          ctx.fill();
          ctx.fillStyle = s ? '#c8323a' : WOOD;
          ctx.font = `${s ? 'bold ' : ''}16px ${FONT_BODY}`;
          ctx.fillText((s ? '› ' : '   ') + c.t, r.x + 8, r.y + r.h / 2 + 6);
        });
      } else {
        ctx.fillStyle = 'rgba(32,32,32,0.6)';
        ctx.font = `13px ${FONT_BODY}`;
        ctx.textAlign = 'right';
        ctx.fillText(this.page < this.pages.length - 1 || this.node.next ? 'Enter — dalej ›' : 'Enter — zakończ', bx + bw - 16, by + bh - 12);
      }
    }
    ctx.restore();
  }
}
