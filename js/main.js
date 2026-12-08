'use strict';
// Pętla gry ze stałym krokiem fizyki (120 Hz) i przełączanie scen.

const Game = {
  scene: null,
  setScene(s) {
    this.scene = s;
  },
};

(function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  // ostre piksele na ekranach HiDPI
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;

  function fit() {
    const availW = document.body.clientWidth || innerWidth;
    const availH = document.body.clientHeight || innerHeight;
    const s = Math.min(availW / VIEW_W, availH / VIEW_H);
    canvas.style.width = Math.floor(VIEW_W * s) + 'px';
    canvas.style.height = Math.floor(VIEW_H * s) + 'px';
    canvas.parentElement.style.width = canvas.style.width;
    canvas.parentElement.style.height = canvas.style.height;
  }
  addEventListener('resize', fit);
  fit();

  Save.load();
  Weapon.load();
  Input.init(canvas);
  Art.init(ctx);
  Game.setScene(new TitleScene());

  const STEP = 1 / 120;
  const gameControls = document.getElementById('game-controls');
  const mapControls = document.getElementById('map-controls');
  const backControl = document.getElementById('back-control');
  let mobileUiState = '';
  function syncMobileControls() {
    if (!Input.touchDevice) return;
    const scene = Game.scene;
    const mode = scene instanceof PlayScene
      ? (scene.state === 'play' && !scene.overlay ? 'play' : '')
      : scene instanceof MapScene ? 'map'
      : scene instanceof CharacterScene || scene instanceof CollectionScene || scene instanceof ForgeScene ? 'back'
      : '';
    if (mode === mobileUiState) return;
    mobileUiState = mode;
    gameControls.hidden = mode !== 'play';
    mapControls.hidden = mode !== 'map';
    backControl.hidden = mode !== 'back';
  }
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      Game.scene.update(STEP);
      Input.endFrame();
      acc -= STEP;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Game.scene.draw(ctx);
    drawPaperOverlay(ctx);
    syncMobileControls();
    requestAnimationFrame(frame);
  }
  // poczekaj na fonty, żeby karty nie mrugały zastępczą czcionką
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(frame));
})();
